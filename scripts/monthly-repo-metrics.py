"""Publish one issue per completed UTC month using repository issue and pull request data."""
from datetime import date, datetime, timedelta, timezone
import json
import os
from pathlib import Path
from statistics import median
import subprocess
from urllib.parse import urlencode


def previous_month(today):
    end = today.replace(day=1)
    start = (end - timedelta(days=1)).replace(day=1)
    return start, end


def api(method, endpoint, **fields):
    args = ["gh", "api", "--method", method, endpoint]
    for key, value in fields.items():
        args.extend(["--raw-field", f"{key}={value}"])
    return json.loads(subprocess.check_output(args))


def recent(endpoint, start, since=False):
    query = {"state": "all", "sort": "updated", "direction": "desc", "per_page": 100}
    if since:
        # The Issues API's `since` is exclusive. Include exactly midnight on day one.
        query["since"] = f"{start - timedelta(days=1)}T23:59:59Z"
    page = 1
    seen = set()
    while True:
        rows = api("GET", endpoint + "?" + urlencode({**query, "page": page}))
        for row in rows:
            if date.fromisoformat(row["updated_at"][:10]) < start:
                return
            if row["number"] not in seen:
                seen.add(row["number"])
                yield row
        if len(rows) < 100:
            return
        page += 1


def in_month(row, field, start, end):
    value = row.get(field)
    return value and start <= date.fromisoformat(value[:10]) < end


def elapsed(rows, event):
    durations = []
    for row in rows:
        created, finished = (datetime.fromisoformat(row[key].replace("Z", "+00:00")) for key in ("created_at", event))
        durations.append((finished - created).total_seconds() / 86400)
    return f"{median(durations):.1f} days (n={len(rows)})" if durations else "— (n=0)"


def publish(repo, server_url, today):
    start, end = previous_month(today)
    month = start.strftime("%Y-%m")
    marker = f"<!-- init-jones:monthly-metrics:{month} -->"
    title = f"Repository metrics for {month}"
    endpoint = f"repos/{repo}/issues"
    issues = [row for row in recent(endpoint, start, since=True) if "pull_request" not in row]
    pulls = list(recent(f"repos/{repo}/pulls", start))
    report = next((row for row in issues if row["user"]["login"] == "github-actions[bot]"
                   and (row.get("body") or "").splitlines()[:1] == [marker]), None)
    # Reporting issues are administrative activity and would inflate later monthly counts.
    issues = [row for row in issues if not (row["user"]["login"] == "github-actions[bot]"
              and (row.get("body") or "").startswith(("<!-- init-jones:monthly-metrics:", "<!-- init-jones:change-digest:")))]
    until = end - timedelta(days=1)
    lines = [marker, f"Activity from {start} through {until} (UTC).", "", "| Event | Count |",
             "| --- | ---: |"]
    for label, kind, qualifier, field, rows in [
        ("Issues opened", "issue", "created", "created_at", issues),
        ("Issues closed", "issue", "closed", "closed_at", issues),
        ("Pull requests opened", "pr", "created", "created_at", pulls),
        ("Pull requests merged", "pr", "merged", "merged_at", pulls),
    ]:
        query = urlencode({"q": f"repo:{repo} is:{kind} {qualifier}:{start}..{until}"})
        link = f"{server_url}/{repo}/{'issues' if kind == 'issue' else 'pulls'}?{query}"
        count = sum(1 for row in rows if in_month(row, field, start, end))
        lines.append(f"| [{label}]({link}) | {count} |")
    closed = [row for row in issues if in_month(row, "closed_at", start, end)]
    merged = [row for row in pulls if in_month(row, "merged_at", start, end)]
    lines.extend(["", f"Median time from issue creation to closure: {elapsed(closed, 'closed_at')}.",
                  "", f"Median time from pull request creation to merge: {elapsed(merged, 'merged_at')}.",
                  "", "Bot-authored monthly reports and change digests are excluded from the counts."])
    body = "\n".join(lines)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with Path(os.environ["GITHUB_STEP_SUMMARY"]).open("a", encoding="utf-8") as output:
            print(body, file=output)
    if report is None:
        api("POST", endpoint, title=title, body=body)
    elif body != report["body"] or title != report["title"]:
        api("PATCH", f"{endpoint}/{report['number']}", title=title, body=body)


if __name__ == "__main__":
    publish(os.environ["GITHUB_REPOSITORY"], os.environ["GITHUB_SERVER_URL"], datetime.now(timezone.utc).date())

