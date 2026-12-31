"""Assemble the static alpha from the same sources as the offline release."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import tempfile


def publish(page, binary, images, recordings, meshes, label):
    with tempfile.TemporaryDirectory(dir="target") as staging:
        root = Path(staging)
        assets = root / "assets"
        assets.mkdir()

        def asset(name, data):
            digest = hashlib.sha256(data).hexdigest()[:20]
            path = assets / f"{name.stem}-{digest}{name.suffix}"
            path.write_bytes(data)
            return "/" + path.relative_to(root).as_posix()

        def store(path):
            return asset(path, path.read_bytes())

        for marker, path in images.items():
            page, count = re.subn(r"data:image/\w+;base64," + marker, store(path), page)
            if count != 1:
                raise ValueError(marker)
        page = page.replace('id="vista"', 'id="vista" fetchpriority="high"')
        for marker, path in recordings.items():
            page = page.replace(marker, store(path))
        page = page.replace("WASM_DATA", store(binary))
        page = page.replace("../docs/flint-and-fission.html", "/manual/")
        models = {}
        for marker, path in meshes.items():
            models[path.stem] = store(path)
            page = page.replace(marker, "alphaModels." + path.stem)

        html, script = page.split("<script>")
        game, end = script.split("</script>")
        game_url = asset(Path("game.js"), game.encode())
        loader = Path("scripts/hosted-assets.js").read_text() + "\n"
        loader += Path("ui/cloud.js").read_text().replace("/* models */ null", json.dumps(models))
        loader = loader.replace("GAME_URL", game_url)
        html = html.replace('<div id="home">', '''<div id="loading" role="status">
          <progress id="progress" aria-label="Loading game"></progress>
          <span>Loading game…</span>
          <button hidden onclick="location.reload()">Try again</button>
        </div><div id="home" inert>''')
        (root / "index.html").write_text(html + "<script>" + loader + "</script>" + end)

        manual = root / "manual"
        manual.mkdir()
        book = Path("docs/flint-and-fission.html").read_text()
        # The checked-in artwork catalog can predate the hosted game. Use the
        # same label for its header and exported notes as for the landing page.
        book, count = re.subn(
            r'"version":"Version [^"]+"',
            lambda _: '"version":' + json.dumps(label, ensure_ascii=False),
            book,
        )
        if count != 1:
            raise ValueError(f"Expected one handbook build label, found {count}")
        book = book.replace("Offline edition.", "Web edition.")
        for link in re.findall(r'src="(handbook-art/[\w-]+\.js)"', book):
            book = book.replace(link, store(Path("docs") / link))
        (manual / "index.html").write_text(book)
        # Keep the HTML intact at the edge, including on zones with automatic analytics.
        (root / "_headers").write_text(
            "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n"
            "  Content-Security-Policy: script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; connect-src 'self'\n"
            "/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n"
            "/\n  Cache-Control: public, no-cache, no-transform\n/manual/\n  Cache-Control: public, no-cache, no-transform\n"
        )
        files = [p for p in root.rglob("*") if p.is_file()]
        if len(files) > 20000 or any(p.stat().st_size > 25 * 1024**2 for p in files):
            raise ValueError("Cloudflare Free static asset limits exceeded")
        out = Path("target/cloud")
        if out.exists():
            shutil.rmtree(out)
        root.rename(out)
        print(f"{out} · {len(files)} files")
