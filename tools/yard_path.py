"""Authoring coordinates for both SLP approaches. See research/pad.md.

X points along the last straight, Y to the side with the service tower.
Z=0 is the vehicle deck. The comparison in tests/rollout.py uses a separate
implementation in the simulator, where the datum is east, north and up.
"""
from pathlib import Path
from math import cos, sin, radians, ceil
import json

ROOT=Path(__file__).resolve().parents[1]
def inputs(name):
    fields=json.loads((ROOT/'missions/gaganyaan'/(name+'.json')).read_text())['fields']
    return {k:v['value'] for k,v in fields.items()}

GROUND=inputs('ground')
BASE=-GROUND['pedestal_height']
PAIR,GAUGE=GROUND['rail_pair']
WIDTH,DEPTH,HEIGHT,DOOR,OFFSET=GROUND['svab_body']
# The near roof and another roof 300 m beyond share the same corridor.
# R01 / R12 agree with the near candidate. Working centre sits on the
# straight line. The further bright roof remains an unassigned reservation.
ORIGINAL=(-946.3,0.)
ANNEX=(-1246.,-11.6)


class PathGeometry:
    def __init__(self):
        self.install=radians(inputs('environment')['rail_yaw'])
        straight,turn,length,tail,branch,external,inside=GROUND['rail_segments']
        self.r=GROUND['rail_radius']
        self.rise=GROUND['rail_grade']
        self.level=GROUND['rail_level']
        self.tail=tail
        self.inside=inside
        self.external=external
        self.exit=straight
        self.bound=straight+turn
        self.point=self.bound+length-tail
        self.outward=external+DOOR
        self.split=self.outward+branch
        self.reverse=self.split+GROUND['rail_stop']
        self.distance=self.reverse+GROUND['rail_stop']+self.point
        self.line=turn/self.r
        self.hall=self.line+branch/self.r
        self.x=-straight-self.r*sin(self.line)
        self.y=self.r*(cos(self.line)-1)
        self.fork=self.x-(length-tail)*cos(self.line),self.y-(length-tail)*sin(self.line)

    def origin(self):
        return self.wheel(0, DEPTH*.5-DOOR)

    def approach(self, remaining):
        """Return x, y, rail top and heading, heading toward SLP."""
        if remaining <= self.exit:
            return -remaining,0.,BASE,0.
        if remaining < self.bound:
            a=(remaining-self.exit)/self.r
            return -self.exit-self.r*sin(a),self.r*(cos(a)-1),BASE,a
        s=remaining-self.bound
        t=min(1.,s/(self.point-self.level-self.bound))
        # Integrate the symmetric slope. It rises smoothly from zero in
        # the first fifth, stays uniform, then mirrors into the flat crossing.
        edge=min(t,1.-t)
        if edge<.2:
            a=5.*edge
            f=.25*a**3*(1.-.5*a)
        else:
            f=(edge-.1)/.8
        z=BASE-self.rise*(f if t<=.5 else 1.-f)
        return self.x-s*cos(self.line),self.y-s*sin(self.line),z,self.line

    def branch(self, s):
        """Positive distance into the bay, measured from the branch point."""
        fx,fy=self.fork
        if s<0:
            return fx+s*cos(self.line),fy+s*sin(self.line),BASE-self.rise,self.line
        entry=self.split-self.outward
        a=self.line+min(s,entry)/self.r
        d=max(s-entry,0.)
        return (fx+self.r*(sin(a)-sin(self.line))+d*cos(a),
                fy+self.r*(cos(self.line)-cos(a))+d*sin(a), BASE-self.rise,a)

    def at(self, s):
        if s<=self.reverse:
            return self.branch(self.split-s)
        return self.approach(self.distance-s)

    def wheel(self, s, d):
        if s<=self.reverse:
            return self.branch(self.split-s+d)
        return self.approach(self.distance-s-d)

    def lines(self, interval=3.):
        """Include the knots and both full tail extents in the asset."""
        def sample(fn, stations):
            result=[fn(stations[0])]
            for a,b in zip(stations,stations[1:]):
                count=ceil((b-a)/interval)
                for i in range(1,count+1):
                    result.append(fn(a+(b-a)*i/count))
            return result
        main=sample(self.approach,[-18.,0.,self.exit,self.bound,self.point-self.level,self.point,self.point+self.tail])
        spur=sample(self.branch,[0.,self.split-self.outward,self.split-DOOR,
                                 self.split,self.split-DOOR+self.inside])
        legacy=sample(lambda d:(-d,0.,BASE,0.),[self.exit,-ORIGINAL[0]+30.,-ANNEX[0]+30.])
        # Mesh strips are always ordered in the direction of +X at the pad.
        return main[::-1],spur,legacy[::-1]


ALIGNMENT=PathGeometry()


def absolute(x,y):
    c,s=cos(ALIGNMENT.install),sin(ALIGNMENT.install)
    return x*c-y*s,y*c+x*s


def local(e,n):
    c,s=cos(ALIGNMENT.install),sin(ALIGNMENT.install)
    return e*c+n*s,n*c-e*s

class Reservation:
    """Keep the transport corridors out of raw surface clutter.

    Distance is conservative for vegetation, where a patch radius is added
    separately. Grade the DEM locally for the twin lines. Face heights are
    rechecked on the actual exported grids, including each curved section.
    """
    def __init__(self):
        self.cells={}
        self.step=48
        for line in ALIGNMENT.lines(4.):
            for x,y,h,_ in line:
                cell=int(x//self.step),int(y//self.step)
                self.cells.setdefault(cell,[]).append((x,y,h))
        x,y,z,a=ALIGNMENT.origin()
        self.yards=[(x-sin(a)*OFFSET,y+cos(a)*OFFSET,z,cos(a),sin(a),DEPTH/2,WIDTH/2+12),
                    (*ORIGINAL,BASE,1.,0.,36.,32.),
                    (*ANNEX,BASE,1.,0.,36.,32.)]

    def nearest(self, x, y):
        if x>245 or x<-1450 or abs(y)>1100:
            return 150.,BASE
        best=150.**2
        h=BASE
        cell=self.step
        i,j=int(x//cell),int(y//cell)
        for u in range(i-2,i+3):
            for v in range(j-2,j+3):
                for cx,cy,ch in self.cells.get((u,v),()):
                    d=(cx-x)**2+(cy-y)**2
                    if d<best:
                        best,h=d,ch
        for cx,cy,ch,c,s,l,w in self.yards:
            dx,dy=x-cx,y-cy
            d=max(0.,abs(c*dx+s*dy)-l)**2+max(0.,abs(c*dy-s*dx)-w)**2
            if d<best:
                best,h=d,ch
        return best**.5,h

    def elevation(self, east, north, natural):
        d,h=self.nearest(*local(east,north))
        if d>=79.:
            return natural
        blend=max(0.,(d-39.)/40.)
        return h-.16+(natural-h+.16)*blend**2*(3-2*blend)
