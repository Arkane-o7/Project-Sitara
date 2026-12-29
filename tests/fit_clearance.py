"""Suit check. Use the exported faces and pilot joints in a headless Blender."""
import json
from pathlib import Path
import sys

from mathutils import Quaternion, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0,str(Path(__file__).resolve().parent))
from portable import run
from profile import vertices


def meshes(path,info):
    parts={}
    for name,layer,face in vertices(path,triangles=True):
        if not name.startswith(('REC.Suit','REC.Fore','REC.Thigh','REC.Knee','REC.Upper','REC.Rig','REC.Boot','REC.Feed')):continue
        if layer not in ('sleeve','web','torso','glove','harness','lap','leg','restraint','hose'):continue
        table,tri=parts.setdefault((name,layer),({},[]))
        tri.append(tuple(table.setdefault(v,len(table)) for v in face))
    return {key:([Vector(v)-Vector(info[key[0]]) for v in vs],ts)
            for key,(vs,ts) in parts.items()}


def check(rows,path,info):
    mesh=meshes(path,info)
    hits={}
    for row in rows:
        state=row['state']
        tick=int(state['tick'])
        poses={p['id']:p for p in state['prep']['rig']}
        for n in '123':
            cache={}
            def surface(group,layer):
                key='REC.'+group+n,layer
                if key not in cache:
                    pose=poses[key[0]]
                    r,q=Vector(pose['r']),Quaternion(pose['q'])
                    vs,ts=mesh[key]
                    cache[key]=BVHTree.FromPolygons([r+q@v for v in vs],ts,all_triangles=True)
                return cache[key]
            def inspect(a,b,label):
                count=len(surface(*a).overlap(surface(*b)))
                if count:
                    hits[label]=max((count,tick,n,a[0],b[0]),hits.get(label,(0,)))
            web=('Rig','restraint')
            for s in 'LR':
                if row is rows[0]:
                    for group,layer in [('Thigh','lap'),('Knee','leg'),('Boot','leg')]:
                        inspect((group+s,layer),web,group+' to restraint')
                for layer in ['glove','sleeve']:
                    fore='Fore'+s,layer
                    for target in ['torso','harness']:
                        inspect(fore,('Suit',target),layer+' to '+target)
                    inspect(fore,('Thigh'+s,'lap'),layer+' to thigh')
                    inspect(fore,('Knee'+s,'leg'),layer+' to knee')
                    inspect(fore,web,layer+' to restraint')
                    if 'REC.Feed'+n in poses:
                        inspect(fore,('Feed','hose'),layer+' to line')
                if 'REC.Feed'+n in poses:
                    line=('Feed','hose')
                    inspect(('Upper'+s,'sleeve'),line,'upper to line')
                    if s=='R':
                        inspect(('ThighR','lap'),line,'thigh to line')
                        inspect(line,web,'line to restraint')
                inspect(('Upper'+s,'sleeve'),('Thigh'+s,'lap'),'upper to thigh')
                inspect(('Upper'+s,'sleeve'),web,'upper to restraint')
            inspect(('ForeL','glove'),('ForeR','glove'),'glove to glove')
    print(path.name,len(rows),'samples, peak intersecting faces',hits,flush=True)
    assert not hits,hits


if __name__=='__main__':
    pilot,folder=map(Path,sys.argv[sys.argv.index('--')+1:])
    info={p['id']:p['pivot_enu'] for p in json.loads((folder/'recovery.json').read_text())['parts']}
    lines=['cmd 0 1 1 5 57 0','cmd 0 2 1 5 57 6']
    ticks=[*range(401,546),599,950]
    lines+=[f'advance {t} 0' for t in ticks]
    lines+=['cmd 950 3 1 5 57 7','cmd 950 4 1 5 57 8']+[f'advance {t} 0' for t in range(951,994)]
    rows=run(pilot,lines)[2:]
    for suffix in ('','-low'):
        check(rows,folder/('recovery'+suffix+'.glb'),info)
