"""Render the earlier and current high bay from one physical pilot snapshot.

Usage after tools/stack_frame.py, with the asset directory, JSON and output
directory after --. Optional -low, --prior, --measure and --close. Diagnostic lighting.
"""
from math import sin,cos,pi,tan
from pathlib import Path
import json
import sys
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Quaternion, Vector

args=sys.argv[sys.argv.index('--')+1:]
folder,record,dest=map(lambda x:Path(x).resolve(),args[:3])
tier='-low' if '-low' in args else ''
prior='--prior' in args
dest.mkdir(parents=True,exist_ok=True)
frame=json.loads(record.read_text())
state=frame['state']
y=state['yard']
assert y['step']==2 and y['hookKg']>0 and abs(y['delta'][2]-1.3715)<.005
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=6
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Sky')
scene.world.color=(.4,.47,.58)
scene.view_settings.view_transform='AgX'

for family in ('vehicle','pad'):
    bpy.ops.import_scene.gltf(filepath=str(folder/(family+tier+'.glb')))
objects={p.get('part'):p for p in tuple(scene.objects) if not p.parent and p.get('part')}


def hide(item):
    for obj in [item,*item.children_recursive]:
        obj.hide_render=True
        obj.hide_viewport=True


def pose(item,q,at):
    item.rotation_mode='QUATERNION'
    item.rotation_quaternion=q
    item.location=at


for t in y['poses']:
    item=objects[t['id']]
    q=Quaternion(t['rotation'])
    pose(item,q,Vector(t['offset'])+q@item.location)
rig=[*y['hoist'],*y['platforms']]
if prior:
    assert not any(k.startswith(('AP2.','HOIST.')) for k in objects)
else:
    for t in rig:
        item=objects[t['id']]
        pose(item,Quaternion(t['rotation']),item.location+Vector(t.get('offset',(0,0,0))))
        item.scale.z=t.get('stretch',1.)
    for key,item in objects.items():
        if key.startswith('HOIST.SLING.') and key!='HOIST.SLING.LC':hide(item)
base=objects['MOUNT']
deck=Matrix.Translation(base.location)@base.rotation_quaternion.to_matrix().to_4x4()
for part in state['parts']:
    item=objects[part['id']]
    if not part['attached'] and not part.get('suspended'):
        hide(item)
        continue
    local=item.location.copy()
    if part.get('suspended'):local+=Vector(y['delta'])
    pose(item,base.rotation_quaternion,deck@local)

