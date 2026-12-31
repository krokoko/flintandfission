"""Bake the articulated ruin defenders. Run Blender -b --factory-startup -P art/wardens.py."""
import bpy
import bmesh
from math import cos, sin, tau
from mathutils import Vector
from pathlib import Path
import json

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
models = {}
palette = {}
iron, steel, dark, bone, brass, copper = 0x41434a, 0xa7b3b7, 0x201e28, 0xe7d2a8, 0xe7ad50, 0x99562a
ember, tide, moss = 0xff501b, 0x64fff2, 0x68763d

def model(name):
    global parts, collection
    collection = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    parts = models[name] = {}
    joint('body', (0,0,0))

def joint(name, pivot):
    global points, faces, pigments
    points, faces, pigments = [], [], []
    parts[name] = (pivot,points,faces,pigments)

def solid(vertices, polygons, color):
    start = len(points)
    points.extend(vertices)
    for f in polygons:
        faces.append(tuple(start+i for i in f))
        pigments.append(color)

def orb(p, radii, color, detail=1):
    bm=bmesh.new()
    bmesh.ops.create_icosphere(bm,subdivisions=detail,radius=1)
    bm.verts.index_update()
    solid([tuple(p[i]+v.co[i]*radii[i] for i in range(3)) for v in bm.verts],
          [tuple(v.index for v in f.verts) for f in bm.faces],color)
    bm.free()

def shaft(a,b,r,t,color,n=7):
    axis=(Vector(b)-Vector(a)).normalized()
    u=axis.orthogonal().normalized()
    v=axis.cross(u)
    solid([tuple(Vector(p)+radius*(u*cos(tau*i/n)+v*sin(tau*i/n)))
           for p,radius in [(a,r),(b,t)] for i in range(n)],
          [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,n*2))],color)

def slab(x,y,z,w,d,h,color,lip=.18):
    # Clipped corners and a second, narrower crown for a worn stone highlight.
    a,b=w/2,d/2
    r=min(a,b)*lip
    ring=[(-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),(a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r)]
    vertices=[(x+u*s,y+v*s,z+k*h) for s,k in [(.91,-.5),(1,-.36),(.97,.35),(.82,.5)] for u,v in ring]
    solid(vertices,[(i+j,(i+1)%8+j,(i+1)%8+j+8,i+j+8) for j in [0,8,16] for i in range(8)]
          +[tuple(reversed(range(8))),tuple(range(24,32))],color)

def chain(coords,radii,color,n=6):
    for a,b,r,t in zip(coords,coords[1:],radii,radii[1:]):
        shaft(a,b,r,t,color,n)

def leg(s, x, h, r, color):
    joint('step'+str(s),(s*x,0,h))
    chain([(s*x,0,h),(s*x,1,h*.52),(s*x,0,2)], [r,r*.84,r*.68],color)
    slab(s*x,1.25,1.6,r*2.2,r*3.4,3.2,dark)

model('Revenant')
# A split kettle helm, exposed ribs and jaw, torn oxblood cloak.
red=0x872d29
shaft((0,0,12),(0,0,24),3.5,5,iron)
for s in [-1,1]:
    shaft((s*4,-2,24),(s*5,-4,6+s),2.6,.22,red,4)
    for i in range(4):
        shaft((s*.55,4,17+i*1.65),(s*4.3,2.2,18+i*1.65),.52,.66,bone)
    slab(s*5,0,23,5,7,4,0x66666b)
    shaft((s*5,0,24),(s*7,0,28),1,.1,steel)
shaft((0,0,13),(0,0,15),4.8,4.8,copper)
slab(0,4.5,14,3,1,2,brass)
orb((0,0,28),(4.2,3.7,4.7),bone,2)
slab(0,2.5,25.7,4.7,3.5,2.5,bone)
for i in [-1,0,1]:
    shaft((i,4.2,25),(i,4.2,26),.16,.15,dark,4)
for s in [-1,1]:
    orb((s*1.55,3.1,28.6),(1.45,.85,1.45),dark)
    orb((s*1.55,3.9,28.5),(.68,.46,.5),ember)
