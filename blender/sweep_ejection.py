"""Sweep imported shells against the live core while crossing the attachment region."""
import bpy
import sys
import json
from pathlib import Path
from mathutils import Quaternion,Vector
from mathutils.bvhtree import BVHTree

root,track=map(Path,sys.argv[sys.argv.index('--')+1:])
poses=json.loads(track.read_text())
assert len(poses)==61
for low in ('-low',''):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(root.resolve()/('vehicle'+low+'.glb')))
    fixed={}
    mobile={'HS.1':{},'HS.2':{}}
    for ob in bpy.context.scene.objects:
        if ob.type!='MESH':continue
        ob.data.calc_loop_triangles()
        v=[ob.matrix_world@p.co for p in ob.data.vertices]
        indices=[tuple(t.vertices) for t in ob.data.loop_triangles]
        part=ob.get('part')
        if part in ('CY','LC'):
            fixed[ob.name]=BVHTree.FromPolygons(v,indices,all_triangles=True)
        if part in mobile:
            mobile[part][ob.name]=(v,indices)
    assert fixed and all(mobile.values())
    hits={}
    for frame in poses:
        rootQ=Quaternion(frame['q']).inverted()
        for part in frame['bodies']:
            rot=rootQ@Quaternion(part['q'])
            shift=Vector(frame['com'])+rootQ@Vector(part['centre'])-rot@Vector(part['station'])
            for name,(points,faces) in mobile[part['id']].items():
                moved=BVHTree.FromPolygons([shift+rot@p for p in points],faces,all_triangles=True)
                for key,other in fixed.items():
                    n=len(moved.overlap(other))
                    if n:
                        hits.setdefault((name,key),[]).append((frame['tick'],n))
    if hits:
        raise ValueError((low,[(k,v[0],v[-1],len(v)) for k,v in hits.items()]))
    print('Clear',low or 'normal',len(poses),'poses across the release, both boosters')
