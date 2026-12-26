"""Render actual imported CAL at two solver times. Blender 5.1.2."""
import bpy
import sys
from math import radians, sin, cos, tan
from pathlib import Path
from mathutils import Vector

source,dest=(Path(v).resolve() for v in sys.argv[sys.argv.index("--")+1:])
dest.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
scene=bpy.context.scene
gauge=scene.objects["CAL.gauge"]
assert abs(gauge.dimensions.z-1)<1e-5
socket=scene.objects["CAL.socket"].matrix_world.translation.copy()
assert (socket-Vector((1,2,3))).length<1e-5
scene.render.engine="CYCLES"
scene.cycles.samples=5
scene.cycles.max_bounces=2
scene.cycles.use_denoising=True
scene.render.resolution_x,scene.render.resolution_y=960,540
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new("Workshop")
scene.world.color=(.09,.115,.16)
bpy.ops.object.light_add(type="SUN")
bpy.context.object.data.energy=2.5
bpy.context.object.rotation_euler=(radians(42),radians(-20),radians(-12))
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
cam.data.lens=18/tan(radians(31))
a,h=radians(164),radians(15)
look=Vector((.45,.8,1.46))
cam.location=look+7*Vector((sin(a)*cos(h),cos(a)*cos(h),sin(h)))
cam.rotation_euler=(look-cam.location).to_track_quat("-Z","Y").to_euler()
bpy.ops.mesh.primitive_uv_sphere_add(radius=.085)
marker=bpy.context.object
mat=bpy.data.materials.new("Indicator")
mat.diffuse_color=(1,.43,.025,1)
marker.data.materials.append(mat)
bpy.ops.object.empty_add()
arm=bpy.context.object
marker.parent=arm
marker.location=socket
for tick,target in [(0,(1,2,3)),(90,(-2,1,3))]:
    arm.rotation_euler.z=radians(tick*.05*20)
    bpy.context.view_layer.update()
    measured=marker.matrix_world.translation
    assert (measured-Vector(target)).length<1e-5
    print("CAL tick",tick,"ENU m",tuple(measured))
    scene.render.filepath=str(dest/("cal-%02d.png"%tick))
    bpy.ops.render.render(write_still=True)
