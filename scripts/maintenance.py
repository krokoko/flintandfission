"""Run weekly checks and reconcile bot-owned issues keyed by the stable registry ID."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile


def collect(gates):
    results = {}
    for gate in gates:
        task = gate["task"]
        print(f"::group::{task}", flush=True)
        with tempfile.TemporaryDirectory() as work:
            report = Path(work) / "result.json"
            env = {**os.environ, "INIT_JONES_GATE_TASK": task, "INIT_JONES_GATE_RESULT": str(report)}
            try:
                code = subprocess.run(["mise", "run", task], timeout=600, env=env).returncode
                if task.startswith("component:"):
                    evidence = json.loads(report.read_text(encoding="utf-8"))
                    if (code == 0) != (evidence["status"] == "clean"):
                        raise ValueError("mise and the analyzer reported inconsistent results")
                else:
                    evidence = {"status": {0: "clean", 1: "finding"}.get(code, "unavailable")}
            except (OSError, KeyError, ValueError, subprocess.TimeoutExpired) as error:
                print(f"{task} unavailable: {error}")
                evidence = {"status": "unavailable"}
        print("::endgroup::", flush=True)
        results[gate["id"]] = evidence
    if "GITHUB_OUTPUT" in os.environ:
        with open(os.environ["GITHUB_OUTPUT"], "a") as output:
            print("results=" + json.dumps(results), file=output)
    else:
        print(json.dumps(results, indent=2))
    return results


def api(method, path, **fields):
    cmd = ["gh", "api", "--method", method, path]
    for name, value in fields.items():
        cmd += ["-f", f"{name}={value}"]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)


def publish(gates, results):
    if (set(results) != {gate["id"] for gate in gates}
        or any(not isinstance(v, dict) or v.get("status") not in ("clean", "finding", "unavailable")
               or (v.get("rule") is not None and not re.fullmatch(r"(clippy::)?[a-z][a-z_0-9]*", v["rule"]))
               for v in results.values())):
        raise ValueError("Incomplete scan: existing issues have been preserved")
    repo = os.environ["GITHUB_REPOSITORY"]
    run = f"{os.environ['GITHUB_SERVER_URL']}/{repo}/actions/runs/{os.environ['GITHUB_RUN_ID']}"
    owner = json.loads(Path(".init-jones.json").read_text()).get("owner") or "repository maintainers"
    endpoint = f"repos/{repo}/issues"
    pages = json.loads(subprocess.check_output(["gh", "api", "--paginate", "--slurp", f"{endpoint}?state=all&per_page=100"]))
    existing = [i for page in pages for i in page if "pull_request" not in i and i["user"]["login"] == "github-actions[bot]"]
    for gate in gates:
        marker = f"<!-- init-jones:maintenance:{gate['id']} -->"
        issue = next((i for i in existing if (i.get("body") or "").startswith(marker + "\n")), None)
        number = issue["number"] if issue else None
        result = results[gate["id"]]
        if result["status"] == "clean":
            if issue and issue["state"] == "open":
                api("POST", f"{endpoint}/{number}/comments", body=f"Verified clean in [this maintenance run]({run}).")
                api("PATCH", f"{endpoint}/{number}", state="closed", state_reason="completed")
        elif result["status"] == "finding":
            diagnostic = f"Native diagnostic: `{result['rule']}`.\n\n" if result.get("rule") else ""
            body = (f"{marker}\n{gate['reason']}\n\n{diagnostic}{gate['remediation']}\n\n"
                    f"Reproduce with `mise run {gate['task']}`. Owner: {owner}.\n\n[Earliest evidence for this occurrence]({run}).")
            if not issue:
                api("POST", endpoint, title=f"Maintenance: {gate['task']}", body=body)
            elif issue["state"] == "closed":
                api("PATCH", f"{endpoint}/{number}", body=body, state="open")
        else:
            print(f"::error::{gate['task']} unavailable. See scan logs. Existing findings have been preserved.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["collect", "issues"])
    mode = parser.parse_args().command
    gates = [gate for gate in json.loads(Path("quality/gates.json").read_text()) if gate["lane"] == "scheduled"]
    if mode == "collect":
        collect(gates)
    else:
        results = json.loads(os.environ["RESULTS"])
        publish(gates, results)
        sys.exit(int(any(item["status"] != "clean" for item in results.values())))

