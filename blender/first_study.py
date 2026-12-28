"""Inspect actual First Pad GLBs and the sampled ground using held cameras.

Background Blender arguments after -- are the asset directory, terrain input,
camera JSON, output directory, optional -low and desired shot names.
"""
import json
from math import radians
from pathlib import Path
import struct
import sys
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix,Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
from first_pad import TURN,foundation,fp,installed,yard_path

args=sys.argv[sys.argv.index('--')+1:]
folder,site,record,dest=map(lambda x:Path(x).resolve(),args[:4])
views=json.loads(record.read_text())
tier='-low' if '-low' in args else ''
selected=[s for s in args[4:] if s and not s.startswith('-')]
dest.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=5
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Neutral study')
scene.world.color=(.37,.44,.55)
scene.view_settings.view_transform='AgX'
bpy.ops.import_scene.gltf(filepath=str(folder/('pad'+tier+'.glb')))

# Registered terrain in the authored (uninstalled) pad frame. The diagnostic
# surface omits vegetation and engine effects to expose grading problems.
raw=(site/('shar'+tier+'.bin')).read_bytes()
tag,version,nx,ny=struct.unpack_from('<4sIII',raw,0)
assert tag==b'SDEM' and version==1
data=list(struct.iter_unpack('<5f',raw[16:]))
vertices=[(*yard_path.local(e,n),z) for e,n,z,u,v in data]
faces=[tri for j in range(ny-1) for k in range(nx-1)
       for i in [j*nx+k] for tri in [(i,i+nx,i+1),(i+1,i+nx,i+nx+1)]]
ground=bpy.data.meshes.new('SDEM')
ground.from_pydata(vertices,[],faces)
uv=ground.uv_layers.new(name='Site')
uv.data.foreach_set('uv',[value for face in faces for i in face for value in (data[i][3],1.-data[i][4])])
ground.update()
mat=bpy.data.materials.new('A08')
mat.use_nodes=True
nodes=mat.node_tree.nodes
bsdf=nodes.get('Principled BSDF')
bsdf.inputs['Roughness'].default_value=.95
image=nodes.new('ShaderNodeTexImage')
image.image=bpy.data.images.load(str(site/'shar.jpg'))
gain=nodes.new('ShaderNodeVectorMath')
gain.operation='SCALE'
gain.inputs['Scale'].default_value=.25
mat.node_tree.links.new(image.outputs['Color'],gain.inputs[0])
mat.node_tree.links.new(gain.outputs[0],bsdf.inputs['Base Color'])
ground.materials.append(mat)
scene.collection.objects.link(bpy.data.objects.new('SHAR',ground))
bpy.ops.object.light_add(type='SUN',location=(0,0,500))
sun=bpy.context.object
sun.data.energy=3.4
sun.data.angle=.05
sun.rotation_euler=(Matrix.Rotation(TURN,3,'Z')@Vector((-.82,.32,-.86))).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
cam.data.sensor_fit='HORIZONTAL'
cam.data.sensor_width=36.
cam.data.clip_start=.3
cam.data.clip_end=16000.
crops={'C56-P10':(253,226,1470,509),'C60-6':(0,241,1600,462),'C56-P9':(831,140,610,885)}
# The aerial shots show a later phase than either vehicle at the gate.
# P10 has a continuous chevron. Image 6 has a dark opening at ground level.
# Reset from the exported transfer pose on every change of shot.
doors={}
for pair in range(1,8):
    for side,sign in (('L',-1),('R',1)):
        obj=bpy.data.objects.get(f'FLP.D{pair}{side}')
        if obj:
            doors[obj]=(obj.location.copy(),pair,sign*(7.5 if pair==1 else 3.5))
assert not doors or len(doors)==14
rows={}
for name in selected or views:
    view=views[name]
    x,y,z,a=foundation(fp.HALL)
    pivot=Vector((0.,0.,1.)).rotation_difference(Vector((x,y,6378136.6)).normalized())
    axis=pivot@(Matrix.Rotation(a,3,'Z')@Vector((0.,1.,0.)))
    opened={'C56-P9':6,'C56-P10':0,'C60-6':1}[name]
    for leaf,(origin,pair,travel) in doors.items():
        leaf.location=origin-axis*(travel if pair>opened else 0.)
    W,H=view['size']
    left,top,w,h=crops[name]
    scene.render.resolution_x=w
    scene.render.resolution_y=h
    cam.data.lens=36.*view['focal']/w
    cam.data.shift_x=(left+.5*w-.5*W)/w
    cam.data.shift_y=(.5*H-top-.5*h)/w
    a,b,c=map(Vector,view['axes'])
    rot=Matrix((a,-b,-c)).transposed()
    if name=='C56-P9':
        x,y,z,angle=foundation(fp.HALL)
        basis=Vector((0,0,1)).rotation_difference(Vector((x,y,6378136.6)).normalized()).to_matrix()
        spin=basis@Matrix.Rotation(angle,3,'Z')
        eye=Vector((x,y,z))+spin@Vector(view['eye'])
    else:
        spin=Matrix.Rotation(TURN,3,'Z')
        eye=Vector(installed(*view['eye']))
    cam.matrix_world=Matrix.Translation(eye)@(spin@rot).to_4x4()
    bpy.context.view_layer.update()
    def pixel(v):
        point=world_to_camera_view(scene,cam,v)
        return Vector((w*point.x,h*(1.-point.y)))
    # A door corner check alone misses an incorrect pair parked in front of
    # the opening. Read actual leaf vertices after the campaign adjustment.
    if doors:
        gaps=[]
        pivot=Vector(foundation(fp.HALL)[:3])
        for pair in range(1,8):
            sides=[]
            for side in ('L','R'):
                leaf=bpy.data.objects[f'FLP.D{pair}{side}.leaf']
                sides.append([axis.dot(leaf.matrix_world@pt.co-pivot)
                              for pt in leaf.data.vertices])
            gap=min(sides[1])-max(sides[0])
            gaps.append(round(gap,3))
        expected={'C56-P9':[15.,7.,7.,7.,7.,7.,0.],
                  'C56-P10':[0.]*7,'C60-6':[15.]+[0.]*6}[name]
        print(name,'front gaps in metres',gaps,flush=True)
        assert gaps==expected,(name,gaps,expected)
        if name=='C56-P9':
            for side,corner in (('L',(269,290)),('R',(335,290))):
                leaf=bpy.data.objects[f'FLP.D6{side}.leaf']
                miss=min((pixel(leaf.matrix_world@pt.co)-Vector(corner)).length
                         for pt in leaf.data.vertices)
                print(name,side,'opening corner miss px',round(miss,3))
                assert miss<6.,(side,miss)
    principal=pixel(eye+spin@c*100.)
    assert (principal-Vector((W*.5-left,H*.5-top))).length<.05,(name,principal)
    # Record projected extents of imported objects. Include off-frame features
    # so a missed silhouette never disappears through clipping.
    report={}
    for obj in scene.objects:
        key=obj.get('part','')
        if obj.type!='MESH' or not key.startswith('FLP.'):continue
        corners=[pixel(obj.matrix_world@Vector(pt)) for pt in obj.bound_box]
        report[obj.name]=[[round(fn(v),3) for v in zip(*corners)] for fn in (min,max)]
    rows[name]=dict(eye=list(eye),principal=list(principal),bounds=report)
    print(name,tier,'principal point',principal,flush=True)
    if '--measure' not in args:
        scene.render.filepath=str(dest/(name+tier+'.png'))
        bpy.ops.render.render(write_still=True)
(dest/('survey'+tier+'.json')).write_text(json.dumps(rows,indent=2)+'\n')
