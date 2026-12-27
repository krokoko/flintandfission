"""Bake CC0 ground scans and a periodic moisture field into four WebGL tiles."""

import hashlib
import json
from pathlib import Path
import subprocess

import bpy
import numpy as np

cache = Path("target/art/ground")
cache.mkdir(parents=True, exist_ok=True)
for name, (url, checksum) in json.loads(Path("art/ground.json").read_text()).items():
    target = cache / name
    if not target.exists():
        subprocess.run(["curl", "-fsSL", url, "-o", target], check=True)
    if hashlib.sha256(target.read_bytes()).hexdigest() != checksum:
        raise ValueError(f"Unexpected source data in {target}")


def read(name):
    image = bpy.data.images.load(str(cache / (name + ".jpg")))
    image.colorspace_settings.name = "Non-Color"
    assert tuple(image.size) == (1024, 1024)
    pixels = np.empty(1024 * 1024 * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(1024, 1024, 4)[:, :, :3]


def material(name):
    # Same upper-left light as the projected shadows. Work in linear light.
    diffuse = read(name + "_Diffuse") ** 2.2
    normal = read(name + "_nor_gl") * 2 - 1
    occlusion = read(name + "_AO")
    sun = np.maximum(0, normal @ [-0.56, 0.43, 0.71])
    shaded = diffuse * (0.30 + sun[:, :, None]) * (0.4 + 0.6 * occlusion)
    print(name, shaded.mean(axis=(0, 1)) ** (1 / 2.2))
    return shaded.reshape(512, 2, 512, 2, 3).mean(axis=(1, 3)) ** (1 / 2.2)


def field():
    # Wrap each octave at the tile boundary. The two smaller channels
    # drive independent horizontal and vertical displacement.
    rng = np.random.default_rng(317)
    result = np.zeros((512, 512, 3))
    for n, gain in [(4, .54), (8, .31), (16, .20), (32, .13), (64, .09), (128, .065)]:
        values = rng.random((n, n, 3)) - .5
        i, f = np.divmod(np.arange(512) * n / 512, 1)
        i = i.astype(int)
        f = (f * f * (3 - 2 * f))[:, None]
        rows = values[:, i] * (1 - f) + values[:, (i + 1) % n] * f
        result += gain * (rows[i] * (1 - f[:, None]) + rows[(i + 1) % n] * f[:, None])
    return result + .5


pixels = np.ones((1024, 1024, 4), dtype=np.float32)
pixels[512:, :512, :3] = material("leafy_grass")
pixels[512:, 512:, :3] = material("brown_mud_dry")
pixels[:512, :512, :3] = material("dry_river_pebbles")
pixels[:512, 512:, :3] = field()
image = bpy.data.images.new("Twin Fords", width=1024, height=1024, alpha=False)
image.colorspace_settings.name = "Non-Color"
image.pixels.foreach_set(pixels.clip(0, 1).ravel())
image.file_format = "JPEG"
image.filepath_raw = str(Path("assets/ground.jpg").resolve())
image.save(quality=95)