# Use the same broad fill panels in each exposure. The small area fittings
# are emissive in the export. No reference pixels, plates or backdrops.
for x,y0,z,power in [(-6,-10,36,7100),(9,-10,24,5500),(-6,10,30,6800),
                      (6,9,9,4900),(0,-9,7,3200),(0,6,49,9700)]:
    bpy.ops.object.light_add(type='AREA',location=deck@Vector((x,y0,z)))
    lamp=bpy.context.object
    lamp.data.shape='DISK'
    lamp.data.size=6.7
    lamp.data.color=(.88,.94,1.)
    lamp.data.energy=power
    aim=deck@Vector((0.,0.,max(4.,z-6)))
    lamp.rotation_euler=(aim-lamp.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
cam.data.clip_start=.07
cam.data.clip_end=2100
cam.data.sensor_fit='HORIZONTAL'


def measure():
    # Cast in the actual import. This includes all placed hardware, not
    # just the hall triangles considered in the preliminary pose search.
    bpy.context.view_layer.update()
    graph=bpy.context.evaluated_depsgraph_get()
    eye=cam.matrix_world.translation
    def hit(point,reach=.002,detail=False):
        direction=point-eye
        ok,at,_,_,obj,_=scene.ray_cast(graph,eye,direction.normalized(),distance=direction.length+reach)
        if not ok:return 'clear'
        print('G05 hit',obj.name,tuple(round(v,3) for v in deck.inverted()@at),flush=True)
        if detail:return obj.name
        return obj.get('part',obj.name)
    targets=[(-3.27,25.75),(3.27,25.75),(0,25.),(-3.92,6.),(3.92,6.),(0,7.)]
    # Keep the exact original six rays. At this lift the centre point
    # is 0.12 m above the lid. Continue past it to the actual surface.
    rays=[hit(deck@Vector((x,0,z)),.50 if i==2 else .002)
          for i,(x,z) in enumerate(targets)]
    # Other locations are image-space witnesses, not fitted control points.
    # They catch posts, thick walls or a missing crossbeam in the foreground.
    probes={}
    f=3840*cam.data.lens/cam.data.sensor_width
    for u,v in [(2130,440),(2190,615),(2104,728),(1880,1430),(1763,1487),
                (1900,1000),(1995,1048),(2060,1100),(2320,963),(2370,1390),
                (2420,1560),(2480,1960),(2530,370),(2650,623)]:
        direction=cam.matrix_world.to_3x3()@Vector(((u-1920)/f,(1080-v)/f,-1.))
        probes[f'{u},{v}']=hit(eye+direction*110,detail=True)
    pins=[]
    if not prior:
        # Binding the geometric centres from Blender vertices also checks
        # the real root offsets, rotation and sling pose at the pilot tick.
        local=deck.inverted()
        groups={}
        for obj in objects['HOIST.SLING.LC'].children_recursive:
            if obj.get('surface')!='pin' or obj.type!='MESH':continue
            transform=local@obj.matrix_world
            for v in obj.data.vertices:
                p=transform@v.co
                groups.setdefault((p.y>0,p.z>25+y['delta'][2]),[]).append(p)
        assert len(groups)==4
        for points in groups.values():
            centre=deck@Vector([(min(axis)+max(axis))*.5 for axis in zip(*points)])
            view=world_to_camera_view(scene,cam,centre)
            assert view.z>0
            pins.append(dict(pixel=[3840*view.x,2160*(1.-view.y)],first=hit(centre)))
        pins.sort(key=lambda p:(p['pixel'][0]>1980,-p['pixel'][1]))
    return dict(tick=state['tick'],camera=[list(row) for row in cam.matrix_world],
                lens=cam.data.lens,size=[scene.render.resolution_x,scene.render.resolution_y],
                rays=rays,pins=pins,probes=probes)


def render(name,w,h):
    scene.render.resolution_x=w
    scene.render.resolution_y=h
    suffix='-prior' if prior else '-current'
    path=dest/(name+suffix+tier+'.png')
    scene.render.filepath=str(path)
    if name=='g05':
        path.with_suffix('.json').write_text(json.dumps(measure(),indent=2)+'\n')
    if '--measure' not in args:bpy.ops.render.render(write_still=True)


x,y0,z,yaw,tilt,roll,lens,rise=frame['cameras'][tier or 'high']
forward=Vector((-cos(yaw)*cos(tilt),sin(yaw)*cos(tilt),sin(tilt)))
right=Vector((sin(yaw),cos(yaw),0))
up=right.cross(forward)
orientation=Matrix((right*cos(roll)+up*sin(roll),
                    up*cos(roll)-right*sin(roll),-forward)).transposed()
cam.matrix_world=deck@Matrix.Translation((x,y0,z))@orientation.to_4x4()
cam.data.lens=lens*cam.data.sensor_width/3840
render('g05',1600,900)
if '--close' in args:
    for lens in y['views']:
        eye=deck@Vector(lens['eye'])
        target=deck@Vector(lens['aim'])
        cam.matrix_world=Matrix.Translation(eye)@(target-eye).to_track_quat('-Z','Y').to_matrix().to_4x4()
        cam.data.lens=cam.data.sensor_width*9/(32*tan(lens['vertical']*pi/360))
        render(lens['label'].lower().replace(' ','-'),1120,630)
