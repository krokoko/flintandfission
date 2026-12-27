"""Verify the project's documented product action through its public root tasks."""

import json
import re
import subprocess

from json_outcome import check_json, read_json


POLICY = "quality/first-run.json"


def first_run(root):
    policy = json.loads((root / POLICY).read_text(encoding="utf-8"))
    # Markdown may request only this reviewed root entry point. Task names and
    # argv for CLI probes come from the contract, never from Markdown.
    if policy["command"] != ["mise", "run"]:
        raise ValueError(f"Restore the local default command ['mise', 'run'] in {POLICY}.")
    task = policy.get("task")
    if not task:
        raise ValueError("Declare workflows and first_run in .init-jones.json, then regenerate the project and its README quickstart.")
    if not re.fullmatch(r"[a-z][a-z0-9-]*", task) or task in {"default", "deploy", "invoke", "setup", "check", "smoke"}:
        raise ValueError(f"Choose a named local product action as the first-run task in {POLICY}.")
    project = json.loads((root / ".init-jones.json").read_text(encoding="utf-8"))
    if project["profile"] == "composed":
        source = project.get("first_run", {})
        workflows = project.get("workflows", {})
        if (source.get("task") != task or task not in workflows or workflows[task].get("manual")
                or source.get("interface") != policy.get("interface")):
            raise ValueError(f"Regenerate {POLICY} from the project's declared local first_run workflow.")
        public_tasks = set(workflows)
    else:
        public_tasks = {task, *policy["public_tasks"]}
    if policy.get("interface") == "cli" and set(policy.get("cli", {})) != {"success", "failure"}:
        raise ValueError(f"Add a CLI success input and failure input to {POLICY}.")
    if not isinstance(policy["stdout"], str) or policy["stdout"].strip().lower() in {"", "smoke passed"}:
        raise ValueError(f"Record the observable product output of `mise run` in {POLICY}.")
    return policy, public_tasks


def invoke(root, argv, stdin=None):
    return subprocess.run(argv, cwd=root, input=stdin if stdin is not None else "",
                          capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300)


def check_example(root, text, assertions, label):
    try:
        check_json(read_json(text), None, assertions, root=root)
    except ValueError as error:
        raise ValueError(f"{label}: {error}") from error


def verify_output(root, argv, expected, stdin=None, *, assertions=None):
    result = invoke(root, argv, stdin)
    if result.returncode:
        diagnostic = (result.stderr or result.stdout).strip()[-4000:]
        raise ValueError(f"{argv!r} exited {result.returncode}. Repair the first-run task and its prerequisites.\n{diagnostic}")
    if assertions is not None:
        for label, text in (("documented output", expected), ("actual stdout", result.stdout)):
            check_example(root, text, assertions, f"{argv!r} {label}")
    elif result.stdout.removesuffix("\n") != expected.removesuffix("\n"):
        raise ValueError(f"{argv!r} stdout differs from {POLICY}. Expected {expected[:2000]!r}, got {result.stdout[:2000]!r}.")


def verify(root, policy):
    verify_output(root, policy["command"], policy["stdout"], assertions=policy.get("json_assertions"))
    if "cli" in policy:
        for name in ("success", "failure"):
            probe = policy["cli"][name]
            args = probe.get("args", [])
            if not isinstance(args, list) or not all(isinstance(arg, str) and arg != ":::" for arg in args):
                raise ValueError(f"Use a single CLI invocation for {POLICY} cli.{name}.args.")
            argv = ["mise", "run", policy["task"], "--", *args]
            if name == "success":
                if not args and not probe.get("stdin"):
                    raise ValueError(f"Exercise a user argument or stdin in {POLICY} cli.success.")
                verify_output(root, argv, probe["stdout"], probe.get("stdin"), assertions=probe.get("json_assertions"))
            elif invoke(root, argv, probe.get("stdin")).returncode == 0:
                raise ValueError(f"{argv!r} accepted the failure input. Propagate the application's nonzero exit status to its caller.")

