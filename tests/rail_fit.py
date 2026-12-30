"""Test the live browser glove triangles against the exported cabin in Blender.

--background --factory-startup --python-exit-code 1 --python tests/rail_fit.py
Requires Node on PATH, a built native pilot and the prepared browser GLBs.
"""
from array import array
from base64 import b64decode
from collections import Counter
import json
from pathlib import Path
from subprocess import Popen, PIPE
import sys

root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tests'))
from mobility_fit import meshes,tree,Vector


def check():
    assert sys.byteorder=='little'
    results=Counter()
    hits=Counter()
    first={}
    nearest=1.
    with Popen(['node','--experimental-strip-types','test/rail-hand.mjs','--geometry'],
               cwd=root/'web',stdout=PIPE) as process:
        for line in process.stdout:
            row=json.loads(line)
            if 'indices' in row:
                suffix=row['suffix']
                faces={n:list(zip(*[iter(ids)]*3)) for n,ids in row['indices'].items()}
                shell=meshes(root/'build/web-data'/f'vehicle{suffix}.glb',lambda n,l:l if n=='CM' else None)
                fixed={k:tree(vs,ts) for k,(vs,ts) in shell.items()}
                continue
            seat=row['seat']
            results[suffix,seat]+=1
            eye=Vector(row['eye'])
            pairs=fixed.copy()
            for name,data in row['vertices'].items():
                points=array('f',b64decode(data,validate=True))
                vs=list(zip(*[iter(points)]*3))
                moving=tree(vs,faces[name])
                nearest=min(nearest,moving.find_nearest(eye)[3])
                for k,other in pairs.items():
                    collisions=moving.overlap(other)
                    if collisions:
                        key=suffix,name,k
                        hits[key]+=1
                        face=faces[name][collisions[0][0]]
                        first.setdefault(key,(row['t'],len(collisions),[tuple(round(a,4)for a in vs[v])for v in face]))
                pairs[name]=moving
        assert process.wait()==0
    print('Passage samples',dict(results),'eye clearance',nearest,flush=True)
    for key,n in hits.items():print('Clash',key,n,'frames, first',first[key],flush=True)
    assert len(results)==6 and min(results.values())>90 and nearest>.025
    assert not hits


if __name__=='__main__':
    check()
