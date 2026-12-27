"""Generate an editable Feudal Workshop and a compact mesh for Flint & Fission."""
import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

out = Path("target/art")
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}


def material(name, tint, finish):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = [((tint >> n & 255) / 255) ** 2.2 for n in (16, 8, 0)] + [1]
    mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = mat.diffuse_color
    materials[name] = tint + (finish << 24)
    return mat


oak = material("Hewn oak", 0x906542, 3)
dark = material("Smoked timber", 0x543E31, 3)
lime = material("Limewash", 0xDBC9AC, 11)
stone = material("Fieldstone", 0xA89B83, 12)
slab = material("Dressed limestone", 0xA69B86, 14)
slate = material("Slate", 0x6D7075, 6)
clay = material("Fired clay", 0xB16D4F, 13)
shade = material("Interior", 0x241D19, 0)
iron = material("Iron", 0x58504A, 0)


# Local coordinates in game units, with the front wall facing positive Y.
def box(name, mat, center, size, tilt=0):
    x, y, z = center
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -y, z))
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    obj.rotation_euler.x = tilt
    obj.data.materials.append(mat)
    return obj


def brace(start, end):
    a, b = map(Vector, (start, end))
    v = b - a
    beam = box("Brace", oak, (a + b) / 2, (1.5, 1.5, v.length))
    v.y *= -1
    beam.rotation_euler = v.to_track_quat("Z", "Y").to_euler()


box("Footing", stone, (-8, -4, 0), (34, 31, 8))
box("Infill", lime, (-8, -4, 12), (32, 29, 18))
box("Forge recess", shade, (16, -14, 10), (15, 7, 20))
for x in (-24, -8, 8, 24):
    for y in (-19, 11):
        box("Post", dark, (x, y, 10), (2, 2, 22))
for y in (-19, 11):
    box("Wall plate", oak, (0, y, 20), (52, 2.4, 2))
for x in (-24, 24):
    box("Tie", dark, (x, -4, 20), (2, 32, 2))
    box("King post", oak, (x, -4, 27), (2, 2, 15))
    for side in (-1, 1):
        brace((x, -4, 21), (x, -4 + side * 8, 27))
        brace((x, -4 + side * 15, 13), (x, -4 + side * 9, 20))
for x in (-24, 8, 24):
    brace((x, 11, 13), (x + (6 if x < 24 else -6), 11, 20))
box("Threshold", slab, (0, 13, 1), (11, 6, 2))
box("Lower step", slab, (-0.25, 17.5, -0.75), (12, 4, 4))
box("Door recess", shade, (0, 11, 10), (10, 2, 16))
for i in range(5):
    box("Door plank", oak if i % 3 else dark, (i * 1.7 - 3.4, 12, 10), (1.61, .42, 15.6))
for side in (-1, 1):
    box("Jamb", dark, (side * 5, 11.8, 10), (1.2, 2, 16))
box("Lintel", dark, (0, 11.8, 18), (12, 2.2, 1.5))
box("Latch", iron, (3, 12.6, 10), (1.5, .8, .65))
for z in (5, 15):
    box("Strap", iron, (-2, 12.5, z), (5, 0.5, 0.8))
for x, y, w, d in [(-16, 11, 7, 1), (-24.5, -4, 1, 9)]:
    box("Shutter opening", shade, (x, y, 12), (w, d, 7))
    box("Sill", oak, (x, y, 8), (w + 2, d + 2, 1))
    box("Mullion", oak, (x, y, 12), (1.5, 1.5, 7))
box("Bench", oak, (17, 9, 8), (11, 6, 1.8))
box("Anvil foot", iron, (15, 9, 9.5), (4, 3, 1.4))
box("Anvil face", iron, (15, 9, 11), (6, 2.6, 1.6))
for x in (13, 21):
    box("Trestle", dark, (x, 9, 4), (1.5, 5, 8))
pitch = math.atan2(16, 19)
for side in (-1, 1):
    slope = side * pitch
    box("Roof", slate, (0, -4 + side * 9.5, 27), (56, 25, 1.8), slope)
    box("Fascia", oak, (0, -4 + side * 19, 18.5), (56, 1.5, 2))
    box("Eave shadow", dark, (0, -4 + side * 17.3, 18.1), (55, 2, 1.1))
    for x in (-28, 28):
        box("Verge", dark, (x, -4 + side * 9.5, 27), (1, 26, 2.4), slope)
# Project the rafter tails beyond the fascia along the visible eave.
for x in range(-24, 25, 6):
    box("Rafter tail", dark, (x, 14, 17.6), (1.3, 4.5, 1.35), pitch)
box("Ridge", dark, (0, -4, 35), (58, 2.8, 2.5))
box("Lead flashing", iron, (15, -10, 31.5), (7.6, 7.6, 1), -pitch)
box("Corbel", clay, (15, -10, 40.3), (7.2, 7.2, 1.6))
box("Flue", clay, (15, -10, 29), (6, 6, 26))
box("Coping", slab, (15, -10, 42), (8, 8, 2))
box("Soot", shade, (15, -10, 43.1), (5, 5, 0.4))

