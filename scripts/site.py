"""Publish the public home page from the checked-in game and handbook art."""
import base64
import json
from pathlib import Path
import re
import shutil
import tempfile

source = Path("site")
out = Path("target/site")
out.parent.mkdir(exist_ok=True)
book = Path("docs/flint-and-fission.html").read_text()
data, _ = json.JSONDecoder().raw_decode(book.split("const D=Object.assign(", 1)[1])
ages = [{key: age[key] for key in ("name", "context", "period")} for age in data["ages"]]
roads = {}
for bundle in Path("docs/handbook-art").glob("scenes-*.js"):
    for index, encoded in re.findall(r'"lane-(\d+)":"([^"]+)"', bundle.read_text()):
        roads[int(index)] = base64.b64decode(encoded, validate=True)
if len(ages) != 14 or set(roads) != set(range(len(ages))):
    raise ValueError("Rebuild the handbook and check road images for every epoch")

with tempfile.TemporaryDirectory(dir="target") as staging:
    root = Path(staging)
    for name in ("index.html", "mark.svg", "github.svg", "site.css", "_headers", "_redirects"):
        shutil.copyfile(source / name, root / name)
    shutil.copyfile("assets/valley.png", root / "valley.png")
    for index, image in roads.items():
        (root / f"lane-{index}.webp").write_bytes(image)
    script = (source / "site.js").read_text().replace("/* epochs */ []", json.dumps(ages))
    (root / "site.js").write_text(script)
    if out.exists():
        shutil.rmtree(out)
    root.rename(out)
