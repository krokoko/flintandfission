"""Reject unsafe native Rust and dynamic code execution in the offline client."""
import re
from pathlib import Path
import subprocess
import sys

subprocess.run(["cargo", "clippy", "--locked", "--all-targets", "--", "-Funsafe-code",
                "-Dclippy::uninit_assumed_init", "-Dclippy::undocumented_unsafe_blocks"], check=True)
for file in Path("ui").glob("*"):
    for number, line in enumerate(file.read_text().splitlines(), 1):
        if re.search(r"\b(eval|Function|fetch|WebSocket|XMLHttpRequest)\s*\(|<script\s+src", line):
            sys.exit(f"{file}:{number} Remove dynamic code loading or network access.")
