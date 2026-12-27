"""Summarize paired changes in camp allocation and command order."""
from collections import Counter
import json
from pathlib import Path

arms = [(swap, reverse) for swap in (False, True) for reverse in (False, True)]
counts = {arm: Counter() for arm in arms}
totals = Counter()
with Path("target/seats.jsonl").open() as stream:
    rows = [json.loads(line) for line in stream]
if [row["seed"] for row in rows] != list(range(401, 601)):
    raise ValueError("Incomplete seat schedule")
for row in rows:
    games = row["games"]
    if [(g["swapped"], g["reversed"]) for g in games] != arms:
        raise ValueError("Missing or reordered seat comparison")
    camps = row["camps"]
    for game, arm in zip(games, arms):
        swapped, reversed_order = arm
        result = game["seat_zero_result"]
        if result not in ("Victory", "Defeat", "Draw", "Timeout"):
            raise ValueError("Unknown result")
        counts[arm][result] += 1
        if result in ("Victory", "Defeat"):
            seat = int(result == "Defeat")
            camp = seat ^ swapped
            totals["decided"] += 1
            totals["seat_zero_wins"] += seat == 0
            totals["first_command_wins"] += seat == reversed_order
            totals["original_camp_zero_wins"] += camp == 0
            if camps[0][0] != camps[1][0]:
                totals["distinct_horizontal_positions"] += 1
                totals["left_camp_wins"] += camps[camp][0] < camps[1 - camp][0]
for arm, results in counts.items():
    print(f"swap={arm[0]} reverse={arm[1]}", dict(results))
print(json.dumps(totals, indent=2))
