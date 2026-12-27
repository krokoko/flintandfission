"""Invoke a public workflow at the project root, preserving stdin, stdout and exit status."""

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[1]


def run(name, *args):
    spec = json.loads((ROOT / ".init-jones.json").read_text(encoding="utf-8"))
    if name == "--first-run":
        example = spec.get("first_run", {})
        name = example.get("task")
        if not name:
            raise ValueError("Declare the primary product action in workflows and first_run in the project spec, then regenerate.")
        if name in {"deploy", "invoke"} or spec["workflows"][name].get("manual"):
            raise ValueError(f"{name} requires an explicit operator action. Select a local first_run.task.")
        if args:
            raise ValueError(f"Pass custom inputs to mise run {name}.")
        args = example.get("args", [])
    workflow = spec["workflows"][name]
    # Keep setup and compiler diagnostics separate from the product's stdout.
    for dependency in workflow.get("depends", []):
        parts = dependency.split(":")
        if len(parts) != 3 or parts[0] != "component" or parts[2] not in {"setup", "build"}:
            raise ValueError(f"Invalid prerequisite {dependency!r}. Choose a component setup or build task.")
        result = subprocess.run(["mise", "run", dependency], cwd=ROOT, stdin=subprocess.DEVNULL, stdout=sys.stderr)
        if result.returncode:
            return result.returncode
    program, *fixed = workflow["argv"]
    if os.name == "nt":
        program = shutil.which(program) or program
    return subprocess.run([program, *fixed, *args], cwd=ROOT).returncode


if __name__ == "__main__":
    try:
        code = run(*sys.argv[1:])
        sys.exit(code if code >= 0 else 128 - code)
    except (KeyError, OSError, ValueError) as error:
        sys.exit(f"WORKFLOW {error}. Check the root workflow in .init-jones.json and rerun its mise task.")

