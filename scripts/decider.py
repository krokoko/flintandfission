"""Offline shadow evaluation. Only the rival's observation enters the model."""
import json
import os
from pathlib import Path
import resource
from statistics import median
import sys
import tempfile
from time import perf_counter

os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
os.environ.setdefault("OMP_NUM_THREADS", "4")
from huggingface_hub import snapshot_download


def snapshot(name, revision):
    return Path(snapshot_download(
        name, revision=revision,
        allow_patterns=["*.json", "*.safetensors", "*.jinja", "merges.txt"],
        ignore_patterns=["eval/*", "provenance.json", "train_config.json"],
        local_files_only=sys.argv[1:] != ["--prepare"],
    ))


base = snapshot("Qwen/Qwen3.5-2B-Base", "b1485b2fa6dfa1287294f269f5fb618e03d52d7c")
weights = snapshot("StrandsAgents/strands-decider-2B-qwen3.5-v1-2610",
                   "4d27d8d7edcfd6616806c8684e20e2673684e283")
if sys.argv[1:] == ["--prepare"]:
    sys.exit(0)

from strands_decider.infer import load_engine
from strands_decider.schema import ChoiceQuestion

# Point the adapter at the pinned base without changing shared cache files.
with tempfile.TemporaryDirectory() as folder:
    for item in weights.iterdir():
        dest = Path(folder) / item.name
        if item.name == "strands_decider_config.json":
            config = json.loads(item.read_text())
            config["base_model"] = str(base)
            dest.write_text(json.dumps(config))
        else:
            dest.symlink_to(item)
    engine = load_engine(folder, device="cpu")

question = ChoiceQuestion(
    instructions="Select the best strategy to win this RTS duel at second 90.",
    criteria={
        "Measured": "Prioritize defense and group troops for waves every 16 seconds.",
        "Standard": "Keep the current strategy and attack every 8 seconds.",
        "Relentless": "Prioritize recruiting and press an advantage every 4 seconds.",
    },
)
times = []
baseline = selected = changed = 0
for row in map(json.loads, sys.stdin):
    start = perf_counter()
    answer = engine.ask(json.dumps(row["observation"]), {"pace": question}).answers["pace"]
    elapsed = perf_counter() - start
    times.append(elapsed)
    pace = answer.choice if answer.confidence >= 0.9 and elapsed <= 1 else "Standard"
    results = row["seat_zero_results"]
    # The evaluated rival occupies seat one.
    baseline += results["Standard"] == "Defeat"
    selected += results[pace] == "Defeat"
    changed += pace != "Standard"
    print(json.dumps(dict(row, suggestion=answer.choice, confidence=answer.confidence,
                          applied=pace, seconds=elapsed)), flush=True)
print(json.dumps(dict(matches=len(times), standard_wins=baseline, selected_wins=selected,
                      changes=changed, median_seconds=median(times),
                      peak_rss_native=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)))
