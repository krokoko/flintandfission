"""Editable Feudal shells. Units match the local building frame."""
import json
import math
from pathlib import Path
import struct
import zlib

import bpy
import numpy as np

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path("target/art")
out.mkdir(parents=True, exist_ok=True)
assets = Path("assets")
palette = {
    "Foundation": 0x0C897A68, "Fieldstone": 0x0CB3A692, "Ashlar": 0x0ECDBFA4,
    "Lime": 0x0BD8C6A9, "Oak": 0x03754E33, "Beam": 0x03543A28,
    "Slate": 0x06616B76, "Hip": 0x0F616B76, "Lead": 0x00434B4A,
    "Brick": 0x0DA16142, "Shadow": 0x00251F1B,
}
materials = {}
for label, tint in palette.items():
    mat = bpy.data.materials.new(label)
    mat.diffuse_color = [((tint >> n & 255) / 255) ** 2.2 for n in (16, 8, 0)] + [1]
    mat.roughness = .51 if label in ("Slate", "Hip") else .83
    mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = mat.diffuse_color
    materials[label] = mat


def mesh(name, mat, points, faces):
    data = bpy.data.meshes.new(name)
    data.from_pydata([(x, -y, z) for x, y, z in points], [], [f[::-1] for f in faces])
    data.update()
    assert not data.validate(), name
    data.materials.append(materials[mat])
    collection.objects.link(bpy.data.objects.new(name, data))


def panel(name, mat, *points):
    mesh(name, mat, points, [list(range(len(points)))])