shaft((0,0,30),(0,0,34),4.9,2,iron,10)
shaft((0,0,29.7),(0,0,30.6),5,5,brass,12)
shaft((0,0,34),(0,-3,37),1.8,.1,red)
for s in [-1,1]:
    leg(s,3,13,1.55,bone)
    slab(s*3,1,6,3.1,3,5,iron)
    joint('arm'+str(s),(s*5,0,23))
    chain([(s*5,0,23),(s*8,0,17),(s*8,5,16)],[1.6,1.1,1.5],bone)
    if s==1:
        for y,r,c in [(5,7,brass),(5.6,6.35,0x5d2725),(6.2,2.6,iron),(7,1.6,brass)]:
            shaft((9,y,16),(9,y+.85,16),r,r*.94,c,10)
        for i in range(8):
            orb((9+5*cos(i*tau/8),6.5,16+5*sin(i*tau/8)),(.55,.5,.55),brass)
    else:
        shaft((-8,5,13),(-8,5,20),.7,.7,copper)
        shaft((-12,5,19),(-4,5,19),.75,.75,brass)
        for d in [-1,1]:
            shaft((-8+d,5,19),(-12,8,37),1.25,.04,steel if d==1 else 0x74818d,4)

model('Magus')
# Layered pleats, a deep cowl, a suspended crystal and an open brass cage.
indigo,violet=0x322551,0x71539d
shaft((0,0,2),(0,0,24),8,4,indigo,12)
for i in range(12):
    a=i*tau/12
    shaft((7*cos(a),7*sin(a),2),(3.3*cos(a),3.3*sin(a),22),1.8,.68,violet if i%3==0 else 0x44386e,5)
shaft((0,0,2),(0,0,3),8.7,8.6,brass,12)
shaft((0,0,15),(0,0,17),6.2,5.8,copper)
slab(0,5.2,11,3,1,16,0x286471)
for z in [7,11,15,22]:
    orb((0,6.1,z),(1,.6,1.5),brass)
shaft((0,0,21),(0,0,26),8.6,4.3,violet,10)
shaft((0,0,20),(0,0,21),8.7,8.7,brass,10)
orb((0,0,29),(5.9,5,6.6),indigo,2)
orb((0,3,29),(4,3.2,4.8),dark,2)
chain([(0,0,31),(0,-1,36),(0,-6,39),(0,-10,36)],[5.5,3.8,2,.1],violet)
for s in [-1,1]:
    shaft((s*4.5,4,27),(0,5,34.5),.72,.38,brass)
    orb((s*1.4,6.1,29.7),(1,.4,.52),tide)
for s in [-1,1]:
    joint('arm'+str(s),(s*5,0,23))
    shaft((s*5,0,23),(s*10,4,16),2.2,4.3,indigo)
    shaft((s*10,4,16),(s*10,4.5,15),4.5,4.5,brass)
    shaft((s*10,4,16),(s*11,8,20),1.7,1.2,0x897065)
    if s==-1:
        shaft((-11,8,2),(-11,8,34),.86,.65,copper)
        for d in [-1,1]:
            chain([(-11,8,31),(-11+d*4,8,36),(-11+d*2,8,41)],[1.3,.85,.1],brass)
        chain([(-11,8,33),(-11,8,37),(-11,8,41)],[.12,2.45,.12],tide)
    else:
        orb((11,8,24),(2.15,2.15,2.15),tide)

model('Colossus')
rock,granite,basalt=0x9a9681,0x777667,0x475252
slab(0,0,23,19,12,10,basalt,.35)
slab(0,0,32,25,15,13,granite,.36)
slab(0,0,37,28,16,7,rock,.32)
slab(0,1,44,13,12,11,basalt,.35)
slab(0,1,49,16,14,4,rock,.38)
slab(0,7.1,44,9,1,1.35,tide)
slab(0,7.5,42,2,1,5,brass)
for i in range(3):
    for s in [-1,1]:
        shaft((0,8,29+i*3),(s*(6+i),8,32+i*3),.74,.66,brass if i!=1 else tide,4)
for s in [-1,1]:
    leg(s,6,20,4.6,granite)
    slab(s*6,1,8,10,12,11,rock,.44)
    slab(s*6,1,15,9,10,2,brass)
    joint('arm'+str(s),(s*15,0,34))
    slab(s*15,0,34,12,15,12,granite,.42)
    slab(s*15,0,40,14,16,5,rock,.39)
    for j in range(5):
        orb((s*(11+j*2),j%3,42),(2,3,1+j%2),moss)
    shaft((s*16,0,32),(s*20,1,19),4.2,4.8,basalt)
    slab(s*20,1,22,12,13,11,rock,.37)
    slab(s*20,1,17,12,12,2,brass)
    slab(s*20,2,12,12,13,9,basalt,.42)
    for j in range(3):
        slab(s*20+j*3,8,12,2.9,3.8,6,granite)

model('Wolf')
fur,ruff,cream=0x67645c,0x39393a,0xd2bea0
orb((0,-3,12),(4.5,10,5.3),fur,2)
orb((0,4,14),(5.2,7,7),ruff,2)
shaft((0,3,13),(0,9,19),5.3,4.3,fur)
for s in [-1,1]:
    for i in range(4):
        shaft((s*3,7-i*2,17),(s*5,3-i*2,12-i*.3),2,.1,cream if i==0 else fur)
