"""Keep the simulation independent of terminal and browser interfaces."""
from pathlib import Path
import re
import subprocess
import sys

subprocess.run([sys.executable, "scripts/architecture-map.py"], check=True)
for path in Path("src").rglob("*.rs"):
    if path.name in {"view.rs", "main.rs"}:
        continue
    for number, line in enumerate(path.read_text().splitlines(), 1):
        if re.search(r"\b(std::(io|net|fs|process|time|env)|view::|println!|include_str!)", line):
            sys.exit(f"{path}:{number} Move external effects to an adapter.")
