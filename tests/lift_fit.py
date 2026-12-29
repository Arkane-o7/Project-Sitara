"""Check the G120 window arrangement and walking clearance from actual glTF faces."""
import json
from pathlib import Path
import struct
import sys
from profile import bounds, vertices


def measure(path):
    data=path.read_bytes()
    table=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
    glazing=[m for m in table['materials'] if m['name']=='finish.lift_glass']
    assert len(glazing)==1 and glazing[0].get('alphaMode')=='BLEND', 'Missing transparent lift glazing'
    alpha=glazing[0]['pbrMetallicRoughness']['baseColorFactor'][3]
    assert .05<=alpha<=.25
    glass=[]
    opaque=[]
    panels=[]
    barrier=[]
    top_panel=-float("inf")
    for part,layer,triangle in vertices(path,True):
        if part=='SLP' and layer=='well-trim':
            # The upper landing diffuser begins at 36.31 m. Include the
            # full height of the stationary wall plates and their brackets.
            top_panel=max(top_panel,*(p[2] for p in triangle))
        if part=='GATE':
            x,y,z=bounds(triangle)
            barrier.append((x,y,(z[0],z[1]+1.15)))
        if part!='LIFT':
            continue
        box=bounds(triangle)
        if layer=='glazing':
            glass.append(triangle)
        else:
            opaque.append(box)
        if layer=='panels':
            panels.append(box)
    assert 34<top_panel<36.30,('landing panel overlap',top_panel)
    # The two lights of each of the three facets are distinct solids. Measure
    # them from the inside so the optical depth isn't counted twice.
    assert len(glass)==72, (path,len(glass))
    for level,low,high in [('sill',.107,.815),('head',.945,1.722)]:
        for side in (-1,0,1):
            part=[p for tri in glass for p in tri if (p[2]> .89)==(level=='head')
                  and (0 if abs(p[0])<.58 else (-1 if p[0]<0 else 1))==side]
            assert len(part)==36, (path,side,level,len(part))
            x,y,z=bounds(part)
            bottom=.128 if side and level=='sill' else low
            assert abs(z[0]-bottom)<.001 and abs(z[1]-high)<.001
            if side:
                assert .18<x[1]-x[0]<.27 and .055<y[1]-y[0]<.16
                assert min(part,key=lambda p:p[1])[0]*side>.84
            else:
                assert abs(x[0]+x[1])<.001 and 1.04<x[1]-x[0]<1.13
                assert .007<y[1]-y[0]<.016
            for xp in [sum(x)/2,x[0]+.05,x[1]-.05]:
                for zp in [bottom+.04,sum(z)/2,high-.04]:
                    assert not any(ax<=xp<=bx and by>=12.5 and az<=zp<=bz
                                   for (ax,bx),(ay,by),(az,bz) in opaque), (path,level,xp,zp)
    # Check the entire vertical travel of the gate against fixed jambs,
    # fittings and header. Continuous vertical extrusion bounds every pose.
    assert barrier
    for sweep in barrier:
        for fixture in opaque:
            if all(a<d-1e-5 and b>c+1e-5 for (a,b),(c,d) in zip(sweep,fixture)):
                raise AssertionError(('barrier clearance',sweep,fixture))
    # Closed metal sides at knee, shoulder and eye height.
    for s in (-1,1):
        for y in (11.85,12.25,12.66,13.10):
            for z in (.36,1.24,1.64,1.91):
                assert any(1<ax*s<1.13 and ay<y<by and az<z<bz
                           for (ax,bx),(ay,by),(az,bz) in panels), (s,y,z)
    print(path.name,'six transparent apertures, gate sweep, enclosed sides, opacity %.3f'%alpha)


if __name__=='__main__':
    for name in ('pad-low.glb','pad.glb'):
        measure(Path(sys.argv[1])/name)
