"""Trace the actual browser window views through both exported cabins.

Run in Blender after web/test/mobility.mjs with -- build/assets RECORDS
Reconstruct the module transform from a visible upper arm and the pilot pose.
"""
import json
from collections import Counter
from pathlib import Path
from math import radians,tan
import sys

sys.path.insert(0,str(Path(__file__).resolve().parent))
from mobility_fit import meshes,tree,Quaternion,Vector


def enu(v):
    return Vector((v[0],-v[2],v[1]))


def orientation(a):
    x,y,z,w=a['rotation']
    return Quaternion((w,x,-z,y))


def check(folder,records,suffix,tag):
    info={p['id']:Vector(p['pivot_enu']) for p in json.loads((folder/'recovery.json').read_text())['parts']}
    cabin=meshes(folder/f'vehicle{suffix}.glb',lambda n,l:l if n=='CM' else None)
    suit=meshes(folder/f'recovery{suffix}.glb',lambda n,l:n if n.startswith('REC.') else None)
    fixed={k:tree(vs,ts) for k,(vs,ts) in cabin.items()}
    rows=json.loads((records/(tag+'.json')).read_text())
    views=[]
    for row in rows:
        if 'window' not in row['name']: continue
        assert row['mode']=='seat'
        m=row['m']
        live={p['id']:p for p in row['rescue']}
        arm='REC.UpperR'+str(m['seat'])
        assert arm in live and 'REC.UpperL'+str(m['seat']) in live
        p=next(x for x in m['poses'] if x['id']==arm)
        inv=Quaternion(p['q'])@orientation(live[arm]).inverted()
        offset=Vector(p['r'])-inv@enu(live[arm]['position'])
        eye=inv@enu(row['eye'])+offset
        head=next(Vector(p['r']) for p in m['poses'] if 'Head' in p['id'])
        assert (eye-head).length<.09
        bodies={}
        for k,a in live.items():
            verts,faces=suit[k]
            q=inv@orientation(a)
            t=inv@enu(a['position'])+offset
            bodies[k]=tree([q@(v-info[k])+t for v in verts],faces)
        blockers={**fixed,**bodies}
        optics=row['optics']
        ahead=inv@enu(optics['forward'])
        right=ahead.cross(inv@enu(optics['upward'])).normalized()
        up=right.cross(ahead)
        f=tan(radians(optics['vertical'])*.5)
        w,h=row.get('dimensions',[1280,720])
        visible=Counter()
        for j in range(-20,21):
            for i in range(-32,33):
                d=(ahead+f*(i/32*w/h*right+j/20*up)).normalized()
                hit=min(((b.ray_cast(eye,d)[3] or 100.,k) for k,b in blockers.items()))
                layer=hit[1] if hit[0]<100. else 'clear'
                visible[layer]+=1
                if i==j==0:
                    assert layer=='clear',(tag,layer,eye,d)
        fraction=visible['clear']/sum(visible.values())
        print(tag,row['name'],'visible',round(fraction,3),visible.most_common(4),flush=True)
        views.append(fraction)
    return bool(views) and min(views)>.35


if __name__=='__main__':
    folder,records=map(Path,sys.argv[sys.argv.index('--')+1:])
    results=[check(folder,records,suffix,tag) for suffix,tag in (('-low','gl'),('','gpu'))
             if (records/(tag+'.json')).is_file()]
    assert results and all(results)
