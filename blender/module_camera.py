"""Re-import a vehicle export at the fixed G68 fit. No reference pixels are used."""
import json
from pathlib import Path
import sys
import bpy
from mathutils import Matrix, Quaternion, Vector

source,calibration,destination,*proof=sys.argv[sys.argv.index('--')+1:]
out=Path(destination).resolve()
out.mkdir(parents=True,exist_ok=True)
fit=json.loads(Path(calibration).read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(source).resolve()))
scene=bpy.context.scene
layers={}
parts=set()
for obj in scene.objects:
    if obj.type!='MESH':continue
    part=obj.get('part')
    obj.hide_render=part not in ('SM','CM')
    if not obj.hide_render:parts.add(part)
    if obj.get('surface','').startswith('wing'):
        layers[obj['surface']]=obj
assert parts=={'SM','CM'}
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=10
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
scene.world=bpy.data.worlds.new('Neutral')
scene.world.color=(.64,.66,.70)
for loc,energy,size in [((-2,-5,41),670,4),((3,1,41),290,3),((1,-5,34),94,2)]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    light=bpy.context.object
    light.data.energy=energy
    light.data.shape='DISK'
    light.data.size=size
    light.rotation_euler=(Vector((0,0,36.4))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
cam.data.clip_start=.018
cam.data.clip_end=150
cam.data.sensor_fit='HORIZONTAL'
cam.data.sensor_width=36
scene.render.resolution_x,scene.render.resolution_y=fit['size']
cam.data.lens=fit['focalPixels']*36/fit['size'][0]
right,forward,up=map(Vector,fit['axes'])
cam.matrix_world=Matrix((right,up,-forward)).transposed().to_4x4()
cam.location=fit['eye']


def render(name):
    scene.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)


render('folded')
if proof:
    sequence=['wing'+side+str(i) for side in 'LR' for i in range(6)]
    assert sorted(layers)==sequence
    records={r['display']['label']:r['state'] for r in map(json.loads,Path(proof[0]).read_text().splitlines())}
    scene.render.resolution_x,scene.render.resolution_y=1500,900
    for label,eye,lens in [('wingHalf',(-7,18,28),39),('wingOpen',(-8,23,21),36),('orbit',(3,-17,61),38)]:
        for name,pose in zip(sequence,records[label]['habitat']['wings']):
            obj=layers[name]
            obj.rotation_mode='QUATERNION'
            obj.rotation_quaternion=Quaternion(pose['rotation'])
            obj.location=pose['offset']
        cam.location=eye
        cam.data.lens=lens
        cam.rotation_euler=(Vector((0,0,35.7))-cam.location).to_track_quat('-Z','Y').to_euler()
        render(label)
