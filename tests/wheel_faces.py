"""Axial sights on the exported carrier wheels, using material colour and depth.

R04 D1 has a 1 m rolling diameter. G34 P10 shows ~169 px of paint,
~97 px of dark ring and ~68 px of cap against ~175 px vertically.
Compare apparent colour breaks, independent of mesh names and grouping.
"""
from collections import defaultdict
from math import atan2, cos, floor, hypot, pi, sin
from pathlib import Path
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from desktop_data import document, primitives


def profile(groups,side):
    # GLB axle-local coordinates. Sight from outside on a radial line
    # halfway between fasteners. Keep the frontmost material every 2 mm.
    angle=pi/12
    ca,sa=cos(angle),sin(angle)
    sight=[(-1.,False)]*251
    studs=set()
    for g in groups:
        r,b,c=g.rgba[:3]
        red=r>3*max(b,c) and r>.12
        samples=[]
        for x,y,z in g.positions:
            depth=-side*z-.375
            samples.append((x*ca+y*sa,y*ca-x*sa,depth))
            if not red and .218<hypot(x,y)<.274 and depth>.142:
                # D1 has twelve heads on this circle. Check centre
                # locations independently of the head tessellation.
                a=atan2(y,x)*6/pi
                if abs(a-round(a))<.25:
                    studs.add(round(a)%12)
        for t in range(0,len(g.indices),3):
            tri=[samples[j] for j in g.indices[t:t+3]]
            if max(p[2] for p in tri)<0:continue
            cuts=[]
            for (a,b,d),(u,v,w) in zip(tri,tri[1:]+tri[:1]):
                if (b<=0<v) or (v<=0<b):
                    k=b/(b-v)
                    cuts.append((a+k*(u-a),d+k*(w-d)))
            if len(cuts)!=2:continue
            (a,d),(u,w)=sorted(cuts)
            if u-a<1e-8:continue
            for j in range(max(0,floor(a*500)),min(251,floor(u*500)+1)):
                s=(j*.002-a)/(u-a)
                if -1e-6<=s<=1.000001:
                    sight[j]=max(sight[j],(d+s*(w-d),red))
    painted=[j for j,(_,paint) in enumerate(sight) if paint]
    cap=next((j for j,(_,paint) in enumerate(sight) if not paint),251)-1
    outer=[j for j in painted if j>cap]
    return (cap*.002,min(outer,default=0)*.002,
            max(outer,default=0)*.002,len(studs))


def check(file):
    axles=defaultdict(list)
    for g in primitives(*document(file)):
        if g.part.startswith("AXLE"):
            axles[g.part].append(g)
    assert len(axles)==16
    results=[]
    for name,groups in axles.items():
        for side in (-1,1):
            result=profile(groups,side)
            cap,ring,face,studs=result
            assert .174<=cap<=.209 and .268<=ring<=.308 and .463<=face<=.499,(
                file,name,side,'paint breaks, expected ~.19/.29/.48 m',result)
            assert studs==12,(file,name,side,'bearing fasteners',studs)
            results.append(result)
    print(file.name,len(results),'sides. Cap, ring and face m, fasteners',sorted(set(results)))


if __name__=='__main__':
    folder=Path(sys.argv[1]) if len(sys.argv)>1 else Path('build/assets')
    for tier in ('','-low'):
        check(folder/('pad'+tier+'.glb'))