joint('head',(0,7,17))
orb((0,9,19),(4.8,5.8,4.2),fur,2)
shaft((0,11,18),(0,18,17),3.6,1.8,cream)
orb((0,18,17.3),(1.9,1.65,1.35),dark)
for s in [-1,1]:
    shaft((s*3,8,21),(s*4,7,26),2.1,.1,ruff,4)
    shaft((s*3,9,21),(s*4,8,25),1.45,.1,copper,4)
    orb((s*2.6,13,20),(1.2,.73,1),dark)
    orb((s*2.6,13.6,20),(.76,.5,.5),0xffaf31)
    shaft((s*1.85,15,16),(s*1.85,15,14.2),.5,.06,bone)
joint('tail',(0,-10,14))
chain([(0,-10,14),(1,-16,11),(3,-20,6),(5,-24,7)],[2.3,3,2.4,.08],ruff)
for s in [-1,1]:
    for end in [-1,1]:
        x,y=s*3,end*7
        joint(('fore' if end>0 else 'hind')+str(s),(x,y,12))
        chain([(x,y,13),(x,y+1,8),(x,y-1,5),(x,y,1.4)],[2.7,1.6,1,.8],fur)
        orb((x,y+1,1.3),(1.65,2.4,1.3),cream)

model('Scorpion')
# Articulated bronze carapace with eight legs, opposed pincers and raised barb.
for i in range(6):
    orb((0,5-i*2.6,7),(8-i*.6,4,4),copper if i%2 else 0xb87732)
    shaft((-5+i*.5,6-i*2.6,10),(5-i*.5,6-i*2.6,10),.45,.45,brass)
for s in [-1,1]:
    orb((s*2.3,8.3,8),(1,1,.8),ember)
    for j in range(4):
        y=4-j*3.6
        joint('leg'+str(j)+str(s),(s*5,y,7))
        chain([(s*5,y,7),(s*11,y*1.45,10),(s*15,y*1.8,.2)],[1.35,1.2,.1],copper,5)
    joint('arm'+str(s),(s*5,5,7))
    chain([(s*5,5,7),(s*12,8,6),(s*12,14,7)],[2,1.65,3],iron)
    orb((s*12,14,7),(4.7,5,3.7),copper,2)
    for d in [-1,1]:
        chain([(s*12+d*2,15,7),(s*12+d*4,19,8),(s*12+d,23,8)],[2.4,1.8,.08],brass if d==s else iron)
joint('tail',(0,-8,8))
path=[(0,-8,8),(0,-13,11),(0,-16,16),(0,-15,22),(0,-11,26),(0,-5,28),(0,1,27)]
for a,b in zip(path,path[1:]):
    shaft(a,b,2.4,2,iron)
    orb(b,(3.1,3.3,3.1),copper)
chain([path[-1],(0,5,26),(0,8,19)],[2.9,2.3,.1],brass)

# Author each moving part as an editable mesh with its origin on the hinge.
# The offline client needs only indexed triangles and material colours.
output={}
for index,(name,groups) in enumerate(models.items()):
    output[name]=[]
    for part,(pivot,coords,polys,colors) in groups.items():
        mesh=bpy.data.meshes.new(name+' '+part)
        mesh.from_pydata([Vector(p)-Vector(pivot) for p in coords],[],polys)
        obj=bpy.data.objects.new(mesh.name,mesh)
        bpy.data.collections[name].objects.link(obj)
        obj.location=Vector(pivot)+Vector((index*68,0,0))
        for c in dict.fromkeys(colors):
            if c not in palette:
                mat=bpy.data.materials.new('%06x'%c)
                mat.diffuse_color=[(((c>>s)&255)/255)**2.2 for s in (16,8,0)]+[1]
                palette[c]=mat
            mesh.materials.append(palette[c])
        keys=list(dict.fromkeys(colors))
        for face,c in zip(mesh.polygons,colors):
            face.material_index=keys.index(c)
        mesh.calc_loop_triangles()
        output[name].append([part,pivot,[round(x*20) for v in mesh.vertices for x in v.co],keys,
                             [i for t in mesh.loop_triangles for i in (*t.vertices,t.material_index)]])
(root/'target').mkdir(exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'target/wardens.blend'))
(root/'ui/warden-models.js').write_text('// Generated by art/wardens.py in Blender.\nconst wardenModels = '+json.dumps(output,separators=(',',':'))+';\n')
