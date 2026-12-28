"""Render the exported geometry using the two cameras from tools/bay_survey.py.

Arguments are GLB folder, camera folder, output folder, optional -low and --carrier.
The studio floor, sky fill and study lighting are diagnostic only.
"""
from pathlib import Path
from math import cos,sin
import sys
import json
import bpy
from mathutils import Matrix, Vector

args=sys.argv[sys.argv.index('--')+1:]
folder,cameras,dest=map(lambda x:Path(x).resolve(),args[:3])
tier='-low' if '-low' in args else ''
bogie='--carrier' in args
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from yard_path import ALIGNMENT, OFFSET, BASE

dest.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=4
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Study sky')
scene.world.color=(.38,.48,.65)
scene.view_settings.view_transform='AgX'

bpy.ops.import_scene.gltf(filepath=str(folder/('pad'+tier+'.glb')))
movable=('TRUCK','AXLE','JACK','CARRIER','MOUNT','T0')
actors={}
for item in tuple(scene.objects):
    name=item.get('part','')
    if bogie and name.startswith(movable):
        if not item.parent:
            actors[name]=(item,item.location.copy())
    elif name.startswith('HOIST.'):
        item.hide_render=name.startswith('HOIST.SLING.')
    elif name not in ('VAB','SVAB','RAIL') and not name.startswith(('HSD','AP2.')):
        item.hide_render=True


def position(front):
    for key,(item,start) in actors.items():
        lift=.12 if key.startswith(('MOUNT','T0','JACK')) else 0
        item.location=start+Vector((front-9.75,0,lift))


bpy.ops.object.light_add(type='SUN',location=(0,0,300))
sun=bpy.context.object
sun.data.energy=3.85
sun.data.angle=.045
sun.rotation_euler=Vector((-.42,1,-.74)).to_track_quat('-Z','Y').to_euler()
bpy.ops.mesh.primitive_plane_add(size=4400,location=(-900,-270,BASE-1.63))
ground=bpy.context.object
mat=bpy.data.materials.new('Test surface')
mat.diffuse_color=(.112,.123,.065,1)
ground.data.materials.append(mat)
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
cam.data.clip_end=3400
cam.data.clip_start=.17
cam.data.sensor_fit='HORIZONTAL'


def render(name,w,h):
    scene.render.resolution_x=w
    scene.render.resolution_y=h
    scene.render.filepath=str(dest/(name+tier+'.png'))
    bpy.ops.render.render(write_still=True)


source=json.loads((cameras/('cameras'+tier+'.json')).read_text())
for key,record in source.items():
    x,y,z,yaw,tilt,roll,lens,_=record['camera']
    fw=Vector((-cos(yaw)*cos(tilt),sin(yaw)*cos(tilt),sin(tilt)))
    right=Vector((sin(yaw),cos(yaw),0))
    up=right.cross(fw)
    rot=Matrix((right*cos(roll)+up*sin(roll),up*cos(roll)-right*sin(roll),-fw)).transposed()
    cam.matrix_world=Matrix.Translation((x,y,z))@rot.to_4x4()
    width,height=record['size']
    if bogie:
        position(record['camera'][7])
    crop=(0,0,width,height) if key=='r12' else (160,1530,4200,1400)
    if bogie:
        crop=(4530,3780,1610,1020) if key=='r01' else (278,235,232,172)
    l,t,w,h=crop
    cam.data.shift_x=(l+w/2-width/2)/w
    cam.data.shift_y=(height/2-t-h/2)/w
    cam.data.lens=lens*cam.data.sensor_width/w
    if bogie:
        render('carry-'+key,966,612) if key=='r01' else render('carry-'+key,696,516)
    else:
        render(key,1260,420) if key=='r01' else render(key,820,462)


def study(name,eye,target,lens=35):
    cam.data.lens=lens
    cam.data.shift_x=cam.data.shift_y=0.
    cam.location=eye
    cam.rotation_euler=(Vector(target)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    render(name,960,720)


if bogie:
    position(-78+9.75)
    if (cameras/'p10.json').exists():
        ref=json.loads((cameras/'p10.json').read_text())
        x,y,z,yaw,tilt,roll,lens=ref['camera']
        fw=Vector((-cos(yaw)*cos(tilt),sin(yaw)*cos(tilt),sin(tilt)))
        right=Vector((sin(yaw),cos(yaw),0))
        up=right.cross(fw)
        rot=Matrix((right*cos(roll)+up*sin(roll),up*cos(roll)-right*sin(roll),-fw)).transposed()
        ground_z=actors['CARRIER'][1].z
        cam.matrix_world=Matrix.Translation((x-78,y,z+ground_z))@rot.to_4x4()
        left,top=ref['crop']
        width,height=ref['frame']
        cam.data.shift_x=(left+568-width/2)/1136
        cam.data.shift_y=(height/2-top-259)/1136
        cam.data.lens=lens*cam.data.sensor_width/1136
        render('side-p10',1136,518)
    study('cross',(-60,-25,-4.55),(-78,0,-3.9),37)
    study('equalizer',(-69,-14,-7.28),(-71,-7,-7.2),34)
    study('seat',(-65,-4,-7.3),(-75,-6.5,-6.65),35)
    for key,(item,_) in actors.items():
        if key.startswith(('MOUNT','T0')):
            item.hide_render=True
            for child in item.children_recursive:child.hide_render=True
    study('chassis',(-55,-27,8),(-78,0,-7),44)
    sys.exit(0)


x,y,z,a=ALIGNMENT.origin()
def loc(u,v,h):
    return x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),z+h
study('entry',loc(-152,-48,26),loc(-26,OFFSET,42),31)
study('rigging',loc(-31.,-12,15),loc(3,1,35),19)
study('tail',(-20,-26,58),(-572,-36,3),44)
for item in scene.objects:
    part=item.get('part','')
    if item.parent or not part.startswith('HSD'):continue
    offset=(14.75,12.35,11.25)[int(part[-2])-1]*(1 if part.endswith('L') else -1)
    item.location+=Vector((-sin(a)*offset,cos(a)*offset,0))
study('out',loc(-88,-3,15),loc(-15,1,28),25)
