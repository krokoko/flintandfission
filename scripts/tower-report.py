"""Compare each opening to the same commander in the same seat on the same map."""
import json
from pathlib import Path
from statistics import median

ARMS = [(None, 0, False)] + [
    (seat, start, inner)
    for start, inner in [(35, False), (55, False), (35, True)]
    for seat in (0, 1)
]


def summarize(rows):
    if [r["seed"] for r in rows] != list(range(401, 501)):
        raise ValueError("Incomplete tower schedule")
    for row in rows:
        games = row["games"]
        if [(g["warden"], g["start"], g["inner"]) for g in games] != ARMS:
            raise ValueError("Inconsistent seat or strategy")
        for g in games:
            if g["seat_zero_result"] not in ("Victory", "Defeat", "Timeout", "Draw"):
                raise ValueError("Unknown result")
    for index, (seat, start, inner) in enumerate(ARMS):
        games = [r["games"][index] for r in rows]
        result = [g["seat_zero_result"] for g in games]
        side = seat or 0
        times = [g["first_towers"][side] for g in games if g["first_towers"][side] is not None]
        record = {
            "warden": seat, "start": start, "inner": inner,
            "wins": result.count(("Victory", "Defeat")[side]),
            "timeouts": result.count("Timeout"), "draws": result.count("Draw"),
            "completed": len(times), "median_first_tower": median(times) if times else None,
        }
        if inner:
            record["changed_positions"] = sum(
                g["positions"][side] != r["games"][1 + side]["positions"][side]
                for g, r in zip(games, rows)
            )
        yield record


if __name__ == "__main__":
    path = Path("target/towers.jsonl")
    with path.open() as stream:
        print(json.dumps(list(summarize([json.loads(line) for line in stream])), indent=2))
