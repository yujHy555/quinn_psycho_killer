"""Blender 4.x generator. Z-up in Blender, Y-up in the game, unit canopy height."""
import bpy
from pathlib import Path
from math import pi, sin, cos, exp, sqrt
from mathutils import Vector

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'art'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0

def material(label, base, roughness, texture=None, emit=None):
    mat = bpy.data.materials.new(label)
    mat.use_nodes = True
    tree = mat.node_tree
    node = tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value = (*base,1)
    node.inputs['Roughness'].default_value = roughness
    if texture:
        img = tree.nodes.new('ShaderNodeTexImage')
        img.location = (-560,200)
        img.image = bpy.data.images.load(str(OUT / 'surfaces' / (texture+'.webp')))
        img.image.pack()
        tree.links.new(img.outputs['Color'],node.inputs['Base Color'])
    if emit:
        node.inputs['Emission Color'].default_value = (*emit,1)
        node.inputs['Emission Strength'].default_value = .55
    return mat

cap = material('Vermilion veil',(1,.3,.1),.44,'cap')
wood = material('Spiral fibres',(.4,.26,.2),.87,'stem')
light = material('Bioluminescence',(.06,.62,.63),.35,emit=(.06,1,.89))
frill = material('Lamellae',(.2,.54,.58),.7,emit=(.03,.4,.46))

def shell(label,mat,count,rows,fn,reverse=False):
    verts,coords,faces = [],[],[]
    for j in range(rows+1):
        for i in range(count+1):
            xyz,uv=fn(i/count,j/rows)
            verts.append(xyz)
            coords.append(uv)
            if i*j:
                k=len(verts)-1
                face=(k-count-2,k-count-1,k,k-1)
                faces.append(face[::-1] if reverse else face)
    mesh=bpy.data.meshes.new(label)
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(mat)
    uv=mesh.uv_layers.new()
    for face in mesh.polygons:
        face.use_smooth=True
        for k in face.loop_indices:
            uv.data[k].uv=coords[mesh.loops[k].vertex_index]
    obj=bpy.data.objects.new(label,mesh)
    bpy.context.collection.objects.link(obj)

# A continuous contour joins the outer lip and the underside, including its tilt.
def radial(a,r,h):
    ripple=.055*cos(a*3+.5)+.027*sin(7*a)+.014*cos(13*a+.3)
    drift=.033*sin(2*a)+.016*sin(a*5)+.006*cos(11*a)
    return (.012+r*cos(a)*(1+ripple),r*.88*sin(a)*(1+ripple),
            h+r*(.129*cos(a+.42)+drift*1.6))

def crown(u,t):
    a=u*pi*2
    angle=t*1.78
    f=sin(angle)
    h=.803+.206*cos(angle)+.009*sin(3*a+angle)*f
    h+=.008*sin(a*26+4*t)*t**4
    return radial(a,.492*f,h),(.5+.481*f*cos(a),.5+.481*f*sin(a))

def gill(u,t):
    a=2*pi*u
    r=.09+.392*t
    h=.605+.108*(1-exp(-t*5))+.034*t*t
    h+=.015*(cos(40*a+1.5*t)-.25*cos(80*a+3*t))*sin(pi*t)**.53
    # Join the edge of the gills to the cap, including its scalloped rim.
    a0=1.78
    edge=.803+.206*cos(a0)+.009*sin(3*a+a0)*sin(a0)+.008*sin(a*26+4)
    h+=(edge-.74627+.005)*t**5
    return radial(a,r,h),(u,t)

def trunk(u,t):
    a=2*pi*u
    h=-.054+.724*t
    x=.079*sin(6.68*t)*min(1.,(1-t)*3.8)+.012*t
    r=.066+.086*exp(-t*9)+.064*t**7
    r*=1+(.08+.12*(1-t)**3)*sin(7*a+4*t)+.046*cos(a*13-5*t)
    return (x+r*cos(a),.02*sin(3*pi*t)+.97*r*sin(a),h),(u,t)

shell('Stem',wood,48,32,trunk)
shell('Crown',cap,96,23,crown,True)
shell('Gills',frill,160,12,gill)
# Curved ridges grow out of the stem, fork into the gills, and taper under the lip.
def tube(label,mat,pts,radii,sides=6):
    vecs=[Vector(p) for p in pts]
    def row(u,t):
        k=round(t*(len(pts)-1))
        d=(vecs[min(k+1,len(pts)-1)]-vecs[max(k-1,0)]).normalized()
        across=Vector((-sin(a),cos(a),0))
        across=(across-d*d.dot(across)).normalized()
        v=vecs[k]+radii[k]*(across*cos(u*2*pi)+d.cross(across)*sin(u*2*pi))
        return v,(u,t)
    shell(label,mat,sides,len(pts)-1,row)

for i in range(10):
    a=i*2*pi/10
    pts=[trunk(i/10,t)[0] for t in (.34,.47,.57,.66,.73,.79,.835)]
    pts.extend(radial(a,r,h) for r,h in ((.100,.579),(.127,.621),(.171,.652),(.227,.684),(.3,.705),(.389,.72),(.458,.732)))
    tube('Ribs',wood,pts,[.001,.012,.014,.018,.021,.027,.032,.029,.022,.017,.014,.011,.009,.001],8)
    for side in (-1,1):
        pts=[radial(a+side*.019*j,.102+.036*j,.594+.13*(1-exp(-j*.48))+.01*(j/10)**3) for j in range(11)]
        tube('Veins',light,pts,[.002,.004,.006,.006,.005,.005,.004,.003,.003,.002,.001])
    pts=[trunk(i/10,t)[0] for t in (.37,.32,.26,.21,.17,.14)]
    pts.extend(((.047+.135*cos(a),.133*sin(a),.013),(.187*cos(a),.174*sin(a),-.006),(.22*cos(a+.07),.196*sin(a+.07),-.078)))
    tube('Roots',wood,pts,[.001,.013,.022,.023,.03,.039,.041,.023,.002],8)
    if i%3:
        length=.055+.126*(.5+.5*sin(a*11.9))
        end=radial(a,.46,.743)
        pts=[(end[0],end[1],end[2]-length*t/6) for t in range(7)]
        tube('Dew',light,pts,[.014,.008,.004,.003,.006,.008,.001],8)

# Join by surface so the exported model can share geometry across instances.
for name in ('Ribs','Roots','Veins','Dew'):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in list(bpy.context.scene.objects):
        if obj.name.split('.')[0]==name:
            obj.select_set(True)
    bpy.context.view_layer.objects.active=bpy.data.objects[name]
    bpy.ops.object.join()

for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        area.spaces.active.region_3d.view_distance=1.85
        area.spaces.active.region_3d.view_location=(0,0,.47)
        area.spaces.active.shading.color_type='TEXTURE'
(ROOT / 'artwork').mkdir(exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'artwork' / 'Sporefall.blend'),compress=True)
# The game supplies materials, avoiding duplicate embedded artwork.
def export():
    bpy.ops.export_scene.gltf(filepath=str(OUT / 'lantern.glb'),export_format='GLB',
                              export_materials='NONE',export_texcoords=True,
                              export_yup=True,export_normals=True,export_animations=False)
export()
