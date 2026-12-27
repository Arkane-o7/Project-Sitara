"""Audit the ship channel, rotating sill, winch sockets and seating ring."""
from pathlib import Path
import math
import json
import sys
from profile import read,bounds

ROOT=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'build/assets'
fields={}
for file in ['recovery','well','water']:
    fields.update({name:row['value'] for name,row in json.loads(
        (ROOT/'missions/gaganyaan'/f'{file}.json').read_bytes())['fields'].items()})
parts={p['id']:p for p in json.loads((out/'recovery.json').read_bytes())['parts']}
assert {'REC.Ship','REC.Gate','REC.Bed'}<=parts.keys(),parts.keys()
length,limit,draft=fields['ship_scale']
beam=fields['well_beam']
depth=fields['well_depth']
inside,width,clearance=fields['well_scale']
fixture,margin,inset,front=fields['well_lane']
support=fields['well_fixture'][0]-depth
wall=width/2
lead=wall-.35
assert parts['REC.Gate']['sockets']['hinge']==[0,0,0]
slots=parts['REC.Ship']['sockets']
assert slots['sill']==[0,0,-depth]
for i,pos in enumerate([(0,inside-front,.5),(lead,inset,.55),(-lead,inset,.55),
                        (lead,inside-front-5,.6),(-lead,inside-front-5,.6)]):
    assert math.dist(slots[f'winch{i}'],pos)<1.e-5
for quality in ('','-low'):
    file=out/('recovery'+quality+'.glb')
    data=read(file)
    shell=[p for (part,_),group in data.items() if part=='REC.Ship' for p in group]
    x,y,z=bounds(shell)
    assert abs((x[1]-x[0])-beam)<.01 and x[1]-x[0]<limit,x
    assert abs((y[1]-y[0])-length)<.01 and abs(y[0])<.005,y
    assert abs(z[0]+draft)<.005,z
    well=bounds(data['REC.Ship','basin'])
    assert abs(well[0][1]-wall)<.001 and abs(well[1][1]-inside)<.001 and abs(well[2][1]+depth)<.001
    assert abs(bounds(data['REC.Ship','overhead'])[2][0]+depth-clearance)<.001
    pads=data['REC.Bed','contacts']
    assert abs(max(z for x,y,z in pads))<.0001
    assert min(math.hypot(x,y) for x,y,z in pads)<fields['hull_r'][4]<max(math.hypot(x,y) for x,y,z in pads)
    # Between the entrance and the fixture reserve the full simulated
    # travel corridor. No superstructure may intrude across the keel.
    for (part,layer),vs in data.items():
        if part!='REC.Ship' or layer in ('trestle',): continue
        bad=[v for v in vs if abs(v[0])<wall-.72 and .001<v[1]<fixture+margin and
             .001-depth<v[2]<clearance-depth-.001]
        assert not bad,(layer,bad[:2])
    door=[p for (part,_),vs in data.items() if part=='REC.Gate' for p in vs]
    gate=bounds(door)
    assert width-.3<gate[0][1]-gate[0][0]<=width
    assert 4.92<gate[2][1]<clearance
    for deg in range(91):
        s,c=math.sin(math.radians(deg)),math.cos(math.radians(deg))
        for x,y,z in door:
            f=c*y-s*z
            h=c*z+s*y-depth
            assert abs(x)<=wall and h<clearance-depth
            assert f<.02 or h>=-depth
    print(file.name,'hull',
          (round(2*max(p[0] for p in shell),4),round(max(p[1] for p in shell),4)),
          'm. Well floor and roof, five eyes and 91 gate angles passed.')
