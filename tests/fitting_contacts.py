"""Vertical section cuts through the GLB and actual seated pilot poses."""
from pathlib import Path
from math import ceil, floor
import sys
from portable import run
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from desktop_data import document,primitives

def world(v,p):
    a,c,b=v
    b=-b
    w,x,y,z=p['q']
    X,Y,Z=p['r']
    u,v,t=2*(y*c-z*b),2*(z*a-x*c),2*(x*b-y*a)
    return (X+a+w*u+y*t-z*v,Y+b+w*v+z*u-x*t,Z+c+w*t+x*v-y*u)

def scan(m,pose,level,put):
    vs=[world(v,pose) for v in m.positions]
    idx=m.indices
    for i in range(0,len(idx),3):
        a,b,c=[vs[t] for t in idx[i:i+3]]
        x0,y0,z0=a
        dx,dy,dz=b[0]-x0,b[1]-y0,b[2]-z0
        ex,ey,ez=c[0]-x0,c[1]-y0,c[2]-z0
        den=dx*ey-ex*dy
        if abs(den)<1.e-13:continue
        l,r=min(a[0],b[0],c[0]),max(a[0],b[0],c[0])
        low,high=ceil(200*min(y0,b[1],c[1])),floor(200*max(y0,b[1],c[1]))
        for j,sliceX in enumerate(level):
            if not l<=sliceX<=r:continue
            for k in range(low,high+1):
                u=((sliceX-x0)*ey-(k*.005-y0)*ex)/den
                v=(dx*(k*.005-y0)-dy*(sliceX-x0))/den
                if u>=-1e-8 and v>=-1e-8 and u+v<=1.0000001:
                    put(j,k,z0+u*dz+v*ez,m.surface)

def check(file,poses,n):
    rootX=(int(n)-2)*2.4
    sections=[rootX+x for x in (.0051,.0751,-.0961,.1221)]
    body,base={},{}
    for m in primitives(*document(file)):
        if m.part not in poses or not m.part.endswith(n):continue
        if m.part=='REC.Rig'+n and m.surface in ('shell','padding'):
            def write(j,k,z,key):
                if z>base.get((j,k),(-1,))[0]:base[j,k]=(z,key)
        elif m.part[:-1] in ('REC.Suit','REC.BootL','REC.BootR','REC.ThighL','REC.ThighR','REC.KneeL','REC.KneeR','REC.Head','REC.ForeR','REC.ForeL','REC.UpperL','REC.UpperR'):
            def write(j,k,z,key):
                if z<body.get((j,k),(10,))[0]:body[j,k]=(z,key)
        else:continue
        scan(m,poses[m.part],sections,write)
    gaps={(j,k):round((body[j,k][0]-base[j,k][0])*1000,2) for j,k in base.keys()&body.keys()}
    if '--dump' in sys.argv:
        for k in range(-130,151,4):
            j=min(range(4),key=lambda j:gaps.get((j,k),10000))
            if (j,k) in gaps:print(round(.005*k,3),body[j,k][1],round(1000*body[j,k][0]),base[j,k][1],round(1000*base[j,k][0]),gaps[j,k])
    contacts=[]
    for l,h in [(-125,-75),(-50,10),(14,73),(85,125)]:
        near=min(delta for (j,k),delta in gaps.items() if l<k<h)
        contacts.append(near)
    print(file.name,n,'mm, boots, seat, shoulder, head',contacts,'minimum',min(gaps.values()))
    assert all(-14<=d<=12 for d in contacts) and min(gaps.values())>-16

if __name__=='__main__':
    f=run(Path(sys.argv[1]),['cmd 0 1 1 5 57 0','cmd 0 2 1 5 57 6','advance 1000 0'])[-1]['state']
    assert f['prep']['crew'][0]['step']=='charging'
    poses={p['id']:p for p in f['prep']['rig']}
    for suffix in ['','-low']:
        for n in '123':
            check(Path(sys.argv[2])/('recovery'+suffix+'.glb'),poses,n)
