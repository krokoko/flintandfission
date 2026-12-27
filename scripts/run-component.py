"""Run one resolved check in its component directory and retain its native diagnostics."""

import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tomllib


ROOT = Path(__file__).resolve().parents[1]


def runtime_prefix(component):
    configured = tomllib.loads((ROOT / "mise.toml").read_text(encoding="utf-8")).get("tools", {})
    overrides = []
    for tool, version in sorted(component["tools"].items()):
        versions = configured.get(tool, [])
        if isinstance(versions, str):
            versions = [versions]
        if not isinstance(versions, list) or version not in versions:
            raise ValueError(f"{component['id']}: restore {tool}@{version} to mise.toml from the project spec and run mise install.")
        if versions[0] != version:
            overrides.append(f"{tool}@{version}")
    return ["mise", "exec", *overrides, "--"] if overrides else []


def run_clippy(prefix, argv, directory):
    # Cargo uses exit 101 for both a denied lint and a broken build/toolchain.
    # Read its stable compiler-message stream before the task runner wraps the status.
    options, separator, rustc = [], [], []
    if "--" in argv:
        index = argv.index("--")
        options, separator, rustc = argv[:index], ["--"], argv[index + 1:]
    else:
        options = argv
    args = [item for item in options if not item.startswith("--message-format=")]
    if "--message-format" in args:
        index = args.index("--message-format")
        del args[index:index + 2]
    lint = None
    with subprocess.Popen([*prefix, *args, "--message-format=json", *separator, *rustc],
                          cwd=directory, stdout=subprocess.PIPE, text=True, errors="replace") as process:
        for line in process.stdout:
            try:
                event = json.loads(line)
            except ValueError:
                print(line, end="")
                continue
            if event.get("reason") != "compiler-message":
                continue
            diagnostic = event["message"]
            print(diagnostic.get("rendered") or diagnostic["message"], file=sys.stderr)
            rule = (diagnostic.get("code") or {}).get("code", "")
            if diagnostic["level"] == "error" and re.fullmatch(r"(clippy::)?[a-z][a-z_0-9]*", rule):
                lint = lint or rule
        code = process.wait()
    return code, {"status": "clean" if code == 0 else "finding" if lint else "unavailable", "rule": lint}


def run(component_id, role):
    components = json.loads((ROOT / "quality/components.json").read_text(encoding="utf-8"))
    by_id = {record["id"]: record for record in components}
    if component_id not in by_id:
        raise ValueError(f"Unknown component {component_id!r}. Choose from {', '.join(by_id)}.")
    component = by_id[component_id]
    if role not in component["commands"]:
        why = component["exemptions"].get(role, "role was not selected")
        raise ValueError(f"{component_id}.{role}: {why}. Inspect quality/components.json.")
    directory = (ROOT / component["path"]).resolve()
    if not directory.is_relative_to(ROOT) or not directory.is_dir():
        raise ValueError(f"{component_id}: create the declared directory {component['path']!r} inside the repository.")
    help_text = component["guidance"][role]
    rerun = f"Rerun mise run component:{component_id}:{role}."
    prefix = runtime_prefix(component)
    report = (os.environ.get("INIT_JONES_GATE_RESULT")
              if os.environ.get("INIT_JONES_GATE_TASK") == f"component:{component_id}:{role}" else None)
    for argv in component["commands"][role]:
        driver = f".init-jones/checks/{component_id}/{role}.py"
        if argv == ["python3", driver]:
            if not (directory / driver).is_file():
                raise ValueError(f"{component_id}.{role}: implement {Path(component['path']) / driver} or configure "
                                 f"components[].commands.{role} in the project spec and regenerate. {help_text} {rerun}")
            # Policy drivers use the harness Python even if product code needs another interpreter.
            argv = [sys.executable, driver]
        elif os.name == "nt" and not prefix:
            # Windows CreateProcess omits PATHEXT for extensionless names such
            # as npm.cmd. Consult the effective component PATH before launching.
            program = shutil.which(argv[0])
            if program:
                argv = [program, *argv[1:]]
        try:
            if report and Path(argv[0]).stem == "cargo" and argv[1:2] == ["clippy"]:
                code, evidence = run_clippy(prefix, argv, directory)
            else:
                code = subprocess.run([*prefix, *argv], cwd=directory, check=False).returncode
                evidence = {"status": {0: "clean", 1: "finding"}.get(code, "unavailable")}
        except OSError as error:
            raise ValueError(f"{component_id}.{role} in {component['path']}: could not start {argv[0]!r}: {error}. "
                             f"Check the executable and pinned tool installation. {help_text} {rerun}") from error
        if code:
            if report:
                Path(report).write_text(json.dumps(evidence), encoding="utf-8")
            print(f"{component_id}.{role} in {component['path']}: {argv[0]} exited {code}. "
                  f"{help_text} {rerun}", file=sys.stderr)
            return code if code > 0 else 128 - code
    if report:
        Path(report).write_text('{"status":"clean"}', encoding="utf-8")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("component")
    parser.add_argument("role")
    args = parser.parse_args()
    try:
        sys.exit(run(args.component, args.role))
    except (KeyError, TypeError, OSError, ValueError) as error:
        print(f"COMPONENT {error}", file=sys.stderr)
        sys.exit(2)

