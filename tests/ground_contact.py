"""Measure the moving render geometry under real operator commands.

Uses the actual authored tyre facets, High and Low rail meshes and the
native client stream. This is a numerical check before GPU verification.
"""
import json
import math
from pathlib import Path
import struct
import sys

from profile import vertices
from rail_contact import surface
from yard_scene import add, near, rot


def unreal(path):
    # Pad streams 2 and 4. Decode local positions in cm, with the actual uploaded pivot.
    f=memoryview(path.read_bytes())
    offset=0
    def read(fmt):
        nonlocal offset
        data=struct.unpack_from('<'+fmt,f,offset)
        offset+=struct.calcsize('<'+fmt)
        return data
    def label():
        return read('%ds'%read('H')[0])[0].decode()
    magic,version,n,anchors=read('4sIII')
    assert magic==b'STRM' and version in (2,4)
    for i in range(anchors):
        label()
        read('3f')
    pivots={}
    tyres={}
    for i in range(n):
        key,layer,_=label(),label(),label()
        a,b,c,*_,count,indices=read('3f6fII')
        if version==4:read('3f')
        p=a,b,c
        assert pivots.setdefault(key,p)==p
        if layer=='tyre' and key.startswith('AXLE'):
            points=tyres.setdefault(key,[])
            for _ in range(count):
                points.append(read('6f')[:3])
        else:
            offset+=24*count
        offset+=indices*4
    assert offset==len(f)
    return pivots,tyres


def cm(v):
    return (100*v[1],100*v[0],100*v[2])


def unreal_q(q):
    w,x,y,z=q
    return w,-y,-x,-z


def wheel_ring(points,centre):
    # Midpoints across the tread have a nonzero steel width to each side,
    # unlike the flange, which falls outside the rail top.
    rows={}
    for x,y,z in points:
        radius=math.hypot(x-centre[0],z-centre[2])
        assert abs(radius-.5)<1.e-5
        rows.setdefault((x,z,1 if y>centre[1] else -1),set()).add(y)
    sides={1:[],-1:[]}
    for (x,z,side),ys in rows.items():
        assert abs(max(ys)-min(ys)-.172)<1.e-5
        sides[side].append((x,(max(ys)+min(ys))*.5,z))
    return sides


def audit(asset,stream,frames):
    head=surface(asset)
    ue,tyres=unreal(stream)
    gltf={}
    for part,layer,p in vertices(asset):
        if layer=='tyre' and part.startswith('AXLE'):gltf.setdefault(part,[]).append(p)
    assert len(gltf)==len(tyres)==16
    native={}
    for key in tyres:
        x,y,z=ue[key]
        native[key]=wheel_ring(tyres_m(key,tyres,ue),(y/100,x/100,z/100))
    rings={k:wheel_ring(p,(ue[k][1]/100,ue[k][0]/100,ue[k][2]/100)) for k,p in gltf.items()}
    gaps=[]
    maxResidual=0.
    maxSag=0.
    for label,s in frames.items():
        y=s['yard']
        poses={p['id']:p for p in y['poses']}
        for key,p in poses.items():
            px,py,pz=ue[key]
            at=(py/100,px/100,pz/100)
            q=p['rotation']
            uq=unreal_q(q)
            anchor=add(cm(p['offset']),rot(uq,ue[key]))
            near(anchor,cm(add(p['offset'],rot(q,at))),key+' handedness',1.e-7)
            if key not in rings:continue
            for side,band in rings[key].items():
                N=len(band)
                assert N>=16 and len(native[key][side])==N
                def height(v):
                    e,n,h=add(p['offset'],rot(q,v))
                    level=head(e,n)
                    assert level is not None,(label,key,e,n)
                    return h-level
                foot=min(band,key=lambda a:rot(q,a)[2])
                gap=height(foot)
                # The greatest gap of the inscribed wheel polygon occurs
                # when the rail is parallel to the closest facet.
                sag=.5*(1-math.cos(math.pi/N))
                maxSag=max(maxSag,sag)
                assert -.0005<gap<sag+.0005,(label,key,gap,sag)
                gaps.append(gap)
                # Finally apply Unreal's reflected quaternion around the
                # exported pivot to the corresponding native vertex.
                pin=min(native[key][side],key=lambda a:rot(q,a)[2])
                local=tuple(a-b for a,b in zip(cm(pin),ue[key]))
                rendered=add(anchor,rot(uq,local))
                level=head(rendered[1]/100,rendered[0]/100)
                delta=abs(gap-(rendered[2]/100-level))
                maxResidual=max(maxResidual,delta)
                assert delta<.000002,(key,delta)
    print(asset.name,len(gaps),'wheel and rail samples. Facet gap %.3f to %.3f mm, native discrepancy %.3f μm'%
          (min(gaps)*1.e3,max(gaps)*1.e3,maxResidual*1.e6))
    target=.001 if '-low' in asset.name else .0005
    assert maxSag<target,(asset.name,'tread polygon sag',maxSag,target)


def tyres_m(key,tyres,ue):
    return [(b/100,a/100,c/100) for a,b,c in (add(ue[key],p) for p in tyres[key])]


if __name__=='__main__':
    snapshots=json.loads(Path(sys.argv[1]).read_text())
    assets=Path(sys.argv[2]) if len(sys.argv)>2 else Path('build/assets')
    data=Path(sys.argv[3]) if len(sys.argv)>3 else Path('desktop/Content/FlightData')
    for tier in ('-low',''):
        audit(assets/f'pad{tier}.glb',data/f'pad{tier}.strm',snapshots)
