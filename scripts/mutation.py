"""Report MutationHQ measurements without imposing an arbitrary score floor."""
import html
import json
import os
from pathlib import Path
import subprocess

output = Path(".artifacts/mutation")
output.mkdir(parents=True, exist_ok=True)
revision = ["--at", "HEAD"] if os.getenv("GITHUB_ACTIONS") else []
result = subprocess.run(
    ["mutation", "run", *revision, "--format", "json"],
    env=dict(os.environ, MUT_UPDATE="off"), stdout=subprocess.PIPE, check=False,
)
(output / "report.json").write_bytes(result.stdout)
result.check_returncode()
report = json.loads(result.stdout)
if report["completeness"] != "complete" or report["error"]:
    raise SystemExit("Incomplete MutationHQ report. See .artifacts/mutation/report.json")
payload = report["payload"]
quality = payload["quality"]
score = quality["signal"]["value"]
lines = [f"## MutationHQ quality {score / 100:.2f} / 100"]
if payload["before"] is not None:
    lines.append(f"Change from baseline {(score - payload['before']) / 100:+.2f}")
for item in quality["scores"]:
    suffix = " (partial)" if item["partial"] else ""
    lines.append(f"- {item['name']} {item['value'] / 100:.2f}{suffix}")
lines.extend(["", "### Investigate first"])
for item in quality["fix"]:
    path = html.escape(item["path"]).replace("\n", " ").replace("`", "&#96;")
    lines.append(f"- <code>{path}</code> — {item['score']} ({item['points']} points)")
lines.extend(["", "Run `mise exec -- mutation query outline src/lib.rs` for contributing files.", ""])
summary = "\n".join(lines)
print(summary)
(output / "summary.md").write_text(summary)
if os.getenv("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as stream:
        stream.write(summary)
