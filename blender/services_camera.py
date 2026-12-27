"""Neutral close inspection of real, articulated assembly exports."""
from pathlib import Path
from math import radians
from mathutils import Vector
import sys
import bpy

folder,dest,*preset=sys.argv[sys.argv.index('--')+1:]
out=Path(dest).resolve()
out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
for stem in ['pad','vehicle']:
    path=Path(folder)/(stem+('-low' if preset else '')+'.glb')
    bpy.ops.import_scene.gltf(filepath=str(path.resolve()))
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=5
scene.cycles.max_bounces=2
scene.cycles.use_denoising=True
scene.render.resolution_x,scene.render.resolution_y=800,520
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Neutral')
scene.world.color=(.76,.81,.87)
scene.view_settings.exposure=.65
bpy.ops.object.light_add(type='AREA')
fill=bpy.context.object
fill.data.energy=98
fill.data.shape='DISK'
fill.data.size=2.3
bpy.ops.object.light_add(type='SUN')
sun=bpy.context.object
sun.data.energy=2.4
sun.data.angle=.16
sun.rotation_euler=(radians(-53),radians(-18),radians(-36))
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
cam.data.lens=38
cam.data.clip_start=.015
cam.data.clip_end=500
for name,eye,centre,arm,umb,plug in [
        ('cryo',(-3.6,3.32,31.53),(-.42,2.67,30.83),0,0,0),
        ('plugs',(-8.50,6.20,3.85),(-3.92,2.90,1.85),0,0,0),
        ('joint',(-2.78,6.50,39.52),(.70,7.92,37.86),52,0,0),
        ('draw',(-11.31,4.2,14),(-1.38,5.5,10.84),90,23,0),
        ('stowed',(-8.50,6.20,3.85),(-3.92,2.90,1.85),90,90,118),
        ('wide',(-37,13,37.4),(0,4.3,26.6),90,90,118)]:
    for ob in scene.objects:
        if ob.parent or ob.name not in ('ARM','UMB','T0'):continue
        ob.rotation_mode='XYZ'
        if ob.name=='ARM':ob.rotation_euler.z=radians(arm)
        if ob.name=='UMB':ob.rotation_euler.z=-radians(umb)
        if ob.name=='T0':ob.rotation_euler.x=-radians(plug)
    cam.location=eye
    cam.rotation_euler=(Vector(centre)-cam.location).to_track_quat('-Z','Y').to_euler()
    fill.location=Vector(eye)+Vector((.03,.21,.61))
    fill.rotation_euler=cam.rotation_euler.copy()
    fill.data.energy=13*(Vector(eye)-Vector(centre)).length_squared
    bpy.context.view_layer.update()
    if plug and 'T0' in scene.objects:
        assert (scene.objects['T0.west'].matrix_world.translation-Vector((-3.92,1.71,3.08))).length>3
    scene.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
