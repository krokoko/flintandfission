"""Build the Feudal Citizen rig, key its actions and bake the evaluated skin."""
import json
from math import cos, sin, pi, sqrt, tau
from pathlib import Path

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Matrix, Vector as V

out = Path("target/art")
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24
palette = {
    "Linen": 0xBCA17A, "Fold": 0x8C704F, "Wool": 0x625546,
    "Leather": 0x764830, "Belt": 0x493124, "Boot": 0x513A2C, "Sole": 0x312923,
    "Brass": 0xDBAE62, "Faction": 0x2877B6, "Skin": 0xCE9469, "Hair": 0x513529,
    "Seam": 0x967152, "Fleece": 0x857054, "Brow": 0x30231E, "Oak": 0x86583B, "Steel": 0x6A7275, "Edge": 0xD8DDDC,
    "Weave": 0xB4854E, "Cargo": 0xAD382D,
    "Bark": 0x65432B, "Sapwood": 0xD8AB72, "Heartwood": 0xB9804A,
}
materials = {}
for label, color in palette.items():
    mat = bpy.data.materials.new(label)
    mat.diffuse_color = [((color >> i & 255) / 255) ** 2.2 for i in (16, 8, 0)] + [1]
    mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = mat.diffuse_color
    materials[label] = mat

# Store three neutral detail layers in one small, mipmapped RGB image.
fabrics = ("rough_linen", "poly_wool_herringbone", "brown_leather")
layers = np.ones((256, 256, 4), dtype=np.float32)
for channel, filename in enumerate(fabrics):
    source = bpy.data.images.load(str(Path("art/materials", filename + ".jpg").resolve()))
    source.colorspace_settings.name = "Non-Color"
    source.scale(256, 256)
    values = np.array(source.pixels[:]).reshape(256, 256, 4)[:, :, :3].mean(axis=2)
    # Preserve broad wear through mip filtering at normal game zoom.
    broad = values.copy()
    for step in (1, 2, 4):
        for axis in (0, 1):
            broad = (np.roll(broad, step, axis) + 2*broad + np.roll(broad, -step, axis)) / 4
    layers[:, :, channel] = np.clip(.5 + (values-values.mean())*.12/values.std()
                                  + (broad-broad.mean())*.13/broad.std(), 0, 1)
    bpy.data.images.remove(source)
atlas = bpy.data.images.new("Workwear", 256, 256, alpha=False)
atlas.colorspace_settings.name = "Non-Color"
atlas.pixels[:] = layers.ravel()
atlas.filepath_raw = str(Path("assets/workwear.png").resolve())
atlas.file_format = "PNG"
atlas.save()
atlas.pack()

sides = [(-1, ".L"), (1, ".R")]
rest = {}


def bone(name, parent, head, tail):
    rest[name] = parent, V(head), V(tail)


bone("Pelvis", None, (0, 0, 15.5), (0, 0, 17))
bone("Spine", "Pelvis", (0, 0, 17), (0, 0, 25.4))
bone("Head", "Spine", (0, 0, 25.4), (0, 0, 30.5))
for s, suffix in sides:
    y = s * 1.65
    bone("Thigh" + suffix, "Pelvis", (0, y, 15.5), (0, y, 8.5))
    bone("Shin" + suffix, "Thigh" + suffix, (0, y, 8.5), (0, y, 1.5))
    bone("Foot" + suffix, "Shin" + suffix, (0, y, 1.5), (3, y, 1.5))
    y = s * 3.65
    bone("Arm" + suffix, "Spine", (0, y, 24.8), (0, y, 19.5))
    bone("Forearm" + suffix, "Arm" + suffix, (0, y, 19.5), (0, y, 14.5))
    bone("Hand" + suffix, "Forearm" + suffix, (0, y, 14.5), (0, y, 13))
bone("Axe", "Hand.R", (0, 0, 0), (0, 0, 12))
bone("Bundle", "Spine", (0, 0, 0), (0, 0, 1))

data = bpy.data.armatures.new("Woodcutter")
rig = bpy.data.objects.new("Citizen", data)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
for name, (parent, head, tail) in rest.items():
    b = data.edit_bones.new(name)
    b.head, b.tail = head, tail
    b.inherit_scale = "NONE"
    if parent:
        b.parent = data.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")
data.display_type = "STICK"
rig.show_in_front = False
objects = {}


def loft(group, material, rings, n=8, center=(0, 0), axis="z"):
    """Elliptical sections (height, depth, width, forward offset), bottom first."""
    points, faces, weights, colors = batch
    base = len(points)
    for j, (z, rx, ry, dx) in enumerate(rings):
        for i in range(n):
            a = tau * i / n
            x, y = center[0] + dx + rx * cos(a), center[1] + ry * sin(a)
            if axis == "x":
                points.append((z, y, -x))
            elif axis == "y":
                points.append((x, z, -y))
            else:
                points.append((x, y, z))
            weights.append(group[j] if isinstance(group, list) else group)
            if j:
                p = base + (j - 1) * n
                a, b = p + i, p + (i + 1) % n
                faces.append((a, b, b + n, a + n))
                colors.append(material[j - 1] if isinstance(material, list) else material)
    last = base + (len(rings) - 1) * n
    faces.extend([tuple(reversed(range(base, base + n))), tuple(range(last, last + n))])
    colors.extend([colors[-1], colors[-1]])


def finish(name):
    points, faces, weights, colors = batch
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    assert not mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.parent = rig
    for mat in materials.values():
        mesh.materials.append(mat)
    for poly, label in zip(mesh.polygons, colors, strict=True):
        poly.use_smooth = name == "Citizen"
        poly.material_index = list(materials).index(label)
    for i, entry in enumerate(weights):
        groups = [entry] if isinstance(entry, str) else entry
        for key in groups:
            group = obj.vertex_groups.get(key) or obj.vertex_groups.new(name=key)
            group.add([i], 1 / len(groups), "REPLACE")
    obj.modifiers.new("Skin", "ARMATURE").object = rig
    objects[name] = obj


