"""Check actual flight cover geometry against both retained CM exports.

Usage in Blender with arguments after -- as follows. Supply the assembly
folder, the packed-cover export and the cover-release export.
"""
from pathlib import Path
import json
import sys

import numpy as np
from mathutils.bvhtree import BVHTree

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tests'))
from profile import vertices

folder,packed,live=map(Path,sys.argv[sys.argv.index('--')+1:])
for tag in ('vehicle','vehicle-low'):
    tris=[v for part,layer,v in vertices(folder/(tag+'.glb'),True)
          if part=='CM' and max(k[2] for k in v)>=38.6]
    crew=BVHTree.FromPolygons(np.asarray(tris).reshape(-1,3).tolist(),
                              np.arange(3*len(tris)).reshape(-1,3).tolist(),all_triangles=True)
    lid=json.loads((packed/(tag+'.json')).read_text())
    faces=np.array(lid['indices']).reshape(-1,3).tolist()
    rows=json.loads((live/(tag+'.json')).read_text())
    assert len(rows)==16
    errors=[]
    previous=None
    checks=0
    for i,row in enumerate(rows):
        tick=int(row['tick'])
        assert tick==240039+i
        xyz=np.fromfile(live/f'{tag}-{tick}.f32',dtype='<f4').reshape(-1,3)
        assert len(xyz)==len(lid['points']) and np.isfinite(xyz).all()
        # Sample straight chords as well as the actual draw buffers.
        # The intervening samples are diagnostics, not integrated states.
        for j in (range(1,11) if i else (10,)):
            points=xyz if j==10 else previous+(xyz-previous)*(.1*j)
            cap=BVHTree.FromPolygons(points.tolist(),faces,all_triangles=True)
            overlap=cap.overlap(crew)
            if overlap:errors.append((tick-1+j*.1,len(overlap)))
            checks+=1
        previous=xyz
    print(tag,len(rows),'pilot ticks,',checks,'poses. Contact pairs by tick',errors)
    if errors:raise ValueError('Protective cover collides with crew module')
