"""Report MutationHQ measurements without imposing an arbitrary score floor."""
import html
import json
import os
from pathlib import Path
import subprocess

output = Path(".artifacts/mutation")
output.mkdir(parents=True, exist_ok=True)
revision = ["--at", "HEAD"] if os.getenv("GITHUB_ACTIONS") else []


# The report compares the worktree with HEAD. Older history is opt-in for
# interactive analysis and does not belong in a pull request check.
def measure(name, *args):
    result = subprocess.run(
        ["mutation", *args, *revision, "--format", "json"],
        env=dict(os.environ, MUT_UPDATE="off", MUT_HISTORY="0"),
        stdout=subprocess.PIPE, check=False,
    )
    (output / name).write_bytes(result.stdout)
    result.check_returncode()
    report = json.loads(result.stdout)
    if report["completeness"] != "complete" or report["error"]:
        raise SystemExit(f"Incomplete MutationHQ report. See {output / name}")
    return report


report = measure("report.json", "run")
metrics = measure("metrics.json", "query", "metrics", "--judge")
payload = report["payload"]
quality = payload["quality"]
score = quality["signal"]["value"]
lines = [f"## MutationHQ quality {score / 100:.2f} / 100"]
if payload["before"] is not None:
    lines.append(f"Change from baseline {(score - payload['before']) / 100:+.2f}")
for item in quality["scores"]:
    suffix = " (partial)" if item["partial"] else ""
    lines.append(f"- {item['name']} {item['value'] / 100:.2f}{suffix}")
excluded = sum(row["files"] for row in payload["skipped"] if row["reason"] == "excluded")
lines.append(f"- Files excluded by configuration: {excluded}")
# Mutation 0.0.7 reports file contributions as judged metrics, not quality.fix.
costs = [row for row in metrics["payload"]["records"]
         if row.get("level") == "file" and row.get("metric", "").endswith(".cost")]
if costs:
    lines.extend(["", "### Investigate first"])
for item in costs:
    path = html.escape(item["path"]).replace("\n", " ").replace("`", "&#96;")
    metric = item["metric"].removeprefix("structure.").removesuffix(".cost")
    lines.append(f"- <code>{path}</code> — {metric} ({item['value']} points)")
lines.extend(["", "Run `mise exec -- mutation query outline src/lib.rs` for contributing files.", ""])
summary = "\n".join(lines)
print(summary)
(output / "summary.md").write_text(summary)
if os.getenv("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as stream:
        stream.write(summary)
