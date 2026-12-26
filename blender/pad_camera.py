"""Fixed pinhole estimate for G15 m625.JPG.webp at 1100 x 733. Pad only."""
import sys
from math import sin,cos,radians
from pathlib import Path
import bpy
from mathutils import Vector,Matrix

args=sys.argv[sys.argv.index("--")+1:]
source,output=map(lambda v:Path(v).resolve(),args)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.samples=8
scene.cycles.max_bounces=2
scene.cycles.use_denoising=True
scene.render.resolution_x,scene.render.resolution_y=1100,733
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
cam.data.lens=758.310646*36/1100
cam.data.clip_end=600
az,el,roll=.078878104,.384999336,.0129685885
side=Vector((cos(az),-sin(az),0))
front=Vector((sin(az),cos(az),0))
up=Vector((0,0,1))
ray=front*cos(el)+up*sin(el)
vertical=up*cos(el)-front*sin(el)
right=side*cos(roll)-vertical*sin(roll)
top=vertical*cos(roll)+side*sin(roll)
cam.matrix_world=Matrix((right,top,-ray)).transposed().to_4x4()
cam.location=(-8.70351773,-177.872673,-6.40549798)
output.parent.mkdir(exist_ok=True,parents=True)
scene.render.filepath=str(output)
bpy.ops.render.render(write_still=True)
