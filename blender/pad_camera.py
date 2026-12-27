"""Optional pinhole fit JSON from tools/pad_survey.py. G15 m625 by default."""
import sys
import json
from math import sin,cos,radians
from pathlib import Path
import bpy
from mathutils import Vector,Matrix

args=sys.argv[sys.argv.index("--")+1:]
source,output=map(lambda v:Path(v).resolve(),args[:2])
params=json.loads(Path(args[2]).read_text()) if len(args)>2 else dict(
    size=[1100,733],cam=[767.069356,175.669964,-3.875074,.073231299,.372472479,.00683088,-8.179953])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.samples=8
scene.cycles.max_bounces=2
scene.cycles.use_denoising=True
scene.render.resolution_x,scene.render.resolution_y=params["size"]
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.view_settings.view_transform="AgX"
scene.world=bpy.data.worlds.new("Overcast")
scene.world.color=(.75,.78,.86)
bpy.ops.object.light_add(type="SUN",location=(-3,-40,68))
sun=bpy.context.object
sun.data.energy=1.82
sun.data.angle=.45
sun.rotation_euler=(radians(31),0,radians(24))
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
f,d,eye,az,el,roll,xeye=params["cam"]
cam.data.lens=f*36/scene.render.resolution_x
cam.data.clip_end=600
side=Vector((cos(az),-sin(az),0))
front=Vector((sin(az),cos(az),0))
up=Vector((0,0,1))
ray=front*cos(el)+up*sin(el)
vertical=up*cos(el)-front*sin(el)
right=side*cos(roll)-vertical*sin(roll)
top=vertical*cos(roll)+side*sin(roll)
cam.matrix_world=Matrix((right,top,-ray)).transposed().to_4x4()
cam.location=(xeye,-d,eye)
output.parent.mkdir(exist_ok=True,parents=True)
scene.render.filepath=str(output)
bpy.ops.render.render(write_still=True)
