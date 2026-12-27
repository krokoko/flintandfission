"""Check the path from GitHub's PR and merge-queue events to the root quality task."""

from pathlib import Path
import re

from ruamel.yaml import YAML, YAMLError


WORKFLOW = Path(".github/workflows/quality.yml")
EVENTS = {"pull_request": {"opened", "reopened", "synchronize"}, "merge_group": {"checks_requested"}}


def event_issues(events):
    if isinstance(events, str):
        events = [events]
    if isinstance(events, list):
        events = {name: None for name in events if isinstance(name, str)}
    issues = []
    for name, activities in EVENTS.items():
        if not isinstance(events, dict) or name not in events:
            issues.append(f"Restore the {name} trigger so it starts the Quality gates job.")
            continue
        filters = events[name]
        if filters is None:
            continue
        if not isinstance(filters, dict) or filters.keys() - {"types"}:
            issues.append(f"Keep the required {name} trigger free of branch and path filters so every change can run Quality gates.")
        elif "types" in filters:
            selected = filters["types"]
            if not isinstance(selected, list) or not activities.issubset(selected):
                issues.append(f"Enable the {name} activities {', '.join(sorted(activities))} or use its default triggers.")
    return issues


def expression(value):
    return str(value).strip().removeprefix("${{").removesuffix("}}").strip().lower()


def blocking(record):
    # The required job and step must participate on both events and propagate failure.
    return (expression(record.get("if", True)) in {"true", "success()", "always()"}
            and expression(record.get("continue-on-error", False)) == "false")


def skipped_prerequisites(job, jobs):
    """A skipped prerequisite skips its dependent job under the default success condition."""
    pending = [job]
    visited, conditional = set(), []
    while pending:
        current = pending.pop()
        if expression(current.get("if", True)) == "always()":
            continue
        needs = current.get("needs", [])
        for name in [needs] if isinstance(needs, str) else needs:
            if name not in visited:
                visited.add(name)
                prerequisite = jobs.get(name)
                if (not isinstance(prerequisite, dict)
                        or expression(prerequisite.get("if", True)) not in {"true", "success()", "always()"}):
                    conditional.append(str(name))
                else:
                    pending.append(prerequisite)
    return conditional


def check_step(step, defaults):
    if not isinstance(step, dict) or not isinstance(step.get("run"), str) or not blocking(step):
        return False
    run = {**defaults, **step}
    if run.get("working-directory", ".") not in {".", "./", "${{ github.workspace }}"}:
        return False
    if run.get("shell") not in {None, "bash", "sh", "pwsh", "powershell", "cmd"}:
        return False
    lines = [line.strip() for line in run["run"].splitlines() if line.strip() and not line.lstrip().startswith("#")]
    return len(lines) == 1 and re.fullmatch(r"mise[ \t]+run[ \t]+check(?:[ \t]+#.*)?", lines[0]) is not None


def workflow_issues(root):
    try:
        workflow = YAML(typ="safe", pure=True).load((root / WORKFLOW).read_text(encoding="utf-8-sig"))
        if not isinstance(workflow, dict):
            raise ValueError("Expected a workflow mapping.")
        issues = event_issues(workflow.get("on"))
        jobs = workflow.get("jobs", {})
        required = [job for job in jobs.values() if isinstance(job, dict) and job.get("name") == "Quality gates"]
        if len(required) != 1:
            issues.append("Give exactly one job the required check name 'Quality gates' for pull_request and merge_group.")
        else:
            job = required[0]
            if not blocking(job):
                issues.append("Make the Quality gates job run on both pull_request and merge_group and propagate failures. Check its if and continue-on-error.")
            for name in skipped_prerequisites(job, jobs):
                issues.append(f"Quality gates can be skipped through needs.{name}. Make the prerequisite unconditional or remove it from the required job's dependency path.")
            defaults = {**workflow.get("defaults", {}).get("run", {}), **job.get("defaults", {}).get("run", {})}
            if not any(check_step(step, defaults) for step in job.get("steps", [])):
                issues.append("Restore a dedicated, blocking 'mise run check' step in Quality gates at the repository root using a standard shell.")
    except (OSError, AttributeError, TypeError, ValueError, YAMLError) as error:
        issues = [f"Repair the quality workflow definition. {error}"]
    return [f"{WORKFLOW.as_posix()}: {issue} Rerun mise run check:workflows." for issue in issues]

