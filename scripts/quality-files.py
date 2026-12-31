"""Run checks against Git's first-party file inventory, including new untracked files."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile


def git(*args, env=None):
    return subprocess.run(["git", *args], env=env, capture_output=True, check=True).stdout


def batches(args, paths):
    for start in range(0, len(paths), 100):
        subprocess.run([*args, *paths[start:start + 100]], check=True)


def http_status(url):
    # Keep certificate checks enabled and use the system curl trust store.
    result = subprocess.run([
        "curl", "--disable", "--globoff", "--silent", "--show-error", "--location",
        "--proto", "=https,http", "--max-redirs", "8", "--max-time", "20",
        "--retry", "1", "--retry-max-time", "30", "--output", os.devnull,
        "--write-out", "%{http_code}", "--", url,
    ], capture_output=True, text=True)
    if result.returncode:
        return result.stderr.strip() or f"curl exited {result.returncode}"
    return int(result.stdout)


def check_links(docs):
    urls = set()
    for start in range(0, len(docs), 100):
        output = subprocess.check_output([
            "lychee", "--dump", "--exclude-all-private", "--scheme", "https",
            "--scheme", "http", "--", *docs[start:start + 100],
        ], text=True)
        urls.update(output.splitlines())
    # These exact pages were checked manually. Keep probing them for removals.
    reviewed = set(Path(__file__).with_name("restricted-links.txt").read_text().splitlines())
    failed = restricted = unavailable = 0
    ordered = sorted(urls)
    with ThreadPoolExecutor(max_workers=6) as pool:
        for url, status in zip(ordered, pool.map(http_status, ordered)):
            if status in range(200, 300):
                continue
            # maintenance.py reserves exit 2 for inconclusive scans. A network
            # outage must neither open a stale-link issue nor close an existing one.
            if isinstance(status, str) or status in (408, 500, 502, 503, 504):
                print(f"UNAVAILABLE: {url} ({status})", file=sys.stderr)
                unavailable += 1
            elif status in (403, 429) and url in reviewed:
                print(f"WARNING: automated access restricted ({status}), verify manually: {url}")
                restricted += 1
            else:
                print(f"FAILED: {url} ({status})", file=sys.stderr)
                failed += 1
    print(f"{len(urls)} external links, {restricted} restricted, {unavailable} unavailable, {failed} failed")
    if failed:
        sys.exit(1)
    if unavailable:
        sys.exit(2)


def run(mode, temp):
    root = Path.cwd()
    probe = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True)
    in_repo = probe.returncode == 0 and Path(os.fsdecode(probe.stdout).strip()).resolve() == root.resolve()
    env = os.environ.copy()
    if not in_repo:
        if mode == "staged":
            raise ValueError("Run git init and stage changes before checking the index.")
        git("init", "--bare", str(temp / "repo.git"))
        env.update(GIT_DIR=str(temp / "repo.git"), GIT_WORK_TREE=str(root))

    def files(*args):
        raw = git(*args, env=env)
        return sorted({Path(os.fsdecode(p)) for p in raw.split(b"\0") if p})

    if mode == "staged":
        staged = files("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z", "--")
        # pre-commit hides unstaged changes; manual invocations must also inspect index bytes.
        snapshot = temp / "index"
        snapshot.mkdir()
        git("checkout-index", "--all", f"--prefix={snapshot}{os.sep}", env=env)
        subprocess.run(["gitleaks", "git", "--pre-commit", "--staged", "--redact", "--no-banner", "."], check=True)
        os.chdir(snapshot)
        paths = staged
    elif mode == "secrets":
        if in_repo:
            has_head = subprocess.run(["git", "rev-parse", "--verify", "HEAD"], capture_output=True).returncode == 0
            if has_head:
                subprocess.run(["gitleaks", "git", "--redact", "--no-banner",
                                "--log-opts=--full-history --diff-merges=first-parent HEAD", "."], check=True)
            subprocess.run(["gitleaks", "git", "--pre-commit", "--staged", "--redact", "--no-banner", "."], check=True)
        working = files("ls-files", "--modified", "--others", "--exclude-standard", "-z")
        snapshot = temp / "working"
        snapshot.mkdir()
        for path in working:
            if path.is_file() and not path.is_symlink():
                target = snapshot / path
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(path, target)
        subprocess.run(["gitleaks", "dir", "--redact", "--no-banner", str(snapshot)], check=True)
        return
    else:
        paths = files("ls-files", "--cached", "--others", "--exclude-standard", "-z")
    paths = [p for p in paths if p.is_file() and not p.is_symlink()]
    docs = [p for p in paths if p.suffix.lower() == ".md"]
    if mode == "links":
        check_links(docs)
        return
    shells = [p for p in paths if p.suffix in {".sh", ".bash", ".ksh", ".bats"}]
    batches(["rumdl", "check", "--no-cache", "--"], docs)
    batches(["typos", "--"], docs)
    batches(["shellcheck", "--"], shells)
    workflows = [p for p in paths if p.parent == Path(".github/workflows") and p.suffix in {".yml", ".yaml"}]
    if mode == "lint":
        batches(["actionlint", "--"], workflows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["staged", "secrets", "links", "lint"])
    mode = parser.parse_args().mode
    try:
        with tempfile.TemporaryDirectory() as directory:
            run(mode, Path(directory))
    except subprocess.CalledProcessError as error:
        print(f"QUALITY {mode}: {error}. Inspect the native tool output and rerun the same task.", file=sys.stderr)
        if mode == "links":
            sys.exit(2)
        sys.exit(1)
    except (ValueError, OSError) as error:
        print(f"QUALITY {mode}: {error}. Fix the file reported above and rerun the same task.", file=sys.stderr)
        sys.exit(2)