batch = [], [], [], []
for s, suffix in sides:
    leg, shin, foot = [key + suffix for key in ("Thigh", "Shin", "Foot")]
    xy = (0, 1.65 * s)
    loft(foot, ["Sole", "Boot", "Boot"], [
        (0, 2.25, 1.04, 1), (0.45, 2.3, 1.08, 1), (1.3, 2.05, 1.02, 0.85),
        (2.2, 1.05, 0.96, 0)], center=xy)
    loft(shin, ["Boot", "Boot", "Leather", "Belt"], [
        (1.15, 1, 0.94, 0), (3, 1.06, 1, 0), (5.5, 1.35, 1.19, -0.16),
        (5.8, 1.44, 1.26, -0.16), (6.3, 1.4, 1.26, -0.16)], 6, xy)
    loft([shin, shin, (leg, shin), leg, leg, leg], "Wool", [
        (5, 1, 1, 0), (7, 1.24, 1.1, -.13), (8.5, 1.14, 1.08, .34),
        (10, 1.34, 1.2, .12), (13.5, 1.78, 1.5, -.13), (16.8, 1.8, 1.55, 0)], 7, xy)
    arm, forearm, hand = [key + suffix for key in ("Arm", "Forearm", "Hand")]
    xy = (0, 3.65 * s)
    loft([forearm, forearm, forearm, (arm, forearm), arm], "Skin", [
        (14.1, .68, .62, 0), (15.6, .76, .68, .07), (18, 1.08, .94, .15),
        (19.5, .94, .87, -.11), (20.6, 1, 1, 0)], 7, xy)
    # Rolled sleeve with a turned edge and a compressed fold above the elbow.
    loft(arm, ["Fold", "Linen", "Seam", "Fold", "Linen", "Linen", "Linen"], [
        (19.15, 1.08, 1.04, 0), (19.36, 1.38, 1.22, 0), (19.95, 1.42, 1.28, 0),
        (20.08, 1.22, 1.1, 0), (20.32, 1.15, 1.12, 0), (21, 1.45, 1.29, -0.13),
        (24.3, 1.38, 1.19, -.07), (25.55, 0.83, 0.69, -.04)], 9, xy)
    # The glove closes around the shaft along local Z. Leave a crease at
    # the knuckles and step the fingertips down toward the little finger.
    loft(hand, ["Belt", "Leather", "Leather", "Belt"], [
        (13.57, .48, .54, -.12), (13.86, .71, .75, -.09),
        (14.77, .77, .81, -.11), (15.17, .68, .68, -.16),
        (15.39, .62, .64, -.13)], 8, xy)
    for finger in range(4):
        z = 13.7 + finger * .39
        x = .42 + .08*sin(finger)
        loft(hand, "Leather", [(z, .17, .44, x), (z+.18, .35, .72, x),
             (z+.36, .24, .51, x)], 6, xy)
    loft(hand, "Leather", [(14.03, .23, .22, .59), (14.58, .4, .31, .38),
          (15.01, .29, .26, .06)], 6, (0, xy[1] - .63 * s))

# Linen gathers above the cinch and fans out to an uneven, dirtier hem.
start = len(batch[0])
loft(["Pelvis"] * 4 + [("Pelvis", "Spine")] + ["Spine"] * 6,
     ["Fold", "Seam", "Linen", "Linen", "Fold", "Linen", "Linen", "Linen", "Linen", "Linen"], [
    (11.9, 2.62, 3.61, 0), (12.36, 2.61, 3.61, 0), (12.56, 2.63, 3.61, 0),
    (15.55, 2.44, 3.24, -.12), (18.35, 1.88, 2.58, 0), (18.85, 1.97, 2.63, 0),
    (19.25, 2.29, 3.04, -.11), (19.8, 2.12, 2.92, -.08), (23.4, 2.42, 3.42, .16),
    (25.15, 1.95, 3.92, 0), (25.96, 1.48, 2.1, -.15)], 24)
for i in range(start, len(batch[0])):
    row, col = divmod(i - start, 24)
    x, y, z = batch[0][i]
    a = col * tau / 24
    fold = (sin(7*a + z*.24) + .55*cos(5*a - z*.4)) * (.086 if row < 4 or row == 6 else .038)
    batch[0][i] = (x*(1+fold), y*(1+fold), z + .27*sin(3*a+.4) + .13*cos(5*a))
loft("Spine", ["Seam", "Belt", "Leather"], [(17.71, 2.24, 3.09, 0),
     (17.85, 2.27, 3.1, 0), (18.71, 2.2, 3.04, 0), (18.86, 2.16, 3, 0)], 14)
# A folded hood pools between the shoulders. The dyed mantle dips at the back.
start = len(batch[0])
loft("Spine", ["Fold", "Faction", "Faction", "Faction", "Faction", "Wool"], [
    (23.32, 2.79, 4.36, 0), (23.55, 2.83, 4.45, 0), (24.85, 2.62, 4.62, -.07),
    (25.74, 2.28, 3.39, -.26), (26.1, 1.85, 2.42, -.25),
    (26.6, 1.9, 2.29, -.25), (26.64, 1.37, 1.52, -.25)], 20)
for i in range(start, len(batch[0])):
    row, col = divmod(i - start, 20)
    x, y, z = batch[0][i]
    a = col*tau/20
    f = .044*sin(7*a + row*.25)
    batch[0][i] = (x*(1+f), y*(1+f), z + .15*sin(3*a) - max(0, 1-row*.32)*cos(a)**2*(1.4-.66*cos(a)))
loft("Spine", ["Wool", "Faction", "Faction", "Faction", "Wool"], [
    (21.12, .22, .38, -2.24), (21.48, .46, .87, -2.42), (23.35, .91, 1.86, -2.5),
    (24.35, .86, 2.04, -2.44), (25.38, .68, 1.96, -2.16), (25.68, .54, 1.52, -1.8)], 11)
