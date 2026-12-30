"""Audit each exported sleeve against the inscribed radii of its wrist bands."""
from math import cos,pi,dist
from pathlib import Path
import sys

from profile import read


def check(folder,suffix):
    geo=read(folder/f'recovery{suffix}.glb')
    sides=10 if suffix else 18
    bands=[(.62,.668,.064),(.69,.761,.060),(.76,.802,.057),(.80,.882,.054),(.878,.903,.053)]
    margins=[]
    for i in range(3):
        for s in (1,-1):
            fore='REC.Fore'+('L' if s>0 else 'R')+str(i+1)
            top=s==(-1,1,1)[i]
            elbow=s*.221,.150,.051
            wrist=(s*(.082,.094,.081)[i],(.196,.208,.201)[i]+(.043 if top else -.041),.184 if top else .179)
            axis=[b-a for a,b in zip(elbow,wrist)]
            def section(p):
                t=sum((v-a)*d for v,a,d in zip(p,elbow,axis))/sum(d*d for d in axis)
                r=dist(p,[a+t*d for a,d in zip(elbow,axis)])
                return t,r
            sleeve=list(map(section,geo[fore,'sleeve']))
            glove=list(map(section,geo[fore,'glove']))
            outer={}
            for u,w in sleeve:
                key=round(u,5)
                outer[key]=max(outer.get(key,0),w)
            knots=sorted(outer)
            clear=[]
            for start,end,r in bands:
                for t in (start,end):
                    assert any(abs(u-t)<1e-5 and abs(w-r)<1e-5 for u,w in glove),(fore,t,r)
                # Test the loft at its own rings plus each band edge.
                # Bound the connecting triangles by the adjacent radii.
                bound=[]
                for a,b in zip(knots,knots[1:]):
                    if b<start or a>end:continue
                    for t in (max(start,a),min(end,b)):
                        bound.append(outer[a]+(outer[b]-outer[a])*(t-a)/(b-a))
                clear.append(r*cos(pi/sides)-max(bound))
            print(suffix or 'high',fore,'sleeve margin mm',*[round(1000*x,3)for x in clear])
            margins.extend(clear)
    return min(margins)


if __name__=='__main__':
    root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('build/assets')
    clearance=min(check(root,''),check(root,'-low'))
    assert clearance>.0002,('material outside cuff envelope',clearance)
