"""BVH triangle intersections for the access and service arm sweeps in exported GLBs."""
from pathlib import Path
import sys
import math
import bpy
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree

root=Path(sys.argv[sys.argv.index('--')+1]).resolve()
def tree(verts,tri):
    return BVHTree.FromPolygons(verts,tri,all_triangles=True)

def sweep(suffix):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for pack in ['vehicle','pad']:
        bpy.ops.import_scene.gltf(filepath=str(root/(pack+suffix+'.glb')))
    arms={'ARM':{},'UMB':{},'T0':{}}
    still={}
    pivots={}
    for ob in bpy.context.scene.objects:
        part=ob.get('part')
        if ob.type!='MESH' or part in ('LPS','YARD'):continue
        mesh=ob.data
        mesh.calc_loop_triangles()
        verts=[ob.matrix_world@v.co for v in mesh.vertices]
        tris=[tuple(t.vertices) for t in mesh.loop_triangles]
        if part in arms:
            arms[part][ob.name]=(verts,tris)
            pivots[part]=ob.parent.matrix_world.translation.copy()
        else:
            still[ob.name]=tree(verts,tris)
    assert all(arms.values()) and still
    errors={}
    for arm in ('ARM','UMB','T0'):
        centre=pivots[arm]
        count=237 if arm=='T0' else 181
        for i in range(count):
            angle=math.radians(i*.5)*(1 if arm=='ARM' else -1)
            matrix=Matrix.Translation(centre)@Matrix.Rotation(angle,4,'X' if arm=='T0' else 'Z')@Matrix.Translation(-centre)
            for name,(verts,faces) in arms[arm].items():
                moved=tree([matrix@p for p in verts],faces)
                for fixture,t in still.items():
                    # Only the registered end faces meet at the closed pose.
                    if i==0 and name=='UMB.coupling' and fixture in ('LC.receiver','CY.receiver'):continue
                    if i==0 and name=='T0.coupling' and fixture in ('HS.1.receiver','HS.2.receiver'):continue
                    if moved.overlap(t):
                        errors.setdefault((name,fixture),[]).append(i*.5)
        print('Sweep',suffix or 'normal',arm,'pivot',centre,count,'samples')
    for key,samples in errors.items():
        print('Intersection',*key,len(samples),'angles',samples[0],samples[-1])
    return len(errors)==0

if not all([sweep(s) for s in ('','-low')]):
    raise ValueError('Moving hardware intersection')
