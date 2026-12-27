"""Exercise the actual offline build in Chromium, including the embedded scripts."""
import os
from pathlib import Path
import subprocess
import sys

def run(*args):
    subprocess.run(args, check=True)

setup_only = sys.argv[1:] == ["--setup-only"]
if not setup_only:
    for path in sorted(Path("ui").glob("*.js")):
        run("node", "--check", path)
    run("node", "--check", "scripts/test-view.cjs")
    run(sys.executable, "scripts/play.py", "--build-only")
run("npm", "ci", "--ignore-scripts", "--no-audit", "--no-fund", "--prefer-offline")
if setup_only or not os.environ.get("CHROME_SHELL"):
    run("node", "node_modules/playwright/cli.js", "install", "chromium", "--only-shell")
if not setup_only:
    run("node", "scripts/test-audio.cjs")
    run("node", "scripts/test-view.cjs")
