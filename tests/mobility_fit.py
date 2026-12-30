"""Use Blender's triangle trees on actual suit poses throughout an orbital transfer."""
from collections import defaultdict
import json
from pathlib import Path
import sys

from mathutils import Quaternion, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0,str(Path(__file__).resolve().parent))
from mission import connection
from mobility import ORBIT, move, tick
from profile import vertices


def sequence(pilot,seat,side):
    with connection(pilot) as send:
        base=send('read')['couches']
        for line in ORBIT+[move(0,5,seat,13),move(0,6,0),move(0,7,side)]:
            send(line)
        path=[]
        for t in range(365):
            m=send(tick(t))['state']['mobility']
            if path and m['hip']==path[-1][1]['hip']:
                continue
            path.append((t,m))
        assert path[-1][1]['hip'][0]==(-.62 if side==8 else .62)
        return base,path


def tree(verts,faces):
    return BVHTree.FromPolygons(verts,faces,all_triangles=True)


def meshes(path,include):
    data={}
    for name,layer,tri in vertices(path,True):
        key=include(name,layer)
        if not key: continue
        vs,ts=data.setdefault(key,({},[]))
        ts.append([vs.setdefault(v,len(vs)) for v in tri])
    return {key:([Vector(v) for v in vs],ts) for key,(vs,ts) in data.items()}


def check(folder,suffix,runs):
    info={p['id']:Vector(p['pivot_enu']) for p in json.loads((folder/'recovery.json').read_text())['parts']}
    shell=meshes(folder/f'vehicle{suffix}.glb',lambda n,l:l if n=='CM' else None)
    cabin={k:tree(vs,ts) for k,(vs,ts) in shell.items()}
    active={p['id'] for p in runs[1][0]}
    suit=meshes(folder/f'recovery{suffix}.glb',lambda n,l:n if n in active else None)
    assert set(suit)==active and len(active)==36
    mesh={k:([v-info[k] for v in vs],ts) for k,(vs,ts) in suit.items()}
    def part(p):
        vs,ts=mesh[p['id']]
        q,r=Quaternion(p['q']),Vector(p['r'])
        return tree([q@v+r for v in vs],ts)
    seated={p['id']:part(p) for p in runs[1][0]}
    nearest=(1.,)
    glove=(1.,)
    failures=defaultdict(list)
    for base,rows in runs.values():
        n=rows[0][1]['seat']
        fixed={**cabin,**{k:v for k,v in seated.items() if not k.endswith(str(n))}}
        for t,m in rows:
            assert len(m['poses'])==12
            eye=Vector(m['eye'])
            for key,other in fixed.items():
                point,_,_,dist=other.find_nearest(eye)
                nearest=min(nearest,(dist,n,t,key))
            pose={p['id'][4:-1]:part(p) for p in m['poses']}
            for p in m['poses']:
                name=p['id'][4:-1]
                moving=pose[name]
                if name.startswith(('Fore','Upper')):
                    glove=min(glove,(moving.find_nearest(eye)[3],n,t,name))
                    pairs=['Head']
                    if name.startswith('Fore'):
                        pairs+=['ThighL','ThighR','KneeL','KneeR']
                        if name=='ForeL': pairs.append('ForeR')
                    for other in pairs:
                        hits=moving.overlap(pose[other])
                        if hits:
                            failures[name,'own '+other].append((len(hits),n,t,m['lift']))
                for key,other in fixed.items():
                    hits=moving.overlap(other)
                    if hits:
                        failures[p['id'][4:-1],key].append((len(hits),n,t,m['lift']))
    print('tier',suffix or 'high','poses',sum(len(run[1]) for run in runs.values()),'eye clearance',nearest,'eye to arms',glove,flush=True)
    for where,hits in failures.items():
        print(where,'count',len(hits),'peak',max(hits),'last',max(hits,key=lambda v:v[3]),flush=True)
    return not failures and min(nearest[0],glove[0])>.025


if __name__=='__main__':
    pilot,folder=map(Path,sys.argv[sys.argv.index('--')+1:])
    runs={i:sequence(pilot,n,side) for i,(n,side) in enumerate(((1,9),(2,8),(2,9),(3,8)))}
    assert all([check(folder,suffix,runs) for suffix in ('','-low')])
