"""Refresh native locks and transfer only reviewed dependency files between CI jobs."""
import argparse
import base64
import json
import os
from pathlib import Path
import subprocess
import sys


POLICY = "quality/upgrade-paths.json"


def git(*args):
    return subprocess.check_output(["git", "--literal-pathspecs", *args])


def refresh():
    if Path("package-lock.json").is_file():
        subprocess.run(["npm", "update", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund"], check=True)
    for directory in (Path("."), Path("integration/aws-s3")):
        if (directory / "uv.lock").is_file():
            subprocess.run(["uv", "lock", "--upgrade"], cwd=directory, check=True)
    subprocess.run(["uv", "lock", "--upgrade", "--script", "scripts/check-docs.py"], check=True)


def allowed_paths():
    paths = json.loads(git("show", f"HEAD:{POLICY}"))
    if not isinstance(paths, list) or any(not isinstance(name, str) for name in paths):
        raise ValueError(f"Commit a JSON array of repository-relative dependency file paths in {POLICY}.")
    for name in paths:
        parts = name.split("/")
        if (any(part in ("", ".", "..") or part.lower() in (".git", ".github", ".gitattributes", ".gitmodules")
                for part in parts) or "\\" in name or ":" in name or any(ord(char) < 32 for char in name)
                or name == POLICY):
            raise ValueError(f"Unsafe dependency path {name!r} in {POLICY}. Specify a regular project file.")
    return set(paths)


def check_file(name):
    entry = git("ls-tree", "-z", "HEAD", "--", name)
    if entry and not entry.startswith(b"100644 blob "):
        raise ValueError(f"Dependency file {name!r} must be a regular, non-executable file in Git.")
    path = Path(name)
    if any(parent.is_symlink() for parent in path.parents):
        raise ValueError(f"Dependency file {name!r} has a symlink parent. Use its canonical repository path.")
    if path.is_symlink() or (path.exists() and (not path.is_file() or path.stat().st_mode & 0o111)):
        raise ValueError(f"Dependency file {name!r} must be a regular, non-executable file.")
    return path


def snapshot():
    changes = git("diff", "--no-renames", "--name-only", "-z", "HEAD") + git("ls-files", "--others", "--exclude-standard", "-z")
    names = {os.fsdecode(name) for name in changes.split(b"\0") if name}
    unexpected = sorted(names - allowed_paths())
    if unexpected:
        raise ValueError(f"Upgrade changed unexpected files {unexpected!r}. Fix the upgrade task or review and commit exact dependency paths in {POLICY}.")
    files = {}
    for name in sorted(names):
        path = check_file(name)
        files[name] = base64.b64encode(path.read_bytes()).decode("ascii") if path.exists() else None
    return {"base": git("rev-parse", "HEAD").decode().strip(), "files": files}


def apply(payload):
    head = git("rev-parse", "HEAD").decode().strip()
    if payload["base"] != head or os.environ.get("GITHUB_SHA", head) != head:
        raise ValueError("The default branch moved after verification. Rerun the upgrade against its new head.")
    files = payload["files"]
    if not isinstance(files, dict) or not files or not files.keys() <= allowed_paths():
        raise ValueError(f"Unexpected dependency files in the upgrade artifact. Review {POLICY} and rerun.")
    writes = {}
    for name, encoded in files.items():
        path = check_file(name)
        if encoded is None and not path.is_file():
            raise ValueError(f"Cannot remove missing dependency file {name!r}. Rerun the upgrade.")
        if encoded is not None and not isinstance(encoded, str):
            raise ValueError(f"Invalid contents for dependency file {name!r}. Rerun the upgrade.")
        writes[path] = None if encoded is None else base64.b64decode(encoded, validate=True)
    for path, contents in writes.items():
        if contents is None:
            path.unlink()
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(contents)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    subcommands = parser.add_subparsers(dest="command", required=True)
    subcommands.add_parser("refresh")
    for command in ("capture", "verify", "apply"):
        subcommands.add_parser(command).add_argument("artifact", type=Path)
    args = parser.parse_args()
    if args.command == "refresh":
        refresh()
    elif args.command == "capture":
        payload = snapshot()
        args.artifact.write_text(json.dumps(payload), encoding="utf-8")
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
            print(f"changed={str(bool(payload['files'])).lower()}", file=output)
    elif args.command == "verify":
        if snapshot() != json.loads(args.artifact.read_bytes()):
            raise ValueError("Verification changed the upgrade. Make setup and checks preserve the proposed dependency files, then rerun.")
    else:
        apply(json.loads(args.artifact.read_bytes()))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as error:
        sys.exit(str(error))

