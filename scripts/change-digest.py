"""Publish fixed, consecutive 48-hour summaries of changes reaching the default branch."""
from datetime import date, datetime, timedelta, timezone
import json
import os
from pathlib import Path
import re
import subprocess
from urllib.parse import urlencode, urlsplit


EPOCH = date(1970, 1, 1)
PERIOD = timedelta(days=2)
CURSOR = "init-jones-digest-cursor"
PREFIX = "Next 48-hour UTC window starts "
LABEL = "change-digest"
OTHER = "Other merged changes"
SECTIONS = ("Action required", "New and improved", "Fixes", "Documentation and maintenance")
ZERO = "0" * 40


def boundary(day):
    return EPOCH + ((day - EPOCH) // PERIOD) * PERIOD


def api(method, endpoint, payload=None):
    args = ["gh", "api", "--include", "--method", method, endpoint]
    if payload is not None:
        args.extend(["--input", "-"])
    output = subprocess.check_output(args, input=json.dumps(payload) if payload is not None else None, text=True)
    headers, _, body = output.partition("\n\n")
    # Pagination of repository activity uses opaque cursors supplied by GitHub.
    next_link = re.search(r'^link:.*?<([^>]+)>; rel="next"', headers, re.I | re.M)
    next_page = None
    if next_link:
        target = urlsplit(next_link[1])
        if target.netloc != urlsplit(os.environ["GITHUB_API_URL"]).netloc:
            raise ValueError("Unexpected GitHub pagination host")
        next_page = target.geturl()
    return json.loads(body), next_page


def pages(path, **query):
    path += "?" + urlencode({"per_page": 100, **query})
    while path:
        rows, path = api("GET", path)
        yield rows


def rows(path, **query):
    for page in pages(path, **query):
        yield from page


def escaped(value):
    text = " ".join(value.split())[:240]
    # Render Markdown/HTML, mentions, automatic links and references as literal prose.
    return re.sub(r"[&<>@#:\\\[\]()`*_~!|]|(?i:(?<=www)\.(?=[a-z0-9]))",
                  lambda match: f"&#{ord(match[0])};", text)


def reader_note(body):
    body = re.sub(r"<!--.*?(?:-->|\Z)", "", body or "", flags=re.S)
    match = re.search(r"^## Reader impact\s*$(.*?)(?=^#{1,6}\s|\Z)", body, re.M | re.S | re.I)
    return match[1].strip().split("\n\n", 1)[0] if match else ""


def commit_sha(value):
    if not re.fullmatch(r"[a-f0-9]{40}", value):
        raise ValueError("Invalid commit SHA from GitHub")
    return value


def utc_date(row, field):
    return datetime.fromisoformat(row[field].replace("Z", "+00:00")).astimezone(timezone.utc).date()


def changes(repo, branch, start, end, policy, url):
    path = f"repos/{repo}"
    entries, merge_commits, reverts = {}, {}, {}
    for pr in rows(path + "/pulls", state="closed", base=branch, sort="updated", direction="desc"):
        if utc_date(pr, "updated_at") < start:
            break
        if not pr["merged_at"] or not start <= utc_date(pr, "merged_at") < end:
            continue
        number = int(pr["number"])
        labels = {label["name"].casefold() for label in pr["labels"]}
        section = next((s for s in SECTIONS if labels.intersection(policy[s])), OTHER)
        key = f"#{number}"
        entries[key] = (section, reader_note(pr["body"]) or pr["title"], f"{url}/pull/{number}")
        if pr.get("merge_commit_sha"):
            merge_commits[pr["merge_commit_sha"]] = key
        if pr["title"].casefold().startswith("revert"):
            target = re.search(r"\bReverts\s+(?:" + re.escape(repo) + r")?(#\d+)\b", pr["body"] or "", re.I)
            if target:
                reverts[key] = target[1]
    head = base = None
    seen = set()
    for event in rows(path + "/activity", ref=f"refs/heads/{branch}", direction="desc"):
        arrived = utc_date(event, "timestamp")
        if arrived < start:
            break
        if arrived >= end:
            continue
        before, after = commit_sha(event["before"]), commit_sha(event["after"])
        if head is None:
            head = after
        base = before
        if event["activity_type"] not in ("push", "force_push", "branch_creation") or after == ZERO:
            continue  # PR merges and merge queues are covered by merged_at above.
        if before == ZERO:
            commits = rows(path + "/commits", sha=after)
        else:
            commits = (commit for page in pages(f"{path}/compare/{before}...{after}") for commit in page["commits"])
        for commit in commits:
            sha = commit_sha(commit["sha"])
            if sha in seen or sha in merge_commits:
                continue
            seen.add(sha)
            # Squash, merge, and rebase may have different commit identities. Ask GitHub
            # about the actual default-branch SHA instead of matching titles or dates.
            associated = rows(f"{path}/commits/{sha}/pulls")
            if any(p["merged_at"] and utc_date(p, "merged_at") < end and p["base"]["ref"] == branch
                   and p["base"]["repo"]["full_name"].casefold() == repo.casefold() for p in associated):
                continue
            message = commit["commit"]["message"]
            target = re.search(r"^This reverts commit ([a-f0-9]{40})\b", message, re.M | re.I)
            section = "Fixes" if target else OTHER
            entries[sha] = (section, message.partition("\n")[0] or "Direct commit", f"{url}/commit/{sha}")
            if target:
                reverts[sha] = target[1].lower()
    for target in set(reverts.values()):
        reverted_key = merge_commits.get(target, target)
        if reverted_key in entries:
            section, text, link = entries[reverted_key]
            entries[reverted_key] = (section, "Reverted in this window: " + text, link)
    compare = f"{url}/compare/{base}...{head}" if base and head and ZERO not in (base, head) else None
    if head and not compare and head != ZERO:
        compare = f"{url}/commits/{head}/"
    return entries, compare


def render(start, entries, compare):
    end = start + PERIOD
    marker = f"<!-- init-jones:change-digest:{start}/{end} -->"
    title = f"Change digest for {start} through {end - timedelta(days=1)}"
    lines = [marker, f"Changes that reached the default branch from {start} 00:00 UTC up to {end} 00:00 UTC (exclusive)."]
    if not entries:
        lines.extend(["", "No changes reached the default branch during this window."])
    # GitHub issue bodies are limited to 65,536 characters. Bound escaped prose
    # as well as the number of rows and leave room for group counts and links.
    remaining = 50
    chars = 60000
    for section in (*SECTIONS, OTHER):
        items = sorted((key, text, link) for key, (group, text, link) in entries.items() if group == section)
        if not items:
            continue
        lines.extend(["", f"## {section}", ""])
        shown = 0
        for key, text, link in items[:remaining]:
            line = f"- {escaped(text)} ([{key[:12]}]({link}))"
            if len(line) > chars:
                break
            lines.append(line)
            chars -= len(line) + 1
            shown += 1
        remaining -= shown
        if len(items) > shown:
            lines.extend(["", f"{len(items) - shown} additional changes in this group."])
    if compare:
        lines.extend(["", f"[Full change history]({compare})"])
    return marker, title, "\n".join(lines)


def reconcile(endpoint, existing, marker, title, body):
    match = next((i for i in existing if (i.get("body") or "").splitlines()[:1] == [marker]), None)
    if match is None:
        api("POST", endpoint, {"title": title, "body": body, "labels": [LABEL]})
        return
    issue_path = f"{endpoint}/{match['number']}"
    if match["body"] != body or match["title"] != title:
        api("PATCH", issue_path, {"title": title, "body": body})
    if LABEL not in {label["name"] for label in match["labels"]}:
        api("POST", issue_path + "/labels", {"labels": [LABEL]})


def label_groups(policy):
    if not isinstance(policy, dict) or set(policy) != set(SECTIONS):
        raise ValueError("Restore the four change digest sections in quality/change-digest.json.")
    for section, labels in policy.items():
        if not isinstance(labels, list) or any(not isinstance(label, str) or not label.strip() for label in labels):
            raise ValueError(f"Set {section!r} in quality/change-digest.json to an array of label names.")
    return {s: {label.casefold() for label in policy[s]} for s in SECTIONS}


def run(repo, branch, url, today, mode, requested, policy):
    if mode not in ("preview", "publish"):
        raise ValueError("Choose preview or publish")
    policy = label_groups(policy)
    end = boundary(today)
    labels_path = f"repos/{repo}/labels"
    labels = {label["name"]: label for label in rows(labels_path)}
    cursor = None
    if CURSOR in labels:
        description = labels[CURSOR].get("description") or ""
        if not description.startswith(PREFIX):
            raise ValueError(f"Restore the date in the {CURSOR} label description before continuing")
        cursor = date.fromisoformat(description.removeprefix(PREFIX))
        if boundary(cursor) != cursor or cursor > end:
            raise ValueError(f"Restore a completed UTC window boundary in {CURSOR}")
    start = cursor or end - PERIOD
    stop = end
    if requested:
        start = date.fromisoformat(requested)
        if start != boundary(start) or start + PERIOD > end or start < EPOCH:
            raise ValueError("Choose the start date of a complete 48-hour UTC window anchored at 1970-01-01")
        stop = start + PERIOD
    elif mode == "preview" and start == end:
        start = end - PERIOD
    issues = None
    endpoint = f"repos/{repo}/issues"
    if start == stop:
        summary(f"No complete change digest windows are due before {end} UTC.")
    while start < stop:
        entries, compare = changes(repo, branch, start, start + PERIOD, policy, url)
        marker, title, body = render(start, entries, compare)
        summary(f"# {title}\n\n{body}")
        if mode == "publish":
            # Anchor a fresh schedule before publishing. A job lost between issue creation
            # and cursor advancement must still retry the same window, even days later.
            if cursor is None and (not requested or start == end - PERIOD):
                api("POST", labels_path, {"name": CURSOR, "color": "ededed", "description": PREFIX + str(start)})
                cursor = start
            if entries:
                if LABEL not in labels:
                    api("POST", labels_path, {"name": LABEL, "color": "1d76db", "description": "Changes reaching the default branch"})
                    labels[LABEL] = True
                if issues is None:
                    issues = [i for i in rows(endpoint, state="all", creator="github-actions[bot]")
                              if "pull_request" not in i and i["user"]["login"] == "github-actions[bot]"]
                reconcile(endpoint, issues, marker, title, body)
            if cursor == start:
                cursor += PERIOD
                api("PATCH", f"{labels_path}/{CURSOR}", {"description": PREFIX + str(cursor)})
        start += PERIOD


def summary(text):
    with Path(os.environ["GITHUB_STEP_SUMMARY"]).open("a", encoding="utf-8") as out:
        print(text, "\n", file=out)


if __name__ == "__main__":
    repo = os.environ["GITHUB_REPOSITORY"]
    mode = "publish" if os.environ["GITHUB_EVENT_NAME"] == "schedule" else os.environ["DIGEST_MODE"]
    run(repo, os.environ["DEFAULT_BRANCH"], f"{os.environ['GITHUB_SERVER_URL']}/{repo}", datetime.now(timezone.utc).date(),
        mode, os.environ.get("WINDOW_START"), json.loads(Path("quality/change-digest.json").read_text(encoding="utf-8")))

