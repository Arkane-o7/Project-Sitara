"""Check two actual GLBs against the CE20 reconstruction and interfaces."""
import json
from math import hypot
from pathlib import Path
import sys
from profile import read

def check(folder,level,n):
    parts={p['id']:p for p in json.loads((folder/'assembly.json').read_text())['parts']}
    g=read(folder/level)
    nozzle=parts['CY']['sockets']['nozzle']
    assert nozzle==[0,0,21.47]
    base=nozzle[2]
    outer=g.get(('CY','bell'),g.get(('CY','engine')))
    def ring(z):
        return sorted({round(hypot(x,y),5) for x,y,h in outer if abs(h-z)<1e-5})
    rim=ring(base)
    print(level,'exit radii m',rim)
    assert rim==[.69,.728],(level,rim)
    assert min(h for x,y,h in outer)>base-1e-5
    throat=min(hypot(x,y) for x,y,h in outer)
    assert abs((.69/throat)**2-100)<.002
    for h,r in [(0,.728),(.40,.64),(.67,.58),(.98,.49),(1.22,.395),(1.35,.337)]:
        found=ring(base+h)
        assert len(found)==2 and .007<=found[1]-found[0]<=.039 and abs(found[-1]-r)<.01,(h,found)
        for radius in found:
            vertices={(x,y) for x,y,z in outer if abs(z-base-h)<1e-5 and abs(hypot(x,y)-radius)<1e-5}
            assert len(vertices)==n,(h,radius,len(vertices))
    # Conservative axial and transverse bounds across the actual interstage.
    core=max(z for _,_,z in g['LC','tank'])
    assert base-core>.24
    joint=min(z for _,_,z in g['CY','shell'])
    assert abs(joint-23.51)<1e-5 and abs(max(z for _,_,z in g['LC','shell'])-joint)<1e-5
    internal=['bell','engine','feed','manifold','turbine','mount']
    for name in internal:
        assert g['CY',name]
    envelope=[p for layer in internal for p in g['CY',layer]]
    radius=max(hypot(x,y) for x,y,z in envelope if z<joint)
    assert radius<.94
    # Do not let feed lines or hardware outside the mount impale the tank.
    boss=min(z for _,_,z in g['CY','tank'])
    for name in internal[:-1]:
        assert max(z for x,y,z in g['CY',name])<boss,name
    plate=max(z for x,y,z in g['CY','mount'])
    assert boss-.001<plate<boss+.041
    assert max(z for x,y,z in g['CY','engine'])>=min(z for x,y,z in g['CY','mount'])
    # Auxiliary outlet, offset from the main bell and aimed aft.
    vent=parts['CY']['sockets']['turbine']
    lip={(x,y) for x,y,z in g['CY','turbine'] if abs(z-vent[2])<1e-5}
    assert len(lip)>=24
    assert min(hypot(x-vent[0],y-vent[1]) for x,y in lip)>.08
    assert max(hypot(x-vent[0],y-vent[1]) for x,y in lip)<.12
    assert min(hypot(x,y) for x,y in lip)>.40
    print(level,'throat m',round(throat,5),'core gap m',round(base-core,4),
          'swept radius below seam m',round(radius,4),'tank boss m',round(boss,4))


if __name__=='__main__':
    root=Path(sys.argv[1])
    check(root,'vehicle.glb',72)
    check(root,'vehicle-low.glb',32)
