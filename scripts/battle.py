"""Expose a read-only verdict in an isolated copy of the offline client."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import time

parser = argparse.ArgumentParser()
parser.add_argument("duration", nargs="?", default="60s")
parser.add_argument("--reproduce", type=Path)
args = parser.parse_args()
build = Path("target/FlintAndFission.html")
page = build.with_name("battle-test.html")
html = build.read_text()
if html.count("</html>") != 1:
    raise SystemExit("Cannot instrument offline client")
page.write_text(html.replace("</html>", """<script>
// Hold terrain constant for best-effort trace replay. Keep gameplay inputs real.
document.getElementById("replace").addEventListener("click", () => {
  document.getElementById("mapSeed").value = "42";
}, true);
function sampleBattle() {
  if (live && state) {
    const valid = [state.food, state.timber, ...state.population].every(
      value => Number.isSafeInteger(value) && value >= 0
    ) && state.sites.every(b => b.work >= 0 && b.work <= 100)
      && document.getElementById("count").textContent === state.population.join(" / ")
      && document.getElementById("clock").textContent === time(state.time);
    document.documentElement.dataset.battle = valid ? "valid" : "invalid";
  } else delete document.documentElement.dataset.battle;
  requestAnimationFrame(sampleBattle);
}
requestAnimationFrame(sampleBattle);
</script></html>"""))
trace = build.with_name(f"battle-{time.time_ns()}.bin")
print(f"Trace: {trace}", flush=True)
options = (["--reproduce", str(args.reproduce)] if args.reproduce else
           ["--exit-on-violation", "--time-limit", args.duration])
env = os.environ.copy()
if env.get("CHROME_SHELL"):
    env["CHROME"] = env["CHROME_SHELL"]
    options.extend(["--chrome-variant", "headless-shell"])
cli = ["node", "node_modules/@antithesishq/bombadil/bin/bombadil.js"]
result = subprocess.run([
    *cli, "browser", "test", "--headless", *options, "--output-path", str(trace),
    page.resolve().as_uri(), "scripts/battle.ts"
], env=env)
if result.returncode:
    raise SystemExit(result.returncode)

# An unfulfilled eventual property can remain undecided when time runs out.
# Require positive evidence of a battle, even when the explorer exits cleanly.
observed = 0
with subprocess.Popen([*cli, "trace", "--json", str(trace)], stdout=subprocess.PIPE) as reader:
    for line in reader.stdout:
        snapshots = json.loads(line)["metadata"]["snapshots"]
        observed += any(s["name"] == "screen" and s["value"]["playing"] for s in snapshots)
if reader.returncode or not observed:
    raise SystemExit("Trace did not confirm live gameplay")
print(f"Verified {observed} live battle observations")
