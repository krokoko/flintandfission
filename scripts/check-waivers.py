"""Audit time-limited waivers. Each entry points to the native tool's narrow suppression."""
import datetime
import json
from pathlib import Path


def check(path):
    entries = json.loads(path.read_text())
    if not isinstance(entries, list):
        raise ValueError("expected a list of {rule,path,owner,reason,expires} entries")
    today = datetime.date.today()
    expired = []
    for entry in entries:
        if not isinstance(entry, dict) or any(not isinstance(entry.get(key), str) or not entry[key].strip()
                                             for key in ("rule", "path", "owner", "reason", "expires")):
            raise ValueError("each entry needs nonempty rule, path, owner, reason and expires")
        if datetime.date.fromisoformat(entry["expires"]) <= today:
            expired.append(entry)
    for entry in expired:
        print(f"WAIVER001 {entry['path']} {entry['rule']} expired {entry['expires']} ({entry['owner']}). "
              "Remove the native suppression and fix the finding, or record a reviewed expiry in quality/waivers.json.")
    return int(bool(expired))


if __name__ == "__main__":
    try:
        raise SystemExit(check(Path("quality/waivers.json")))
    except (ValueError, OSError) as error:
        print(f"WAIVER002 quality/waivers.json: {error}")
        raise SystemExit(2)

