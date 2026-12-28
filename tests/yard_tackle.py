"""Check the authoring recipe with the two existing exported flight vehicles.

This runs without Blender. Only dimensions, hardpoints and section clearances
are checked here. Use the new exported pad in ground-motion and ground-sight.
"""
import argparse
from collections import defaultdict
from math import atan2, cos, dist, hypot, pi
from pathlib import Path
import json
import sys

from profile import vertices
from yard_scene import ALIGNMENT, BASE, add, rot, turn, near
from yard_hoist import LIFTS
from yard_path import OFFSET
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'blender'))
from tackle import tackle
from approach import PINS


class Dimensions:
    def __init__(self,key,label,position,angle,detail):
        self.key=key
        self.position=position
        self.angle=angle
        self.detail=detail
        self.n=72 if detail else 32
        self.rods=defaultdict(list)
        self.bands=defaultdict(list)
        self.boxes=defaultdict(list)

    def rod(self,mat,a,b,radius,upper=None,n=12,layer=None):
        assert radius>0 and n>=6 and dist(a,b)>0
        self.rods[layer].append((mat,a,b,radius))

    def band(self,mat,z,r,h,depth,layer,**kw):
        assert 0<depth<r and h>0
        self.bands[layer].append((z,z+h,r-depth,r,kw.get('arc')))

    def box(self,mat,centre,size,layer):
        assert min(size)>0
        self.boxes[layer].append((centre,size))

    def beam(self,mat,a,b,width,layer):
        assert width>0 and dist(a,b)>0

    def geo(self,mat,verts,faces,layer):
        for face in faces:
            assert len({verts[i] for i in face})==len(face)>=3


def cross_section(tri,z0,z1):
    """Vertices of the intersection of a triangle with a height interval."""
    for i,(x,y,z) in enumerate(tri):
        if z0<=z<=z1:
            yield x,y,z
        u,v,w=tri[i-1]
        for h in (z0,z1):
            if min(z,w)<h<max(z,w):
                f=(h-z)/(w-z)
                yield x+f*(u-x),y+f*(v-y),h


def seats(path,by_name):
    # The top lids seat on the cylinder edges. The HS and tower collars
    # wrap the cylinders. Check bounds of all triangles crossing the rim,
    # including cylinders with both end rings outside the band.
    owner={parts[-1]:by_name['SLING.'+name] for name,parts,_ in LIFTS.values()}
    extent=defaultdict(float)
    shoes=defaultdict(float)
    for id,layer,tri in vertices(path,True):
        if id not in owner:continue
        part=owner[id]
        lo,hi,bore,_,_=part.bands['rim'][0]
        if part.rods['lid']:hi=part.rods['lid'][0][1][2]
        if max(v[2] for v in tri)<lo-1.e-5 or min(v[2] for v in tri)>hi+1.e-5:continue
        for x,y,z in cross_section(tri,lo-1.e-5,hi+1.e-5):
            x-=3.92 if id=='HS.2' else 0.
            r=hypot(x,y)
            extent[id]=max(r,extent[id])
        for j,(a,b,inner,outer,arc) in enumerate(part.bands['shoe']):
            for x,y,z in cross_section(tri,a,b):
                if abs((atan2(y,x)-sum(arc)/2+pi)%(2*pi)-pi)<.20:
                    shoes[j]=max(shoes[j],hypot(x,y))
    assert len(shoes)==4
    for j,(a,b,inner,outer,arc) in enumerate(owner['ES'].bands['shoe']):
        assert abs(inner-shoes[j])<.0001,(j,inner,shoes)
    for id,part in owner.items():
        bore=part.bands['rim'][0][2]
        gap=bore-extent[id]
        sag=bore*(1-cos(pi/part.n))
        # HS cylinder and collar share the same cross section and clocking.
        if id=='HS.2':assert abs(gap)<.0001
        else:assert sag+.0001<gap<.018,(id,extent[id],bore,sag)
    print(path.name,'minimum mast gap after polygon allowance',
          round((owner['ES'].bands['rim'][0][2]*(cos(pi/owner['ES'].n))-extent['ES'])*1000,3),'mm')