# A vented loft over the joiner's bay. The cheek boards follow the
# main roof pitch. Only the open slats stand proud of the front panel.
def panel(name, mat, vertices, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, -y, z) for x, y, z in vertices], [], [face[::-1] for face in faces])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(mat)


cross_slate = material("Cross-gable slate", 0x646971, 15)


def loft():
    x = -10
    for side in (-1, 1):
        u = x + 6 * side
        panel("Loft cheek", lime,
              [(u, -1, 33.5), (u, 9, 25), (u, 9, 33.5)], [(0, 1, 2) if side > 0 else (2, 1, 0)])
        panel("Dormer slate", cross_slate,
              [(x, -6, 38), (x + side * 7.4, -6, 32.8),
               (x + side * 7.4, 10, 32.8), (x, 10, 38)], [(0, 1, 2, 3) if side > 0 else (3, 2, 1, 0)])
        box("Loft upright", dark, (u, 9, 29.6), (1.1, 1, 8.6))
        brace((x, 10, 38), (x + side * 7.4, 10, 32.8))
    panel("Vent shadow", shade, [(x-6, 9, 25), (x+6, 9, 25), (x+6, 9, 33.5),
          (x, 9, 38), (x-6, 9, 33.5)], [(0, 4, 3, 2, 1)])
    for i in range(5):
        box("Vent louvre", oak, (x, 9.45, 27+i*1.55), (11, 1.55, .52), .38)
    box("Loft sill", dark, (x, 9.2, 26), (14, 2.4, 1.15))
    box("Vent divider", dark, (x, 10, 31), (.84, .85, 12))
    box("Loft ridge", dark, (x, 2, 38), (1.5, 17, 1.3))


loft()
# Close the previously hollow gable above the tie beam.
for x in (-24, 24):
    panel("Gable plaster", lime, [(x, -19, 20), (x, 11, 20), (x, -4, 35)], [(0, 1, 2) if x > 0 else (2, 1, 0)])
for x in (-22, -10):
    box("Open shutter", oak, (x, 11.7, 12), (3.4, .64, 6.9))
    for z in (10, 14):
        box("Shutter strap", iron, (x, 12.12, z), (3.1, .34, .52))
for i in range(12):
    x = -28 + i*4.7
    # Offset individual slate lips. A narrow exposed edge catches low sun.
    z = 19.7 + .14 * math.sin(i * 7)
    panel("Drip course", slate, [(x, 12, 22.9), (x+4.65, 12, 22.9),
          (x+4.6, 15.6, z), (x, 15.6, z)], [(0, 1, 2, 3)])

# Uneven projecting courses break up the silhouette of the masonry stack.
for i, z in enumerate((33.4, 36.9, 39.3)):
    box("Stack course", clay, (15, -10, z), (6.46, 6.46, .68))
    box("Header", dark if i == 2 else clay, (14+i*.76, -6.7, z-.71), (1.7, .36, .77))
for s in (-1, 1):
    box("Flue rim", slab, (15+3*s, -10, 43.5), (1.5, 7.5, 1.3))
    box("Flue rim", slab, (15, -10+3*s, 43.5), (4.5, 1.5, 1.3))
for i in range(8):
    x = -24 + i*6.4
    box("Ridge saddle", clay, (x, -4, 36.13), (6.2, 3, .91))
for i in range(4):
    box("Quoin", slab, (-24.9, 11.4, 1+i*1.38), (2.8 if i%2 else 3.7, 2.2, 1.21))

# Reflect Blender Y and reverse the winding to preserve outward normals.
bpy.context.view_layer.update()
points, faces = [], []
for obj in bpy.context.scene.objects:
    # Keep the envelope closed for shadows. Omit back faces of small
    # trim in the fixed orthographic view, retaining complete Blender parts.
    trim = obj.name.split(".")[0] not in {
        "Footing", "Infill", "Roof", "Flue", "Forge recess", "Post", "Wall plate"
    }
    normal_matrix = obj.matrix_world.to_3x3().inverted().transposed()
    base = len(points)
    for vertex in obj.data.vertices:
        x, y, z = obj.matrix_world @ vertex.co
        points.append([round(n, 2) for n in (x, -y, z)])
    for tri in obj.data.loop_triangles:
        if trim and len(obj.data.vertices) == 8 and (normal_matrix @ tri.normal).dot(Vector((-.4, -.68, .62))) < 0:
            continue
        faces.append([*(base + i for i in reversed(tri.vertices)), materials[obj.active_material.name]])
print("Workshop triangles", len(faces))
assert faces and len(faces) < 1000
Path("assets/workshop.json").write_text(json.dumps([points, faces], separators=(",", ":")) + "\n")
bpy.ops.wm.save_as_mainfile(filepath=str(out.resolve() / "workshop.blend"))
