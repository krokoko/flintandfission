"""Enforce 80% line coverage on the native simulation using rustc's LLVM tools."""
import json
import os
from pathlib import Path
import subprocess
import tempfile

def output(*cmd, **kwargs):
    return subprocess.check_output(cmd, text=True, **kwargs).strip()

host = next(line.split()[1] for line in output("rustc", "-vV").splitlines() if line.startswith("host:"))
tools = Path(output("rustc", "--print", "sysroot"), "lib", "rustlib", host, "bin")
if not (tools / "llvm-cov").exists():
    subprocess.run(["rustup", "component", "add", "llvm-tools-preview"], check=True)
with tempfile.TemporaryDirectory() as tmp:
    env = dict(os.environ, LLVM_PROFILE_FILE=f"{tmp}/%p.profraw",
               RUSTFLAGS="-C instrument-coverage", CARGO_TARGET_DIR=f"{tmp}/target")
    logs = output("cargo", "test", "--lib", "--locked", "--no-run", "--message-format=json", env=env)
    binary = next(row["executable"] for row in map(json.loads, logs.splitlines()) if row.get("executable"))
    subprocess.run([binary], env=env, check=True)
    profile = Path(tmp, "tests.profdata")
    subprocess.run([tools/"llvm-profdata", "merge", "-sparse", *Path(tmp).glob("*.profraw"), "-o", profile], check=True)
    data = output(tools/"llvm-cov", "export", binary, "-summary-only", f"-instr-profile={profile}")
    sources = {p.resolve() for p in Path("src").rglob("*.rs") if p.name not in {"main.rs", "view.rs"}}
    # LLVM's positional source filter can silently include dependencies via macOS /var symlinks.
    counts = {Path(f["filename"]).resolve(): f["summary"]["lines"]
              for f in json.loads(data)["data"][0]["files"]}
    if missing := sources - counts.keys():
        raise SystemExit(f"Missing simulation coverage for {missing}")
    lines = 100 * sum(counts[p]["covered"] for p in sources) / sum(counts[p]["count"] for p in sources)
    print(f"Simulation line coverage {lines:.1f}%")
    if lines < 80:
        raise SystemExit("Add tests to reach 80% line coverage.")
