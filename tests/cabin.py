"""Check actual raw capsule vertices, holes through both walls and three seat axes."""
from pathlib import Path
import math
import sys
import json
from profile import read,vertices,bounds


def inspect(root,low):
    path=root/('vehicle-low.glb' if low else 'vehicle.glb')
    g=read(path)
    # Endpoints of the angled longerons and paired cable runs. The old
    # straight runs emerged from the wall as tapered black spikes. Demand
    # clearance from the nominal inner cone at both ends, in both meshes.
    ribs=[(x,y,z) for x,y,z in g['CM','deck']
          if (abs(z-37.316)<.025 or abs(z-39.248)<.025) and math.hypot(x,y)>.915]
    assert all(sum(abs(v[2]-z)<.025 for v in ribs)>=4*10 for z in (37.316,39.248))
    clearance=[1.742-.278*(z-37.075)-.133-math.hypot(x,y) for x,y,z in ribs]
    print(path,'minimum longeron to inner cone clearance (mm)',round(1000*min(clearance),2))
    assert min(clearance)>.008, 'longeron or cable intersects the liner'
    hull=[v for (part,layer),cloud in g.items() if part=='CM' for v in cloud]
    diam=max(math.hypot(x,y) for x,y,_ in hull)*2
    h=max(z for x,y,z in hull)-min(z for x,y,z in hull)
    print(path, 'CM diameter and height',round(diam,5),round(h,5))
    assert abs(diam-3.5)<.0005 and abs(h-3)<.0001
    for key in ('shell','liner','hatch','crown','viewport','seat1','seat2','seat3','deck','stowage','harness','controls'):
        assert len(g['CM',key])>20,key
    assert len(g['ES','hatch'])>20
    # Aperture dimensions are defined across the vertical projection of
    # the inner shell, not the larger outer removable cover.
    lining=[tri for p,k,tri in vertices(path,True) if p=='CM' and k=='liner']
    for z,w in ((37.79301,.820),(38.095,.782),(38.39699,.744)):
        # Cut just inside the opening so subdivisions along the sill
        # and lintel cannot be mistaken for the two jambs.
        xs=[]
        for tri in lining:
            for a,b in zip(tri,tri[1:]+tri[:1]):
                if min(a[2],b[2])<=z<max(a[2],b[2]):
                    t=(z-a[2])/(b[2]-a[2])
                    if a[1]+(b[1]-a[1])*t>1:
                        xs.append(a[0]+(b[0]-a[0])*t)
        for sign in (-1,1):
            edge=min(x*sign for x in xs if x*sign>=0)
            assert abs(edge-w*.5)<.00005,(z,edge)
    # A narrow assisted ingress envelope must clear every actual triangle
    # forward of the headrests once the two doors have moved aside.
    occupied=[]
    for part,layer,tri in vertices(path,True):
        if part not in ('CM','ES') or layer=='hatch':continue
        (x,X),(y,Y),(z,Z)=bounds(tri)
        if (X>-.335 and x<.335 and Y>1.05 and Z>37.825 and z<38.365):
            occupied.append((part,layer))
        if (part=='CM' and min(abs(x),abs(X))>1.095 and
                Y>-.135 and y<.135 and z<38.453 and Z>38.208):
            occupied.append((part,layer,'viewport'))
    assert not occupied,occupied[:6]
    parts={p['id']:p for p in json.loads((root/'assembly.json').read_text())['parts']}
    sockets=parts['CM']['sockets']
    for i in range(1,4):
        eye=sockets['eye'+str(i)]
        assert eye[1]>.4 and 37.8<eye[2]<38.3
        panel=sockets['panel'+str(i)]
        assert .56<math.dist(eye,panel)<.82 and panel[1]<eye[1] and panel[2]>eye[2]
        seat=bounds(g['CM','seat'+str(i)])
        assert seat[0][0]<eye[0]<seat[0][1] and seat[1][0]<-.5 and seat[1][1]>.55
        print('Seat',i,'eye to display',round(math.dist(eye,panel),3),'m')
    # Slide each cover only after unseating it. Check the limiting radii
    # against the shroud inner wall, bridge and pressure vessel itself.
    for part in ('CM','ES'):
        for i in range(65):
            s=i/64
            push=min(1,s*4)
            slide=max(0.,(s-.25)/.75)
            for x,y,z in g[part,'hatch']:
                y+=(.186 if part=='CM' else .115)*push
                x+=(.86 if part=='CM' else 1.12)*slide
                if part=='CM':
                    assert math.hypot(x,y)<2.15,(x,y,z)
                else:
                    assert y<2.48,(x,y,z)
                if slide>0:
                    assert math.hypot(x,y)>(1.74-.24*(z-37.075) if part=='CM' else 2.22)
                if i==64:
                    assert x>.36,x
    print('Opening, seats, eye spacing, cover and entry clearances passed')


if __name__=='__main__':
    for low in (False,True):
        inspect(Path(sys.argv[1]),low)