def box(name, mat, x, y, z, width, depth, height):
    points = [(x+s*width/2, y+t*depth/2, h) for h in (z, z+height)
              for s, t in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    mesh(name, mat, points, [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])


def tower():
    def at(i, r, z):
        a = (i+.5)*math.pi/10
        return -22+r*math.cos(a), 13+r*math.sin(a), z

    def ring(name, mat, r, z, radius, top):
        for i in range(20):
            panel(name, mat, at(i,r,z), at(i+1,r,z), at(i+1,radius,top), at(i,radius,top))

    ring("Battered plinth", "Foundation", 11.6,-4,10.25,6)
    ring("Water table", "Ashlar", 10.45,6,10,7)
    ring("Drum", "Fieldstone", 10,7,10,41)
    ring("Corbel course", "Foundation", 10,41,11.6,44)
    ring("Coping", "Ashlar", 11.6,44,11.6,45)
    ring("Lip", "Ashlar", 11.6,45,10.8,45)
    panel("Recessed walk", "Beam", *[at(i,9,45) for i in range(20)])
    for i in range(20):
        z = 47 if i%2 else 50.5
        ring_points = [at(i,11,z),at(i+1,11,z),at(i+1,8.6,z),at(i,8.6,z)]
        a,b,c,d = ring_points
        panel("Parapet", "Fieldstone", at(i,11,45),at(i+1,11,45),b,a)
        panel("Back", "Foundation", at(i+1,8.6,45),at(i,8.6,45),d,c)
        panel("Cap", "Ashlar", a,b,c,d)
        if i%2:
            continue
        for j in (i,i+1):
            panel("Embrasure","Foundation",at(j,11,47),at(j,8.6,47),at(j,8.6,z),at(j,11,z))
        panel("Loop","Shadow",at(i+.32,10.06,30),at(i+.68,10.06,30),
              at(i+.68,10.06,38),at(i+.32,10.06,38))
        panel("Loop sill","Ashlar",at(i+.16,10.34,29.6),at(i+.84,10.34,29.6),
              at(i+.84,10.34,30.3),at(i+.16,10.34,30.3))


def hall():
    box("Plinth","Foundation",0,0,-4,60,41,9)
    box("String course","Ashlar",0,0,4,58,39,1.2)
    box("Chamber","Shadow",0,-1,5,52,34,24)
    box("East wall","Fieldstone",27,0,5,2,36,23)
    box("North wall","Fieldstone",0,-17,5,56,2,23)
    box("Wall plate","Beam",0,0,27,57,39,2)
    # Leave room for the circular stair and the projecting corner of the tower.
    l,r = (-21,0,43),(21,0,43)
    nw,ne,se = (-31,-21,29),(31,-21,29),(31,21,29)
    join = (-26,10.5,36)
    panel("Rear pitch","Slate",nw,ne,r,l)
    panel("Front pitch","Slate",se,(-22,21,29),l,r)
    panel("West hip","Hip",(-31,13,29),nw,l)
    panel("Valley","Slate",(-22,21,29),join,l)
    panel("Return","Hip",join,(-31,13,29),l)
    panel("East hip","Hip",ne,se,r)
    box("Fascia","Oak",4.5,20,27.7,53,2,1.3)
    box("Fascia","Oak",0,-20,27.7,62,2,1.3)
    box("Fascia","Oak",-30,-4,27.7,2,34,1.3)
    box("Fascia","Oak",30,0,27.7,2,42,1.3)
    for i in range(10):
        box("Ridge tile","Lead",-19+i*4.22,0,42.6,4.12,2.6,1.38)
    for x in range(-10,31,5):
        box("Rafter tail","Beam",x,19.5,26.5,1.18,4.5,1.7)
    for x in (9,26):
        box("Buttress","Foundation",x,18.5,4,3.5,5.6,17)
        for z in (9,20):
            box("Offset","Ashlar",x,18.5,z,4.2,6.15,1.12)
    box("Chimney","Brick",14,-6,32,5,5,15)
    box("Flashing","Lead",14,-6,40.5,6.2,6.2,1.15)
    box("Flue cap","Ashlar",14,-6,47,6,6,1.4)
    box("Soot","Shadow",14,-6,48.4,4,4,.28)
    # A paired loft light above the main staircase. The rear of the
    # cross ridge meets the main pitch at z=41, three units from its crest.
    panel("Gable ashlar","Ashlar",(-7,19,29),(-7,19,35),(0,19,41),(7,19,35),(7,19,29))
    for s in (-1,1):
        panel("Reveal","Fieldstone",(s*7,11,35),(s*7,19,29),(s*7,19,35))
        corners=[(0,3,41),(s*8,11,35),(s*8,20,35),(0,20,41)]
        panel("Cross pitch","Hip",*(corners if s>0 else corners[::-1]))
        x=3*s
        box("Recess","Shadow",x,19.14,30,4.2,.55,5.1)
        panel("Pointed light","Shadow",(x-2.1,19.46,35),(x,19.46,37),(x+2.1,19.46,35))
        box("Mullion","Ashlar",x,19.57,30,.48,.5,6.65)
        box("Transom","Oak",x,19.55,33,4.4,.56,.56)
        box("Sill","Ashlar",x,19.61,29.1,6.1,1.45,.91)
        panel("Coping","Lead",(0,20,41.7),(8*s,20,35.7),(8*s,20,34.6),(0,20,40.6))
    box("Loft ridge","Lead",0,11.5,40.7,1.16,17.7,1.02)
    tower()


def home():
    # A 36 by 31 bay. The client fits the wall and loft independently.
    box("Footing","Fieldstone",0,0,-3,37.6,32.6,7)
    box("Infill","Lime",0,0,4,36,31,12)
    box("Sole plate","Beam",0,0,4,37,32,1)
    box("Tie beam","Beam",0,0,15,37.5,32.5,1.4)
    for s in (-1,1):
        x=18*s
        panel("Gable","Lime",(x,-s*15.5,16),(x,s*15.5,16),(x,0,29))
        panel("Roof","Slate",(20*s,s*17.5,16),(-20*s,s*17.5,16),(-20*s,0,29),(20*s,0,29))
        box("King post","Beam",x,0,4,1.26,1.26,25)
        # Recessed loft shutters and a projecting sill above the tie.
        box("Loft sill","Oak",x,0,17,2.24,9.6,.87)
        for t in (-1,1):
            left,right=t*2-s*1.43,t*2+s*1.43
            panel("Loft shutter","Shadow",(x+.12*s,left,17.85),(x+.12*s,right,17.85),
                  (x+.12*s,right,22.05),(x+.12*s,left,22.05))
            for h in (18.66,20,21.34):
                panel("Vent slat","Oak",(x+.92*s,left,h),(x+.92*s,right,h),
                      (x+.14*s,right,h+.62),(x+.14*s,left,h+.62))
        for y in (-15.5,15.5):
            box("Corner post","Beam",x,y,3,1.65,1.65,13)
        for y in (-7.6,7.6):
            box("Stud","Oak",x,y,5,.94,1.04,16.8)
        for u in (-14,-7,0,7,14):
            box("Eave bracket","Beam",u,s*16,14,1.1,3.6,1.8)
        box("Bargeboard","Oak",0,s*17.3,15.45,40,1.16,1.12)


def pitched(x,y,w,d,h,rise,wall,base=0):
    box("Walls",wall,x,y,base,w,d,h-base)
    for s in (-1,1):
        u=x+s*w/2
        panel("Gable",wall,(u,y-s*d/2,h),(u,y+s*d/2,h),(u,y,h+rise))
        a,b=x+s*(w/2+1.5),x-s*(w/2+1.5)
        v=y+s*(d/2+1.5)
        panel("Slates","Slate",(a,v,h-1),(b,v,h-1),(b,y,h+rise),(a,y,h+rise))
        box("Eaves","Beam",x,v,h-1.8,w+3,1,1)
        for t in (-1,1):
            p=x+t*(w/2+1.4)
            panel("Verge","Oak",(p,v,h-2.3),(p,y,h+rise-1.3),
                  (p,y,h+rise+.1),(p,v,h-.9))
    box("Ridge","Lead",x,y,h+rise-.4,w+4,1.5,1)


def barracks():
    pitched(-9,-8,36,23,22,15,"Lime")
    box("Undercroft","Foundation",-9,-8,-2,37,24,13)
    for h in (10,20):
        box("Plate","Beam",-9,-8,h,38,25,1.7)
    for y in (-19,-13.5,-8,-2.5,3):
        box("Stud","Beam",-27,y,10,1.5,1.4,26-abs(y+8)*1.25)
    for s in (-1,1):
        y=-8+s*10
        panel("Brace","Oak",(-27.8,y,12),(-27.8,-8,19),(-27.8,-8,21),(-27.8,y,14))
        for h in (4,24):
            box("Arrow slit","Shadow",-27.6,-8+s*2.6,h,.5,2,5)
        box("Shutter","Shadow",-9+13*s,3.6,13,5,1,5)
        for i in (-1,0,1):
            box("Slats","Oak",-9+13*s+i*1.7,4.2,13,.7,.5,5)
    for x in (-26,-17,0,8):
        box("Post","Beam",x,4,10,1.4,1.5,11)
    box("Entry","Shadow",-9,4,0,10,1,15)


def lancet(x,y,z,w,h,mat):
    panel("Lancet",mat,(x+w,y,z),(x-w,y,z),(x-w,y,z+h-w*1.6),
          (x,y,z+h),(x+w,y,z+h-w*1.6))


def temple():
    pitched(6,-8,31,22,24,17,"Fieldstone")
    for h in (0,21):
        box("String course","Ashlar",6,-8,h,32,23,1.6)
    for x in (-6,6,18):
        for i in range(3):
            box("Buttress","Fieldstone",x,4,7*i,2.7,5-i,7)
            box("Cap","Ashlar",x,4,7*i+6,3,5.5-i,1)
    for x in (0,12):
        door=x==0
        h=0 if door else 6
        lancet(x,3.2,h,4,19-h,"Ashlar")
        lancet(x,3.5,h,3,17-h,"Shadow")
        if door:
            lancet(0,3.7,0,2.6,13,"Oak")
            for a in (3,8):
                box("Strap","Lead",0,3.9,a,5,.5,.7)
        box("Mullion","Beam" if door else "Ashlar",x,3.9,h,.58,.7,11 if door else 8)
    box("Bell tower","Fieldstone",-16,-4,0,14,15,30)
    for h in (5,26,29,41):
        box("Cornice","Ashlar",-16,-4,h,16,17,1.35)
    for s in (-1,1):
        box("Vent","Shadow",-23,-4+s*2,14,.5,1.6,8)
        for t in (-1,1):
            box("Pier","Fieldstone",-16+5.4*s,-4+6*t,30,3.4,3.4,11)
        for i in range(3):
            box("Spur","Foundation",-16+6*s,4,7*i,2.5,6-i,7)
            box("Coping","Ashlar",-16+6*s,4,7*i+6,3,6.5-i,1)
        panel("Spire","Slate",(-16+9*s,-4+9*s,42),(-16-9*s,-4+9*s,42),(-16,-4,62))
        panel("Spire","Hip",(-16+9*s,-4-9*s,42),(-16+9*s,-4+9*s,42),(-16,-4,62))
    box("Headstock","Beam",-16,-4,39,2,14,2)


def market():
    # Open trading arcade under a jettied counting room.
    pitched(0,-17,40,14,23,12,"Lime",12)
    for h in (11,21):
        box("Wall plate","Beam",0,-17,h,41,15,1.6)
    for x in (-18,-6,6,18):
        for y in (-22,-12):
            box("Plinth","Fieldstone",x,y,0,4,4,3)
            box("Pillar","Oak",x,y,3,2,2,9)
            box("Capital","Beam",x,y,10,4,3,1)
        box("Front stud","Beam",x,-10,12,1.3,1,10)
    for x in (-12,0,12):
        box("Light","Shadow",x,-9.9,14,7,1,5)
        box("Sill","Oak",x,-9.3,13,8,2,1)
        for d in (-1,1):
            box("Mullion","Oak",x+d,-9.3,14,.6,.7,5)
    for s in (-1,1):
        for y in (-23,-17,-11):
            box("End frame","Beam",20*s,y,12,1.3,1.3,22 if y==-17 else 11)
        for t in (-1,1):
            panel("Arch brace","Oak",(18*s,-17+t*5,7),(18*s,-17+t*5,9),
                  (14*s,-17+t*5,12),(12*s,-17+t*5,12))
            box("Vent","Shadow",20*s,-17+2*t,24,1,2,4)
    pitched(0,-17,10,7,36,5,"Oak",30)
    for i in (-3,0,3):
        box("Roof vent","Shadow",i,-13.5,32,2,.6,3)


def depot():
    # A high loading door and a projecting sack hoist over the cart lane.
    pitched(-11,-7,29,22,22,14,"Oak")
    box("Ground floor","Fieldstone",-11,-7,-2,30,23,13)
    for h in (10,20):
        box("Floor beam","Beam",-11,-7,h,31,24,1.7)
    for y in (-17,-7,3):
        box("Gable frame","Beam",-25.5,y,10,1.6,1.6,25 if y==-7 else 12)
    for s in (-1,1):
        box("Vent","Shadow",-25.7,-7+s*3,23,1,3,5)
        for i in range(4):
            box("Louvre","Oak",-26.3,-7+s*3,23+i*1.25,1,3.5,.6)
        panel("Brace","Beam",(-26.4,-7,11),(-26.4,-7,13),
              (-26.4,-7+s*10,21),(-26.4,-7+s*10,19))
        for x in (-11+s*13,-11+s*5):
            box("Jamb","Beam",x,4.6,0,1.6,1.6,21)
        box("Shutter","Beam",-11+s*9,4.4,12,5,1,7)
    box("Loading bay","Shadow",-11,4.6,0,9,1,20)
    box("Stage","Oak",-11,6.5,10,12,5,1)
    box("Lintel","Beam",-11,6,19,13,3,1.5)
    box("Davit","Oak",-11,10,20,1.7,15,2)
    box("Sheave","Lead",-11,16,18.5,2,2.5,2)


models = {}
for key, build in (("hall",hall),("home",home),("barracks",barracks),("temple",temple),("market",market),("depot",depot)):
    collection=bpy.data.collections.new(key.title())
    bpy.context.scene.collection.children.link(collection)
    build()
    vertices, faces = [], []
    for obj in collection.objects:
        data = obj.data
        base = len(vertices)
        for v in data.vertices:
            x,y,z=v.co
            vertices.append([round(c,3) for c in (x,-y,z)])
        for tri in data.loop_triangles:
            # The soffits of small fixed trims never face the camera.
            if key=="home" and len(data.vertices)==8 and tri.normal.z<-.99:
                continue
            faces.append([*(base+i for i in reversed(tri.vertices)),palette[obj.active_material.name]])
        obj.location.x=80*len(models)
    models[key]=[vertices,faces]
    print(key,len(faces))
(assets/"settlement.json").write_text(json.dumps(models,separators=(",",":"))+"\n")
bpy.ops.wm.save_as_mainfile(filepath=str(out.resolve()/"settlement.blend"))

# Seamless tangent-space surface detail. RG stores signed slopes, B stores
# perceptual roughness. Quantize before compression to keep the page small.
size=1024
grid=np.arange(size)/size
rng=np.random.default_rng(471)
def grain(rows, cols):
    a=rng.random((rows,cols))
    def axis(v):
        f=v%1
        return v.astype(int),f*f*(3-2*f)
    i,u=axis(grid*cols)
    j,v=axis(grid*rows)
    strip=a[:,i]*(1-u)+a[:,(i+1)%cols]*u
    return strip[j]*(1-v[:,None])+strip[(j+1)%rows]*v[:,None]


chips=grain(90,64)
pores=grain(280,320)
splits=grain(190,18)
height=chips*.47+pores*.22+splits*.31
def slope(axis):
    return (np.roll(height,1,axis)-np.roll(height,-1,axis))*1.75+.5


rough=.55+.25*pores+.14*chips-.12*splits
rgb=np.stack((slope(1),slope(0),rough),axis=-1)
pixels=(np.rint(np.clip(rgb,0,1)*31)*8).astype("uint8")
def chunk(name,data):
    return struct.pack(">I",len(data))+name+data+struct.pack(">I",zlib.crc32(name+data))


raw=b"".join(b"\0"+row.tobytes() for row in pixels)
(assets/"masonry.png").write_bytes(b"\x89PNG\r\n\x1a\n"+
    chunk(b"IHDR",struct.pack(">2I5B",size,size,8,2,0,0,0))+
    chunk(b"IDAT",zlib.compress(raw,9))+chunk(b"IEND",b""))
