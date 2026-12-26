"""Render the actual export, without albedo or perspective corrections."""
from pathlib import Path
import sys
import bpy
from mathutils import Matrix,Vector
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from compare_cabin import camera,W,HPIX

source,output,*views=sys.argv[sys.argv.index("--")+1:]
out=Path(output).resolve()
out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(source).resolve()))
scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.samples=10
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.resolution_x,scene.render.resolution_y=W,HPIX
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.view_settings.view_transform="AgX"
scene.world=bpy.data.worlds.new("Neutral")
scene.world.color=(.73,.75,.78)
bpy.ops.object.light_add(type="AREA",location=(4,6,43))
lamp=bpy.context.object
lamp.data.energy=510
lamp.data.shape="DISK"
lamp.data.size=3.5
lamp.rotation_euler=(Vector((0,0,38))-lamp.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.light_add(type="POINT",location=(0,.47,38.93))
cabin=bpy.context.object
cabin.data.energy=11
cabin.data.shadow_soft_size=.14
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
cam.data.clip_start=.015
cam.data.clip_end=600
for view in views or ['front']:
    for ob in scene.objects:
        if ob.type!='MESH':
            continue
        ob.hide_render=ob.get('part')!='CM'
        if ob.get('surface')=='hatch':
            ob.location=(.86,.186,0) if view=='entry' else (0,0,0)
    cam.data.shift_x=0
    setup,f,cx,w,h=camera(view=='back')
    scene.render.resolution_x,scene.render.resolution_y=w,h
    if view in ('front','back'):
        cam.data.lens=f*36/w
        cam.data.shift_x=(w/2-cx)/w
        eye,right,top,ray=map(Vector,setup)
        cam.matrix_world=Matrix((right,top,-ray)).transposed().to_4x4()
        cam.location=eye
    else:
        pose={
            'entry':((0,1.83,38.14),(0,0,37.82),19),
            'seat':((0,.578,38.022),(0,.072,38.536),18),
            'overview':((0,.88,39.04),(0,-.05,37.51),15),
        }[view]
        cam.location=pose[0]
        cam.rotation_euler=(Vector(pose[1])-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.lens=pose[2]
    scene.render.filepath=str(out/(view+'.png'))
    bpy.ops.render.render(write_still=True)