def measure(assets,suffix,frames):
    def make(*args):
        return Dimensions(*args,detail=not suffix)
    rig=tackle(make,OFFSET,-BASE,lambda *args:None)
    by_name={p.key.removeprefix('HOIST.'):p for p in rig}
    assert len(by_name)==len(rig)==10
    seats(assets/('vehicle'+suffix+'.glb'),by_name)
    x,y,z,heading=ALIGNMENT.at(0)
    floor=x,y,z
    shape={p.key:add(floor,turn(heading,p.position)) for p in rig}
    wires=by_name['FALL'].rods['wire']
    assert len(wires)==16
    # Check pulleys and the cable well in the real recipe.
    block=by_name['HOOK']
    for mat,a,b,r in wires:
        def around(part,layer):
            for _,u,v,radius in part.rods[layer]:
                if min(u[0],v[0])<=a[0]<=max(u[0],v[0]):
                    if abs(abs(a[1]-u[1]-part.position[1])-radius)<1.e-8:
                        return True
            return False
        assert around(block,'sheave')
        if abs(a[1])>.9:
            assert around(by_name['DRUM1' if a[1]<0 else 'DRUM2'],'drum')
        else:
            assert any(dist(b[:2],u[:2])<1.e-9 for _,u,v,r in by_name['BRIDGE'].rods['trolley'])
        for layer in ('trolley','bridge'):
            for centre,size in by_name['BRIDGE'].boxes[layer]:
                if centre[2]-.5*size[2]>=88.26:continue
                assert any(abs(c-t)>=h*.5+r for c,h,t in zip(centre,size,a[:2])),(a,centre)
    for s in frames.values():
        y=s['yard']
        if y['segment']!=1:continue
        name,_,_=LIFTS[y['step']]
        rigging=by_name['SLING.'+name]
        poses={p['id']:p for p in y['hoist']}
        def move(part,point):
            p=poses[part.key]
            x,y,z=point
            local=turn(heading+part.angle,(x,y,z*p['stretch']))
            return add(add(shape[part.key],p['offset']),rot(p['rotation'],local))
        for _,a,b,r in wires:
            near(move(by_name['FALL'],a),move(block,a),'wire bottom')
            near(move(by_name['FALL'],b),move(by_name['BRIDGE'],(*b[:2],88.26)),'wire top')
        def pin(part,layer):
            _,a,b,r=part.rods[layer][-1]
            return move(part,tuple((u+v)*.5 for u,v in zip(a,b)))
        near(pin(rigging,'eye'),pin(block,'clevis'),'eye to hook')
        if rigging.rods['lid']:
            lens=next(v for v in y['views'] if v['label']=='Upper end')
            ex,ey,ez=lens['eye']
            tx,ty,tz=lens['aim']
            base,_,_,radius,_=rigging.bands['rim'][0]
            fraction=(base+y['delta'][2]-tz)/(ez-tz)
            if 0<=fraction<=1:
                radial=hypot(tx+fraction*(ex-tx),ty+fraction*(ey-ty))
                assert radial>radius+.08,(name,'lid on centre ray',radial,radius)
        pendants=[(u,v) for m,u,v,r in rigging.rods['pendant'] if m=='cable']
        assert len(pendants)==2
        for a,b in pendants:
            assert a[:2]==b[:2] and b[2]>a[2]
            for end in (a,b):
                assert any(dist(end,tuple((x+y)*.5 for x,y in zip(u,v)))<1.e-8
                           for _,u,v,r in rigging.rods['pin'])
    lc=by_name['SLING.LC']
    level={key:add(floor,turn(heading,p)) for key,p in PINS.items()}
    return {'pivots':shape,'level':level,'pins':[turn(lc.angle,q) for m,a,b,r in lc.rods['pendant']
                                    if m=='cable' for q in (a,b)]}


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('assets',type=Path)
    parser.add_argument('frames',type=Path)
    parser.add_argument('--output',type=Path)
    args=parser.parse_args()
    snapshots=json.loads(args.frames.read_text())
    low,high=(measure(args.assets,t,snapshots) for t in ('-low',''))
    assert low==high
    if args.output:args.output.write_text(json.dumps(high,indent=2)+'\n')
    print('Both authoring tiers agree on ten pivots and four liquid-stage pins.')
