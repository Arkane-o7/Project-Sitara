"""Reimport the actual stage under neutral light. Use the survey camera."""
from math import cos, sin
import json
from pathlib import Path
import sys
import bpy
from mathutils import Matrix, Vector

old,new,fit,out=map(Path,sys.argv[sys.argv.index('--')+1:])
out=out.resolve()
out.mkdir(parents=True,exist_ok=False)
poses=json.loads(fit.read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.device='CPU'
s.cycles.samples=10
s.cycles.max_bounces=3
s.cycles.use_denoising=True
s.render.resolution_percentage=100
s.view_settings.view_transform='AgX'
s.world=bpy.data.worlds.new('Neutral')
s.world.color=(.51,.53,.55)
for eye,power,diameter in [((-3,-5,25),518,3),((3,1.5,23.4),310,2),((1,-4,20),117,2.2)]:
    bpy.ops.object.light_add(type='AREA',location=eye)
    obj=bpy.context.object
    obj.data.shape='DISK'
    obj.data.energy=power
    obj.data.size=diameter
    obj.rotation_euler=(Vector((0,0,22.8))-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add()
cam=s.camera=bpy.context.object
cam.data.clip_start=.012
cam.data.sensor_fit='HORIZONTAL'
cam.data.sensor_width=36


def camera(name):
    data=poses['vehicle.glb'][name]
    c,d,inc,f=data['camera']
    mid,x,r,base,arc,top,roll,span=data['framing']
    width,height=(476,768) if name=='m7' else (634,1023)
    s.render.resolution_x,s.render.resolution_y=width,height
    cam.data.lens=f*36/width
    right,up,forward=Vector((1,0,0)),Vector((0,-sin(inc),cos(inc))),Vector((0,cos(inc),sin(inc)))
    if name=='flight17':
        # Opposite azimuth is approximate. The two engines and camera
        # clocking differ. Check the bell outline independently.
        right.x*=-1
        up.y*=-1
        forward.y*=-1
    cam.matrix_world=Matrix((right*cos(roll)+up*sin(roll),up*cos(roll)-right*sin(roll),
                             -forward)).transposed().to_4x4()
    cam.location=Vector((0,0,21.47))+up*c-forward*d
    cam.data.shift_x=(width*.5-x-(base-mid)*sin(roll))/width
    cam.data.shift_y=(base-height*.5+(mid-base)*cos(roll))/width


def study(eye,look,lens,w,h):
    cam.data.shift_x=cam.data.shift_y=0
    cam.data.lens=lens
    s.render.resolution_x,s.render.resolution_y=w,h
    cam.location=eye
    cam.rotation_euler=(Vector(look)-cam.location).to_track_quat('-Z','Y').to_euler()


def render(name):
    s.render.filepath=str(out/(tag+'-'+name+'.png'))
    bpy.ops.render.render(write_still=True)


for folder,tag,file in [(old,'old','vehicle.glb'),(new,'new','vehicle.glb'),(new,'low','vehicle-low.glb')]:
    before=set(s.objects)
    bpy.ops.import_scene.gltf(filepath=str((folder/file).resolve()))
    objects=set(s.objects)-before
    keep={'engine','bell','feed','turbine','manifold'}
    for o in objects:
        o.hide_render=o.get('part')!='CY' or o.get('surface') not in keep
    assert any(o.type=='MESH' and not o.hide_render for o in objects)
    camera('m7')
    render('front')
    if tag!='low':
        camera('flight17')
        render('reverse')
    for o in objects:
        o.hide_render=o.get('part')!='CY'
    study((3.7,-5.8,18.55),(0,0,22.94),49,860,748)
    render('aft')
    study((0,-8,22.39),(0,0,22.49),58,760,545)
    render('side')
    for o in objects:
        o.hide_render=True
