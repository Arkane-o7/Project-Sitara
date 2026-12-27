"""Compare the original and revised glTF meshes with the same camera and light."""
from pathlib import Path
import json
import math
import sys
import bpy
from mathutils import Vector, Quaternion

old, new, tape, out = map(Path,sys.argv[sys.argv.index('--')+1:])
out = out.resolve()
out.mkdir(parents=True,exist_ok=True)
flight = json.loads(tape.read_text())['frames']
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 16
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
scene.world = bpy.data.worlds.new('Diffuse sky')
scene.world.color = (.14,.18,.235)


def assembly(path):
    before = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(path.resolve()))
    for obj in set(scene.objects)-before:
        if obj.get('part')!='ES':
            obj.hide_render=True
    body = [obj for obj in set(scene.objects)-before if obj.get('part')=='ES' and not obj.parent]
    assert len(body)==1
    return body[0]


def move(body,x,panels):
    body.location.x=x
    moving=sorted([child for child in body.children if child.get('surface','').startswith('grid')],
                  key=lambda obj:obj.get('surface'))
    assert len(moving)==len(panels)
    for mesh,pose in zip(moving,panels):
        mesh.rotation_mode='QUATERNION'
        mesh.location=Vector(pose['offset'])
        mesh.rotation_quaternion=Quaternion(pose['rotation'])


def light(location,power,size):
    bpy.ops.object.light_add(type='AREA',location=location)
    obj=bpy.context.object
    obj.data.shape='DISK'
    obj.data.size=size
    obj.data.energy=power
    obj.rotation_euler=(Vector((0,0,43))-Vector(location)).to_track_quat('-Z','Y').to_euler()


light((-10,-14,55),4700,9)
light((7,7,50),5400,7)
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
cam.data.type='ORTHO'


def render(name,z,tilt,span,width,height):
    cam.location=(0,-40*math.cos(tilt),z+40*math.sin(tilt))
    cam.rotation_euler=(Vector((0,0,z))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=span
    scene.render.resolution_x, scene.render.resolution_y=width,height
    scene.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)


first=assembly(old)
current=assembly(new)
first.location.x=-3.6
current.location.x=3.6
render('folded',43.65,0,20.2,1000,1400)
first.location.x=-1.75
current.location.x=1.75
render('nozzles',46.93,-.19,6.85,1360,610)
first.location.x=-10.4
move(current,0,flight['fins']['escape']['panels'])
deployed=assembly(new)
move(deployed,10.4,flight['pitch']['escape']['panels'])
render('deployment',38.73,.46,31.6,1950,490)
first.location.x=-30
current.location.x=-20
move(deployed,0,flight['clear']['escape']['panels'])
render('hinges',38.4,.68,9.5,1250,840)
