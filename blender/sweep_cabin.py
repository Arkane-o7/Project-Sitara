"""Check covers after both GLB round trips. Coordinates are in metres ENU."""
import bpy
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import sys
root=Path(sys.argv[sys.argv.index('--')+1]).resolve()
for low in ('','-low'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for p in ('vehicle','pad'):
        bpy.ops.import_scene.gltf(filepath=str(root/(p+low+'.glb')))
    def geom(ob):
        data=ob.data
        data.calc_loop_triangles()
        return [ob.matrix_world@v.co for v in data.vertices],[tuple(t.vertices) for t in data.loop_triangles]
    def tree(verts,tri):
        return BVHTree.FromPolygons(verts,tri,all_triangles=True)
    still={}
    mobile={}
    for ob in bpy.context.scene.objects:
        if ob.type!='MESH' or ob.get('part') not in ('CM','ES','ARM','UMB','SLP'):continue
        if ob.get('surface')=='hatch':
            mobile[ob.get('part')]=geom(ob)
        else: still[ob.name]=tree(*geom(ob))
    assert set(mobile)=={'CM','ES'} and still
    for part,(verts,tris) in mobile.items():
        hits={}
        for i in range(65):
            s=i/64
            push=min(1,s*4)
            slide=max(0.,(s-.25)/.75)
            offset=Vector(((.86 if part=='CM' else 1.12)*slide,(.186 if part=='CM' else .115)*push,0))
            moved=tree([v+offset for v in verts],tris)
            for name,t in still.items():
                r=moved.overlap(t)
                if len(r):
                    hits.setdefault(name,[]).append((i,len(r)))
        if hits:
            raise ValueError((low,part,[(key,hits[key][0],hits[key][-1],len(hits[key])) for key in hits]))
        print('Sweep clear',low or 'normal',part,'65 steps')
