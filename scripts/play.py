"""Build the hosted or self-contained offline edition of Flint & Fission."""
import base64
from html import escape
from pathlib import Path
import subprocess
import sys
import tomllib


def build_label():
    version = tomllib.loads(Path("Cargo.toml").read_text())["package"]["version"]

    def git(*args):
        return subprocess.check_output(["git", *args], text=True, stderr=subprocess.DEVNULL).strip()

    try:
        revision = git("rev-parse", "--short=8", "HEAD")
        if git("rev-parse", "--is-shallow-repository") == "true":
            number = git("show", "-s", "--format=%ct", "HEAD")
        else:
            number = git("rev-list", "--count", "HEAD")
        if git("status", "--porcelain", "--", "Cargo.toml", "Cargo.lock", "src", "ui", "assets", "scripts/play.py", "scripts/cloud.py"):
            revision += " modified"
    except (FileNotFoundError, subprocess.CalledProcessError):
        number, revision = "0", "local source"
    return f"Version {version} · Build {number} · {revision}"



target = "wasm32-unknown-unknown"
if target not in subprocess.check_output(["rustup", "target", "list", "--installed"], text=True).splitlines():
    subprocess.run(["rustup", "target", "add", target], check=True)
subprocess.run(["cargo", "build", "--release", "--lib", "--locked", "--target", target], check=True)
binary = Path("target", target, "release", "flintandfission.wasm")
label = build_label()
page = Path("ui/index.html").read_text().replace("BUILD_LABEL", escape(label))
# Keep license texts accessible in both the offline file and the hosted edition.
notices = "\n\n".join(Path(f).read_text() for f in ("LICENSE", "THIRD_PARTY_NOTICES.md", "THIRD_PARTY_LICENSES.txt"))
page = page.replace("<!-- license texts -->", escape(notices))
page = page.replace("GITHUB_MARK", base64.b64encode(Path("site/github.svg").read_bytes()).decode())
page = page.replace("/* theme */", Path("ui/theme.css").read_text())
for name in ("languages", "display", "terrain", "weather", "outlook", "geometry", "ruin", "warden-models", "wardens", "power", "architecture", "early-architecture", "middle-architecture", "late-architecture", "yards", "actors", "heroes", "cavalry", "vehicles", "renderer", "visibility", "tactics", "orders", "projectiles", "rift", "logistics", "orbit", "cards", "economy", "advisor", "research", "skirmish", "menu", "saves", "atlas", "unit-research", "score", "soundscape", "music", "game"):
    page = page.replace(f"/* {name} */", Path(f"ui/{name}.js").read_text())
page = page.replace("/* field recordings */ null", Path("assets/soundscape.json").read_text())
page = page.replace("/* instrument map */ null", Path("assets/instruments.json").read_text())
images = {
    "VALLEY_DATA": Path("assets/valley.png"),
    "MASONRY_DATA": Path("assets/masonry.png"),
    "GROUND_DATA": Path("assets/ground.jpg"),
    "MATERIAL_DATA": Path("assets/surfaces.png"),
    "WORKWEAR_DATA": Path("assets/workwear.png"),
}
recordings = {
    "MP3_FIELD": Path("assets/soundscape.mp3"),
    "MP3_RIVER": Path("assets/river.mp3"),
    "FIELD_SOUNDS": Path("assets/soundscape.ogg"),
    "RIVER_INSTRUMENTS": Path("assets/river.ogg"),
}
meshes = {
    "/* settlement meshes */ null": Path("assets/settlement.json"),
    "/* workshop mesh */ null": Path("assets/workshop.json"),
    "/* citizen poses */ null": Path("assets/citizen.json"),
}
if "--cloud" in sys.argv:
    from cloud import publish
    publish(page, binary, images, recordings, meshes, label)
    sys.exit(0)

page = page.replace("/* offline bytes */", Path("ui/offline-bytes.js").read_text())
for marker, path in (images | recordings).items():
    page = page.replace(marker, base64.b64encode(path.read_bytes()).decode())
for marker, path in meshes.items():
    page = page.replace(marker, path.read_text().strip())
out = Path("target/FlintAndFission.html").resolve()
out.write_text(page.replace("WASM_DATA", base64.b64encode(binary.read_bytes()).decode()))
print(out)
if "--build-only" not in sys.argv:
    if subprocess.run(["open", out.as_uri()], capture_output=True).returncode:
        print("Automatic launch unavailable. Open this file in your browser:", out.as_uri())
