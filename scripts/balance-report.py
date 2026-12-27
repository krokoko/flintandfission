"""Compare identical duel schedules without treating censored results as wins."""
from collections import Counter
import json
from pathlib import Path
from statistics import median
import subprocess

def summarize(rows, mirror):
    expected = [(seed, rotation) for seed in range(1, 251)
                for rotation in range(1 if mirror else 2)]
    if [(r["seed"], r["rotation"]) for r in rows] != expected:
        raise ValueError("Incomplete or reordered seed schedule")
    wins = Counter()
    styles = Counter()
    appearances = Counter()
    for r in rows:
        sides = r["sides"]
        levels = [1, 1] if mirror else ([2, 0] if r["rotation"] == 0 else [0, 2])
        if ((r["opening_age"], r["map"], r["limit"]) != (0, 1, 1200)
                or [s["difficulty"] for s in sides] != levels):
            raise ValueError("Incompatible trial settings")
        result = r["seat_zero_result"]
        if result not in ("Victory", "Defeat", "Timeout", "Draw"):
            raise ValueError(f"Unexpected duel outcome {result!r}")
        if (r["mirror"] != mirror or [s["seat"] for s in sides] != [0, 1]
                or (result == "Timeout" and r["seconds"] != r["limit"])):
            raise ValueError("Inconsistent duel metadata")
        appearances.update(s["doctrine"] for s in sides)
        if result in ("Victory", "Defeat"):
            seat = int(result == "Defeat")
            wins[seat if mirror else levels[seat]] += 1
            styles[sides[seat]["doctrine"]] += 1
    return {
        "matches": len(rows),
        "seat_zero_wins" if mirror else "hard_wins": wins[0 if mirror else 2],
        "seat_one_wins" if mirror else "relaxed_wins": wins[1 if mirror else 0],
        "timeouts": sum(r["seat_zero_result"] == "Timeout" for r in rows),
        "draws": sum(r["seat_zero_result"] == "Draw" for r in rows),
        "median_seconds": median(r["seconds"] for r in rows),
        "matches_with_advancement": sum(any(s["age"] > 0 for s in r["sides"]) for r in rows),
        "possible_stalls": sum(s["possible_stall"] for r in rows for s in r["sides"]),
        "checkpoints": sum(r["replay_checks"] for r in rows),
        "wins_by_doctrine": dict(styles),
        "appearances_by_doctrine": dict(appearances),
    }


def main():
    reference = json.loads(Path("docs/balance-70.json").read_text())
    out = Path("target/balance")
    out.mkdir(parents=True, exist_ok=True)
    report = {}
    for mode in ("paired", "mirror"):
        args = ["mise", "run", "simulate"]
        if mode == "mirror":
            args.append("mirror")
        with (out / f"{mode}.jsonl").open("w") as stream:
            subprocess.run([*args, "1", "250", "1200"], stdout=stream, check=True)
        rows = [json.loads(line) for line in (out / f"{mode}.jsonl").read_text().splitlines()]
        metrics = summarize(rows, mode == "mirror")
        report[mode] = metrics
        print(f"\n{mode}   Build 70 -> current")
        for key, value in metrics.items():
            print(f"{key:28} {reference[mode].get(key, 'untracked')} -> {value}")
    (out / "summary.json").write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    main()
