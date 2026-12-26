"""Check original construction proxies and moving hardware from exported vertices."""
import math
from pathlib import Path
import sys
from profile import bounds, read


def close(label, measured, nominal, tolerance=1e-4):
    assert abs(measured-nominal)<tolerance,(label,measured,nominal)


def inspect(path):
    groups=read(path)
    def span(name,layer,dims):
        assert (name,layer) in groups,(path,name,layer)
        axes=bounds(groups[name,layer])
        for axis,(interval,expected) in enumerate(zip(axes,dims)):
            if expected:
                close((name,layer,axis),interval[1]-interval[0],expected)
        return axes
    span('SLP','shaft',(10,10,70))
    span('MOUNT','platform',(19.5,19.5,8.6))
    span('LPS','masts',(None,None,120))
    masts=groups['LPS','masts']
    for x in (-42,42):
        for y in (-65,36):
            tip=[p for p in masts if abs(p[0]-x)<.4 and abs(p[1]-y)<.4 and p[2]>111.39]
            assert tip,(path,x,y)
    for letter in ['l','m','u']:
        sections=groups['SLP','platform-'+letter]
        x,y,z=bounds(sections)
        assert x[0]<-25 and x[1]>25 and y[0]>8.8
    _,arm,deck=span('ARM','deck',(None,None,.146))
    close('datum',deck[1],37.53)
    close('inboard floor end',arm[1],8)
    close('lift floor',bounds(groups['LIFT','deck'])[2][1],0)
    close('landing',bounds(groups['SLP','landing'])[2][1],37.53)
    # Full ninety degree articulation in 1 degree samples. Nearest point to
    # the stack axis is checked separately at the fully withdrawn end.
    for name,sense,anchor in [('ARM',1,(0,8)),('UMB',-1,(-3.1,8.65))]:
        moving=[v for (part,_),pts in groups.items() if part==name for v in pts]
        assert moving
        a,b=anchor
        minimum=math.inf
        for degree in range(91):
            angle=math.radians(degree)*sense
            c,s=math.cos(angle),math.sin(angle)
            rad=min(math.hypot(a+(x-a)*c-(y-b)*s,b+(x-a)*s+(y-b)*c) for x,y,z in moving)
            minimum=min(minimum,rad)
        assert minimum>(2.31 if name=='ARM' else 2.05) and rad>6,(name,minimum,rad)
        print(path.name,name,'nearest %.3f m, withdrawn %.3f m'%(minimum,rad))
    print('Pad heights, twin leaves on three levels, four towers and attachment datums pass.')


if __name__=='__main__':
    for name in ('pad.glb','pad-low.glb'):
        inspect(Path(sys.argv[1])/name)