loft("Spine", "Brass", [(22.65, .24, .33, 2.81), (23.28, .32, .34, 2.81)], 6)
# Narrow oiled leather sling runs from the pouch across the opposite shoulder.
for side in (-1, 1):
    path = [(17.45, .74, -3.02), (18.55, 1.72, -2.12), (19.5, 2.22, -1.35),
            (20.6, 2.26, -.45), (21.8, 2.58 if side > 0 else 2.97, .44),
            (23.35, 2.73 if side > 0 else 3.28, 1.42), (24.85, 2.25, 2.45),
            (25.75, 1.51, 2.69), (26.03, .14, 2.66)]
    start = len(batch[0])
    loft("Spine", ["Belt", "Leather", "Leather", "Leather", "Leather", "Leather", "Leather", "Belt"],
         [(z, .25, .41, x*side) for z,x,y in path], 6)
    for i in range(start, len(batch[0])):
        x, y, z = batch[0][i]
        batch[0][i] = (x, y + path[(i-start)//6][2], z)
loft("Spine", "Brass", [(21.21, .27, .45, 2.43), (21.56, .26, .42, 2.54)], 6, (0, .12))
loft("Spine", "Brass", [(18, 0.3, 0.8, 2.15), (18.76, 0.3, 0.8, 2.15)], 4)
loft("Pelvis", ["Leather", "Belt"], [(15.1, 1, 0.6, 0), (17, 1.43, 0.92, 0),
     (18.1, 1.2, 0.75, 0)], 6, (0.35, -3.1))
loft("Head", "Skin", [(24.7, 1.12, 1.1, 0), (27.8, 1.05, 1.08, 0)])
loft("Head", ["Hair", "Skin", "Skin", "Skin", "Hair"], [
    (26.2, .88, .75, 1.06), (26.95, 1.52, 1.22, .77), (28, 1.89, 1.55, .46),
    (28.8, 1.89, 1.64, 0.32), (29.7, 1.86, 1.66, 0.27), (30.53, 1.31, 1.19, 0.2)], 10)
loft("Head", "Skin", [(27.7, 0.36, 0.35, 2.34), (28.7, 0.17, 0.18, 2.07)], 5)
for s, _ in sides:
    # Cheek ridge under a recessed eye and the shadow of the brow.
    loft("Head", "Skin", [(27.41, .25, .25, 1.86), (27.91, .34, .49, 1.92),
         (28.1, .23, .43, 1.91)], 7, (0, s*.76))
    loft("Head", "Brow", [(28.1, .12, .26, 2.14), (28.23, .16, .32, 2.13)], 6, (0, s*.65))
    loft("Head", "Brow", [(28.38, 0.18, 0.38, 2.02), (28.6, 0.22, 0.41, 2.02)], 4, (0, s * 0.69))
loft("Head", "Hair", [(26.75, 0.88, 1.46, -0.92), (28.8, 1.54, 1.83, -0.45)], 8)
# Ears, close beard and a soft, slightly slouched felt cap.
for s, _ in sides:
    loft("Head", "Skin", [(27.46, .19, .15, 0), (28.23, .39, .29, 0),
         (28.63, .24, .17, 0)], 6, (.05, s*1.62))
loft("Head", "Hair", [(26.02, .53, .49, 1.49), (26.78, 1.09, 1.14, 1.18),
     (27.39, 1.06, 1.32, 1.17)], 9)
loft("Head", "Brow", [(27.07, .13, .51, 2.18), (27.19, .14, .53, 2.2)], 6)
loft("Head", ["Belt", "Fleece", "Wool", "Fleece", "Fleece", "Fleece"], [
    (28.84, 2.13, 1.83, .17), (29.07, 2.22, 1.97, .19), (29.61, 2.24, 1.95, .17),
    (29.76, 2.05, 1.79, .13), (30.46, 2.09, 1.78, -.08),
    (31.03, 1.6, 1.41, -.42), (31.32, .71, .69, -.65)], 13)
finish("Citizen")

batch = [], [], [], []
loft("Axe", "Oak", [(-3.6, 0.48, 0.46, 0), (11.2, 0.38, 0.38, 0)], 6)
loft("Axe", ["Steel", "Edge"], [(9, 2.05, 0.19, 1), (11.5, 2.36, 0.55, 1.36),
     (12, 2.63, 0.18, 1.55)], 4)
finish("Axe")

# Knotted hardwood head, rawhide binding and a flared butt.
batch = [], [], [], []
loft("Axe", ["Heartwood", "Leather", "Oak", "Belt", "Leather", "Bark", "Oak", "Heartwood"], [
    (-2, .85, .74, 0), (-1.6, .65, .6, 0), (2, .55, .52, 0), (7, .86, .74, .33),
    (7.3, 1, .9, .36), (8.7, 1.17, 1, .42), (11, 1.95, 1.54, .68),
    (13, 1.72, 1.36, .75), (13.7, .96, .93, .57)], 7)
finish("Club")
batch = [], [], [], []
loft("Axe", ["Wool", "Steel", "Fleece"], [(-.55, .7, .75, 0), (.3, 1.38, 1.22, .2),
     (1.4, 1.14, 1, .08), (2, .53, .48, -.12)], 6)
finish("Pebble")

# Both tools use the same grip and local shaft axis as the axe.
batch = [], [], [], []
loft("Axe", "Oak", [(-2.1, 0.46, 0.43, 0), (8.6, 0.38, 0.38, 0)], 6)
loft("Axe", ["Edge", "Steel", "Steel", "Edge"], [
    (-3.1, 0.45, 0.68, 0), (-2.2, 0.72, 0.8, 0), (0, 1.32, 1.18, 0),
    (2.7, 1.18, 1.12, 0), (3.2, 1.26, 1.2, 0)], 6, (-7.6, 0), "x")
finish("Hammer")

batch = [], [], [], []
loft("Axe", "Oak", [(-3.4, 0.47, 0.47, 0), (12, 0.4, 0.4, 0)], 6)
loft("Axe", ["Edge", "Steel", "Steel", "Steel", "Edge"], [
    (-6.2, 0.22, 1.12, -9.25), (-4.8, 0.55, 0.85, -10.05),
    (-1, 1.16, 0.94, -11.1), (1, 1.16, 0.94, -11.1),
    (4.6, 0.51, 0.58, -10.24), (6.6, 0.08, 0.11, -8.8)], 6, axis="x")
finish("Pick")

batch = [], [], [], []
for dx, dz, length in [(-1.41, 0, 9.6), (1.41, 0, 8.6), (0, 2.38, 10.3)]:
    loft("Bundle", ["Sapwood", "Bark", "Sapwood"], [
        (-length, 1.07, 1.07, 0), (-length + 0.05, 1.52, 1.52, 0),
        (length - 0.05, 1.52, 1.52, 0), (length, 1.07, 1.07, 0)], 8, (dx, -dz), "y")
    batch[3][-2:] = ["Heartwood"] * 2
# Two rawhide lashings cross the grain and keep the load together.
for y in (-5.68, 5.68):
    loft("Bundle", ["Belt", "Weave", "Leather"],
         [(y-.52, 2.99, 2.99, 0), (y-.29, 3.07, 3.06, 0),
          (y+.16, 3.09, 3.09, 0), (y+.41, 3.03, 3.02, 0)], 12, (0, -.82), "y")
finish("Bundle")

batch = [], [], [], []
loft("Bundle", ["Leather", "Weave", "Bark", "Weave", "Leather"], [
    (-3.2, 2.55, 3.08, 0), (-2.8, 2.65, 3.18, 0), (-1, 3.02, 3.76, 0),
    (-0.64, 3.07, 3.83, 0), (1.7, 3.36, 4.16, 0), (2.25, 3.53, 4.36, 0)], 10)
for x, y, h in [(0, 0, 4.65), (-1.48, 1.64, 3.65), (1.27, 1.76, 3.84),
                (1.22, -1.8, 3.4), (-1.39, -1.76, 3.85)]:
    loft("Bundle", "Cargo", [(1.92, 1.44, 1.61, 0), (h - 0.6, 1.25, 1.38, 0),
         (h, 0.72, 0.76, 0)], 5, (x, y))
finish("Basket")


def hinge(a, b, length, bend):
    """Equal-length two-link solve with a pole vector for the knee or elbow."""
    direction = b - a
    pole = V(bend) - V(bend).project(direction)
    return a.lerp(b, 0.5) + pole.normalized() * sqrt(max(0, length ** 2 - direction.length_squared / 4))


def key_pose(action, phase, frame):
    loaded, cutting = action == "carry", action == "chop"
    walking = action in ("walk", "carry", "push") or action.endswith("March")
    striking = action in ("chop", "mine", "build", "gather")
    hit = phase if striking else 0
    bob = 0.45 * cos(2 * tau * phase) if walking else 0
    breath = 0.18 * sin(tau * phase) if action == "idle" else 0
    hip = V((-1.2 * hit, 0, 15.35 - bob - hit * 1.9))
    swing = cutting or action in ("mine", "build")
    # Load the rear foot, then lead with the pelvis as the shoulders unwind.
    drive = hit * (2 - hit)
    twist = 0
    if swing:
        hip.x = -1.65 + 1.95*drive
        hip.y = -.85 + 1.54*drive
        twist = .31 - .47*hit
    elif walking:
        hip.y = (.36 if loaded else .5) * sin(tau*phase)
        twist = (.052 if loaded else .14) * cos(tau*phase)
    elif action == "gather":
        twist = -.18 * hit
    spine = hip + V((0, 0, 1.5))
    lean = (0.07 if loaded else 0.15 if walking else 0.04) + 0.62 * hit
    neck = spine + V((8.4 * sin(lean), 0, 8.4 * cos(lean) + breath))
    if action == "gather":
        # Sit into the reach. The free hand braces against the forward knee.
        hip += V((-1.4, 0, -1.2 - 2.7 * hit))
        spine = hip + V((0, 0, 1.5))
        lean = 0.42 + 0.65 * hit
        neck = spine + V((8.4 * sin(lean), 0, 8.4 * cos(lean)))
    pike = action in ("levelPike", "pikeMarch")
    raider = action in ("raid", "raidMarch")
    medic = action in ("dress", "careMarch")
    sword = raider or action in ("cut", "swordMarch")
    riding = action in ("couch", "mountedLoose", "carbine")
    matchlock = action == "matchlock"
    rifle = action == "breech"
    automatic = action in ("supportFire", "carbineBurst")
    ranged = automatic or rifle or matchlock or action in ("spanBow", "stockMarch")
    suit = action in ("powerStrike", "suitMarch")
    soldier = suit or ranged or medic or riding or pike or sword or action in ("brace", "loose", "guardMarch", "bowMarch")
    bow = action in ("loose", "bowMarch", "mountedLoose")
    combat = action in ("club", "throw")
    if combat:
        # Guard, windup, drive, release, follow-through and return to guard.
        i = round(phase * 8)
        weight = (0, -.4, -1, -.25, 1, 1.15, .68, .22, 0)[i]
        twist = (.16, .38, .62, .28, -.45, -.64, -.32, .04, .16)[i]
        hip = V((1.65*weight, -.75*weight, 14.55 - .68*abs(weight)))
        spine = hip + V((0, 0, 1.5))
        lean = .13 + (.22 if action == "throw" else .37)*weight
        neck = spine + V((8.4*sin(lean), 0, 8.4*cos(lean)))
    if action in ("winch", "push"):
        lean = .22 + (.09*cos(tau*phase) if not walking else 0)
        neck = spine + V((8.4*sin(lean), 0, 8.4*cos(lean)))
    if soldier:
        # Plant the bow side forward. The string clears the cheek as
        # the draw elbow swings back. A spear thrust leads from the hip.
        drive = 0 if walking else (0, -.12, .14, .68, 1, .92, .54, .13, 0)[round(phase*8)]
        twist = (.32 + .48*drive if bow else .18 - .52*drive) + .5*twist
        if pike:
            twist = .4 + .16*drive + .04*sin(tau*phase)
        elif sword and not walking:
            twist = (.06, .39, .52, .18, -.49, -.64, -.39, -.12, .06)[round(phase*8)]
        hip.x = (.4 if bow else 1.62)*drive
        hip.z -= .68 + .54*drive
        spine = hip + V((0, 0, 1.5))
        lean = .09 + (.04 if bow else .23)*drive
        neck = spine + V((8.4*sin(lean), 0, 8.4*cos(lean)))
    if suit:
        # Load the rear leg, then turn the right shoulder into the strike.
        step = round(phase*8)
        drive = 0 if walking else (0, -.24, -.45, .23, 1, .83, .38, .09, 0)[step]
        twist = .12 + .19*sin(tau*phase) if walking else .16 - .83*drive
        hip = V((1.98*drive, 0, 13.88 - .78*abs(drive) - .78*bob))
        spine = hip + V((0, 0, 1.5))
        lean = .19 + .26*drive
        neck = spine + V((8.4*sin(lean), 0, 8.4*cos(lean)))
    if ranged:
        # Shoulder, release, recoil, bring the stock down for loading, recover.
        index = 0 if walking else round(phase*(3 if automatic else 12))
        raise_stock = (0, .57, 1, .98, .51, .08, 0, 0, 0, 0, 0, 0, 0)[index]
        kick = (1 if matchlock else .73 if rifle else .18) if index == 3 else 0
        bend = (0, 0, 0, 0, .22, .74, 1, .82, .53, .45, .34, .17, 0)[index]
        if rifle:
            bend *= .34
            raise_stock = (0, .62, 1, 1, .74, .56, .45, .4, .38, .4, .42, .24, 0)[index]
        if automatic:
            # Return to the same aim key between rounds. Bias the heavier
            # support weapon over a wider stance and a deeper knee bend.
            heavy = action == "supportFire"
            raise_stock = (0, .64, 1, 1)[index]
            kick = (.52 if heavy else .39) if index == 3 else 0
            bend = (.75 if heavy else .36)*raise_stock
        twist = .56 + .25*raise_stock - .38*bend
        hip = V((.56*raise_stock, 0, 14.67 - bob - 1.3*bend))
        spine = hip + V((0, 0, 1.5))
        lean = .12 + .11*raise_stock - .19*kick + .24*bend
        neck = spine + V((8.4*sin(lean), 0, 8.4*cos(lean)))
    if medic or raider:
        i = round(phase*8)
        if medic:
            drive = 0 if walking else (0, .12, .39, .74, 1, .92, .64, .21, 0)[i]
            twist = .13 - .28*drive
            hip.x = .95*drive
            hip.z -= 2.65*drive
            lean = .11 + .42*drive
        else:
            twist = .14 if walking else (.14, .51, .68, .23, -.61, -.76, -.45, -.12, .14)[i]
            lean = .18 + .25*drive
        spine = hip + V((0, 0, 1.5))
        neck = spine + V((8.4*sin(lean), 0, 8.4*cos(lean)))
    if riding:
        # Keep the seat fixed. Let the shoulders advance independently
        # of the stirrups as the lance comes down or the string is drawn.
        hip = V((-1, 0, 25.1))
        spine = hip + V((0, 0, 1.5))
        lean = .16 + (.03 if bow else .4)*drive
        if action == "carbine":
            i = round(phase*8)
            aim = (0, .14, .48, .86, 1, .99, .79, .32, 0)[i]
            kick = (0, 0, 0, 0, 0, 1, .36, .08, 0)[i]
            twist = .53 + .31*aim
            lean = .12 + .12*aim - .19*kick
        neck = spine + V((8.4*sin(lean), 0, 8.4*cos(lean)))
    targets = {}

    def set_target(name, start, end, roll=0):
        _, a, b = rest[name]
        delta = end - start
        turn = (b - a).rotation_difference(delta).to_matrix().to_4x4()
        basis = Matrix.Rotation(roll, 4, delta) @ turn @ data.bones[name].matrix_local
        basis.translation = start
        basis.col[1] *= delta.length / (b - a).length
        targets[name] = basis

    set_target("Pelvis", hip, spine, .14-.22*drive if swing else -.48*twist)
    set_target("Spine", spine, neck, twist)
    crown = neck + V(((.95 if swing else .38) + hit * 1.35, -.45*twist, 5))
    set_target("Head", neck, crown)
    grips = {}
    joints = []
    for s, suffix in sides:
        u = (phase + (0.5 if s < 0 else 0)) % 1
        travel = (19 if loaded else 23) * (0.25 - u if u < 0.5 else -0.25 * cos(tau * (u - 0.5)))
        lift = 2.65 * max(0, -sin(tau * u))
        ankle = V((travel if walking else 2.7 * s if striking else s * 0.6,
                   s * (2.5 if striking else 1.75), 1.5 + (lift if walking else 0)))
        if combat or (soldier and not walking):
            ankle = V((-4*s, 2.45*s, 1.5))
        if automatic:
            ankle = V(((-4.7 if heavy else -3.6)*s, (3.2 if heavy else 2.6)*s, 1.5))
        if suit:
            ankle = V((travel if walking else -4.8*s, 3.18*s, 1.5 + (lift if walking else 0)))
        upper = hip + V((0, 1.65 * s, 0))
        knee = hinge(upper, ankle, 7.38, (1, 0.09 * s, 0))
        if riding:
            ankle = V((.55, 6.55*s, 13.5))
            knee = V((3.7, 6.12*s, 19.7))
        if suit:
            joints.extend((upper, knee, ankle))
        set_target("Thigh" + suffix, upper, knee)
        set_target("Shin" + suffix, knee, ankle)
        set_target("Foot" + suffix, ankle, ankle + V((3, 0, -0.38 * lift if walking else 0)))
        grips[s] = neck + V((1.6 - 0.69 * travel if walking else 1.6, s * 4.72, -9.7 + abs(travel) * 0.14))
    angle = 2.2 if walking else 2.55
    origin = grips[1]
    if cutting or action == "mine":
        angle = -0.64 + (2.55 if action == "mine" else 2.7) * hit
        # The upper glove slides down the haft as the head accelerates.
        # Clear the cap on the high side, then bring the haft over the block.
        origin = neck + V((5.7 - 2*drive + 1.08*sin(pi*hit), 2.65*(1-drive), 1.5 - 6*hit))
        shaft = V((sin(angle), 0, cos(angle)))
        for s, _ in sides:
            along = 4.24 - 3.18*drive if s > 0 else -1.15
            grips[s] = origin + shaft*along + V((0, s*.18, 0))
            assert (grips[s] - origin).cross(shaft).length < .2
        assert (grips[1] - grips[-1]).length > 2
        cap = neck + V((.95 + hit * 1.35, -.45*twist, 5))
        assert (grips[1] - cap).length > 3
        assert (cap - origin).cross(shaft).length > 2.5
    if action == "build":
        angle = -0.42 + 2.12 * hit
        origin = neck + V((4.4 + 2.1 * hit, 2.65, 2.3 - 5.5 * hit))
        grips[1] = origin
        grips[-1] = neck + V((6.2, -3.4, -6))
    if action == "gather":
        grips[1] = neck + V((3.05 + 5.25 * hit, 2.2, -5.3 - 0.64 * hit))
        grips[-1] = neck + V((-0.5, -3.3, -8.2))
    if combat:
        # The non-throwing arm counters the shoulder rotation.
        grips[-1] = neck + V((5.4 - 3.9*weight, -4.8, -4.6 - 2*weight))
        if action == "throw":
            arc = [(3,-5), (-2,1), (-7,4), (-1,8), (8,4), (8,-4), (4,-8), (1,-7), (3,-5)]
            angle = .85
        else:
            arc = [(5,-4), (1,1), (-4,5), (3,7), (9,-2), (7,-6), (5,-5), (5,-4), (5,-4)]
            angle = (.32, -.42, -1.15, .18, 1.99, 2.43, 1.69, .77, .32)[i]
        x, z = arc[i]
        origin = neck + V((x, 4.8 + 1.65*sin(tau*phase), z))
        grips[1] = origin
    if action in ("winch", "push"):
        # Match the eccentric on the carriage. Both wrists hold the same bar.
        theta = 0 if walking else tau * phase
        for s, _ in sides:
            grips[s] = V((6 + 2*cos(theta), 3*s, 19 + 2*sin(theta)))
    if soldier:
        sway = .6*sin(tau*phase) if walking else 0
        if suit:
            swing_arm = 2.1*sin(tau*phase) if walking else 0
            grips[-1] = neck + V((4.6-4.6*drive-swing_arm, -5.7, -5.6-1.6*drive))
            grips[1] = neck + V((4.35+7*drive+swing_arm, 5.1-3.2*drive, -5.3+3.9*drive))
        elif pike:
            # Both palms lie on one rigid shaft, with the rear hand
            # driving the point forward as the front hand lowers it.
            pitch = .69 + .04*sway - .69*drive
            grips[1] = V((1.3 + 2.35*drive, 2.5, 16.6 + 1.48*drive - bob))
            direction = V((cos(pitch), -.06, sin(pitch))).normalized()
            grips[-1] = grips[1] + 8.15*direction
            assert abs((grips[-1]-grips[1]).length-8.15) < .001
        elif medic:
            # Unwind the gauze before lowering both hands together.
            spread = 0 if walking else (0, .24, .78, 1, .59, .33, .25, .1, 0)[i]
            grips[-1] = neck + V((5+3*drive, -1.6-1.9*spread, -6-1.5*drive))
            grips[1] = neck + V((4+4*drive, 1.6+2.4*spread, -6+2*spread-3.5*drive))
        elif raider:
            arc = [(3,4,-6),(1,5,-3),(-1,6,1),(4,6,1),(9,2,-3),
                   (6,-2,-5),(3,-1,-7),(2,3,-7),(3,4,-6)]
            grips[1] = neck + V(arc[0 if walking else i]) + V((sway,0,0))
            grips[-1] = neck + V((5-6*drive-sway, -4.6, -5-2*drive))
        elif sword:
            # Raise the hilt outside the face, then cut across the body.
            arc = [(4,4,-5),(1,5,-1),(-1,5,3),(4,5,4),(8.4,3,-3),
                   (6,1,-6),(4,2,-7),(3,4,-6),(4,4,-5)]
            grips[1] = neck + V(arc[0 if walking else round(phase*8)]) + V((sway,0,0))
            grips[-1] = neck + V((5.5-2*drive, -4.8, -4+1.5*drive))
        elif bow:
            draw = 0 if walking else (0, .14, .5, .88, 1, .93, .59, .22, 0)[round(phase*8)]
            grips[-1] = V((7.6 + 3.4*draw, -.4 + 3.05*draw, 19.5 + 6*draw - bob))
            grips[1] = V((4.3 - 3.5*draw, -.4 + 3.05*draw, 19.5 + 6*draw - bob))
        else:
            grips[-1] = neck + V((5.7 + 1.2*drive, -4.3, -5 + 1.6*drive))
            grips[1] = neck + V((3.3 + 4.9*drive + sway, 4.1, -5 + 1.9*drive))
        if action == "couch":
            grips[-1] = V((5.1+.8*drive, -2.9, 29.1-.75*drive))
            grips[1] = neck + V((2.8+3.5*drive, 5.15, -4.2-1.7*drive))
        elif action == "mountedLoose":
            grips[-1] = V((7.5+3.2*draw, .35+2.45*draw, 31.7+4.55*draw))
            grips[1] = V((4.1-4.05*draw, .35+2.45*draw, 31.7+4.55*draw))
        elif action == "carbine":
            # Pass outside the near ear. Pivot the stock at the shoulder.
            pitch = .64*(1-aim) - .11*aim + .25*kick
            direction = V((cos(pitch), 0, sin(pitch)))
            grips[1] = neck + V((2.1, 4.25, -5.1+4.7*aim)) + 1.4*direction
            grips[-1] = grips[1] + 6.5*direction
        elif ranged:
            # The left palm supports the fore-end even when the loading
            # hand leaves the trigger. Bake a separate socket for the lock.
            pitch = .42 - .5*raise_stock + .21*kick + .035*sway
            lock = neck + V((3.45, 2.7, -6+5.65*raise_stock))
            if automatic:
                pitch = -.39 + .33*raise_stock + .24*kick
                lock = neck + V((3.1-.4*kick, 2.4, -3.9+3.38*raise_stock))
            if 5 <= index <= 10:
                if rifle:
                    pitch = (-.12, -.18, -.2, -.16, -.1, .03)[index-5]
                    lock = neck + V((3.5, 1.7, -3.9))
                elif matchlock:
                    pitch = (1.07, 1.42, 1.47, 1.47, 1.47, 1.27)[index-5]
                    lock = V((5.5, 1, (10, 6, 6, 6, 6, 8)[index-5]))
                else:
                    pitch = (-.33, -.64, -.53, -.28, -.18, -.12)[index-5]
                    lock = V((3.25, 1, 18))
            direction = V((cos(pitch), 0, sin(pitch)))
            grips[-1] = lock + 6.5*direction
            grips[1] = lock
            if 5 <= index <= 10:
                if rifle:
                    # Open the breech, reach to the cartridge pouch, seat and close.
                    grips[1] = (lock+V((1,1,1)), lock+V((1,1,-1)),
                                hip+V((1,5,1)), lock+V((0,2,2)),
                                lock+V((1,1,1)), lock+V((1,1,-.4)))[index-5]
                elif matchlock:
                    grips[1] = (hip+V((2,5,2)), hip+V((3,5,4)), lock+17*direction,
                                lock+18*direction, lock+13*direction, lock+8*direction)[index-5]
                else:
                    grips[1] = (lock+V((4,2,1)), lock+7*direction+V((.7,0,1.6)),
                                lock+4*direction+V((.6,0,1.6)), lock+direction+V((.3,0,1.4)),
                                hip+V((2,5,1)), lock+3*direction+V((0,0,2)))[index-5]
        anchors[frame] = [round(64*n) for pt in (grips[-1], grips[1], neck, hip) for n in pt] + [0]*6
        if ranged:
            anchors[frame].extend(round(64*n) for n in lock)
    load = neck + V((5.35, 0, -5.25))
    if loaded:
        for s, _ in sides:
            grips[s] = load + V((0, 3.5 * s, -1.54))
    for s, suffix in sides:
        shoulder = neck + Matrix.Rotation(twist, 3, (neck-spine)) @ V((0, s * 3.65, -.6))
        if suit:
            joints.append(shoulder)
        hand = grips[s]
        spread = .35 + (.63 * (1 - drive) if swing else 0)
        elbow = hinge(shoulder, hand, 5.13, (-1, spread * s, -1))
        if bow and s > 0:
            elbow = hinge(shoulder, hand, 5.13, (-1, 1, -.75 + draw))
        if soldier:
            slot = 12 if s < 0 else 15
            anchors[frame][slot:slot+3] = [round(64*n) for n in elbow]
        set_target("Arm" + suffix, shoulder, elbow)
        set_target("Forearm" + suffix, elbow, hand)
        holding = cutting or action == "mine" or (s > 0 and action in ("idle", "walk", "build", "club", "throw"))
        if pike or action == "carbine" or ranged:
            wrist = -direction
        elif soldier:
            wrist = V((0, 0, -1)) if s < 0 else V((1, 0, 0))
        elif holding:
            wrist = V((-sin(angle), 0, -cos(angle)))
        elif loaded:
            wrist = V((0, -s, 0))
        else:
            wrist = (hand - elbow).normalized()
        set_target("Hand" + suffix, hand, hand + 1.5*wrist)
    if suit:
        anchors[frame].extend(round(64*n) for point in joints for n in point)
    # Append the same sockets after each worker clip's tool meshes.
    # The shaft endpoint keeps interchangeable heads on the baked grip.
    if action in ("idle", "walk", "build", "carry", "gather", "mine", "chop"):
        tip = origin + V((8*sin(angle), 0, 8*cos(angle)))
        anchors[frame] = [round(64*n) for pt in (neck, hip, origin, tip, crown) for n in pt]
    set_target("Axe", origin, origin + V((12 * sin(angle), 0, 12 * cos(angle))))
    set_target("Bundle", load, load + V((0, 0, 1)))

    for name, target in targets.items():
        pose = rig.pose.bones[name]
        parent = {}
        if pose.parent:
            parent = dict(parent_matrix=targets[pose.parent.name], parent_matrix_local=pose.parent.bone.matrix_local)
        pose.matrix_basis = pose.bone.convert_local_to_pose(target, pose.bone.matrix_local, invert=True, **parent)
        for prop in ("location", "rotation_quaternion", "scale"):
            pose.keyframe_insert(data_path=prop, frame=frame)


clips = {"idle": 8, "walk": 16, "chop": 12, "carry": 16, "build": 10, "gather": 10, "mine": 10, "club": 9, "throw": 9, "winch": 8, "push": 12}
equipment = {"idle": ["Axe"], "walk": ["Axe", "Hammer", "Pick", "Club", "Pebble"], "chop": ["Axe"],
             "carry": ["Bundle", "Basket"], "build": ["Hammer"], "mine": ["Pick"], "gather": [],
             "club": ["Club"], "throw": ["Pebble"], "winch": [], "push": []}

anchors = {}
for action in ("brace", "loose", "guardMarch", "bowMarch", "cut", "levelPike", "swordMarch", "pikeMarch", "couch", "mountedLoose", "carbine",
               "dress", "careMarch", "raid", "raidMarch", "spanBow", "stockMarch", "matchlock", "breech",
               "supportFire", "carbineBurst", "powerStrike", "suitMarch"):
    clips[action] = 8 if action.endswith("March") else 13 if action in ("spanBow", "matchlock", "breech") else 9
    if action in ("supportFire", "carbineBurst"):
        clips[action] = 4
    equipment[action] = []

frame = 1
for action, count in clips.items():
    scene.timeline_markers.new(action, frame=frame)
    for i in range(count):
        loop = action in ("walk", "idle", "carry", "push", "winch") or action.endswith("March")
        key_pose(action, i / (count if loop else count - 1), frame)
        frame += 1
scene.frame_end = frame - 1

# Evaluate a fixed topology for each level of detail before posing. Decimating
# after skinning would give different vertex indices on adjacent frames.
fabric_layer = {"Linen": 1, "Fold": 1, "Seam": 1, "Wool": 2, "Faction": 2, "Fleece": 2,
                "Boot": 3, "Leather": 3, "Belt": 3}


# The authoring file travels with the same packed swatch as the game.
# Blender's UV origin is at the bottom of an image, WebGL uploads from the top.
def preview_clothing():
    mesh = objects["Citizen"].data
    uv = mesh.uv_layers.new(name="Workwear")
    for face in mesh.polygons:
        axis = max(range(3), key=lambda i: abs(face.normal[i]))
        for loop in face.loop_indices:
            p = mesh.vertices[mesh.loops[loop].vertex_index].co
            u, v = [(p[i]+12)/9 for i in range(3) if i != axis]
            uv.data[loop].uv = (u, 1-v)
    for name, mat in materials.items():
        layer = fabric_layer.get(name)
        if not layer:
            continue
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        tex = nodes.new("ShaderNodeTexImage")
        tex.image, tex.location = atlas, (-1150, 320)
        split = nodes.new("ShaderNodeSeparateColor")
        split.location = (-825, 320)
        links.new(tex.outputs["Color"], split.inputs[0])
        gain = nodes.new("ShaderNodeMath")
        gain.operation, gain.location = "MULTIPLY_ADD", (-620, 320)
        gain.inputs[1].default_value, gain.inputs[2].default_value = 1.4, .3
        links.new(split.outputs[layer-1], gain.inputs[0])
        mix = nodes.new("ShaderNodeMixRGB")
        mix.blend_type, mix.location = "MULTIPLY", (-405, 320)
        mix.inputs[0].default_value = 1
        mix.inputs[1].default_value = mat.diffuse_color
        links.new(gain.outputs[0], mix.inputs[2])
        bsdf = nodes["Principled BSDF"]
        bsdf.inputs["Roughness"].default_value = .56 if layer == 3 else .87
        links.new(mix.outputs[0], bsdf.inputs["Base Color"])


# Keep detail attached to the garment by projecting each triangle in bind
# space. Signed surface codes carry the layer and two 11-bit coordinates.
def tailoring(mesh):
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [p.vertices[:] for p in mesh.polygons])
    occlusion = []
    rays = []
    for i in range(64):
        z = (i + .5) / 32 - 1
        r = sqrt(1 - z*z)
        rays.append(V((r*cos(i*2.4), r*sin(i*2.4), z)))
    for v in mesh.vertices:
        weight = 0
        for direction in rays:
            dot = v.normal.dot(direction)
            if dot <= 0:
                continue
            distance = tree.ray_cast(v.co + v.normal*.035, direction, 3.2)[3]
            if distance is not None:
                weight += dot * (1 - distance/3.2)
        occlusion.append(round(255 * max(.43, 1 - weight*.043)))
    codes = []
    for tri in mesh.loop_triangles:
        name = mesh.materials[tri.material_index].name
        layer = fabric_layer.get(name)
        if not layer:
            codes.append([0, 0, 0])
            continue
        axis = max(range(3), key=lambda i: abs(tri.normal[i]))
        uv = []
        for index in tri.vertices:
            p = mesh.vertices[index].co
            u, v = [round((p[i]+12)*40) for i in range(3) if i != axis]
            assert 0 <= u < 2048 and 0 <= v < 2048
            uv.append(-(layer*4194304 + u*2048 + v))
        codes.append(uv)
    return occlusion, codes, [tuple(tri.vertices) for tri in mesh.loop_triangles]


def bake(body_ratio):
    payload = {"parts": {}, "clips": {}, "equipment": equipment}
    tints = [dict(Faction=-1, Skin=-2, Cargo=-3, Linen=-4, Fleece=-5).get(label, tint) for label, tint in palette.items()]
    if body_ratio:
        for name, obj in objects.items():
            modifier = obj.modifiers.new("Field view", "DECIMATE")
            modifier.ratio = body_ratio if name == "Citizen" else 0.46
            modifier.use_collapse_triangulate = True
            obj.modifiers.move(1, 0)
    body = objects["Citizen"]
    body.modifiers["Skin"].show_viewport = False
    rest_mesh = body.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    payload["ao"], codes, indices = tailoring(rest_mesh)
    body.modifiers["Skin"].show_viewport = True
    frame = 1
    for action, count in clips.items():
        samples = payload["clips"][action] = []
        for i in range(count):
            scene.frame_set(frame)
            deps = bpy.context.evaluated_depsgraph_get()
            sample = []
            for name in ["Citizen", *equipment[action]]:
                mesh = objects[name].evaluated_get(deps).data
                if name not in payload["parts"]:
                    payload["parts"][name] = [
                        [*tri.vertices, tints[tri.material_index]] for tri in mesh.loop_triangles
                    ]
                    if name == "Citizen":
                        for face, uv, corners in zip(payload["parts"][name], codes, indices, strict=True):
                            face[:3] = corners
                            face.extend(uv)
                # Coordinates in 1/64 map units.
                coords = [round(64 * n) for v in mesh.vertices for n in v.co]
                if name == "Citizen":
                    if body_ratio:
                        # Collapse can bevel a flat sole by a few quantization steps.
                        coords[2::3] = [0 if abs(z) <= 2 else z for z in coords[2::3]]
                    sole = min(coords[2::3])
                    expected = 12*64 if action in ("couch", "mountedLoose", "carbine") else 0
                    assert abs(sole-expected) <= (2 if expected else 0), (action, i, "foot contact", sole)
                if samples:
                    assert len(coords) == len(samples[0][len(sample)])
                sample.append(coords)
            if frame in anchors:
                sample.append(anchors[frame])
            samples.append(sample)
            frame += 1
        assert samples[0] != samples[count // 4], action
    # The innermost blade edge must reach the top of a block 19 units away.
    axe = payload["clips"]["chop"][-1][1]
    edge = min(range(2, len(axe), 3), key=axe.__getitem__)
    assert 16 < axe[edge - 2] / 64 < 22 and 7 < axe[edge] / 64 < 9.5
    if body_ratio:
        for obj in objects.values():
            obj.modifiers.remove(obj.modifiers["Field view"])
    return payload


library = {"close": bake(None), "medium": bake(0.48), "field": bake(0.24)}
preview_clothing()
# Set viewport visibility after sampling all tool alternatives.
for marker in scene.timeline_markers:
    for name, obj in objects.items():
        if name == "Citizen":
            continue
        obj.hide_viewport = obj.hide_render = name not in equipment[marker.name][:1]
        for prop in ("hide_viewport", "hide_render"):
            obj.keyframe_insert(data_path=prop, frame=marker.frame)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out.resolve() / "citizen.blend"))
Path("assets/citizen.json").write_text(json.dumps(library, separators=(",", ":")) + "\n")
