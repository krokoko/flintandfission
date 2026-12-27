"""Exercise each component's public contract, or explain why a check is inapplicable."""

import json
from pathlib import Path
import subprocess
import sys


def main(role):
    root = Path(__file__).resolve().parents[1]
    components = json.loads((root / "quality/components.json").read_text())
    for component in components:
        if role == "smoke":
            # A deliberately exempt smoke gate must still have a behavioral test.
            check = "smoke" if "smoke" in component["commands"] else "test"
            subprocess.run(["mise", "run", f"component:{component['id']}:{check}"], cwd=root,
                           stdout=sys.stderr, check=True)
        else:
            print(f"{component['id']}.{role}: {component['exemptions'][role]}")
    if role == "smoke":
        print("smoke passed")


if __name__ == "__main__":
    try:
        main(sys.argv[1])
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as error:
        sys.exit(f"PROJECT  {error}")

