"""Independent ENU check of an applied ground camera and component origins."""
import math
from yard_scene import rot, turn, near, add

AXES=((1,0,0),(0,1,0),(0,0,1))


def diff(a,b):return tuple(x-y for x,y in zip(a,b))
def times(a,k):return tuple(x*k for x in a)
def unit(a):return times(a,1/math.hypot(*a))
def cross(a,b):
    x,y,z=a
    i,j,k=b
    return y*k-z*j,z*i-x*k,x*j-y*i


def as_enu(value,web):
    x,y,z=value
    return (x,-z,y) if web else (y,x,z)


def orientations(q,web):
    for v in AXES:
        x,y,z=v
        basis=(x,z,-y) if web else (y,x,z)
        yield as_enu(rot(q,basis),web)


def check(s,d,pivots,web=False):
    name=d['label']
    y=s['yard']
    w,x,i,j=s['site']
    inv=w,-x,-i,-j
    origin=rot(inv,diff(s['origin'],s['r']))
    scale=1. if web else .01
    def at(p):return times(as_enu(p,web),scale)
    def local(p):return rot(inv,rot(s['q'],p))
    lens=y['views'][d['lens']]
    eye=local(diff(lens['eye'],s['com']))
    forward=unit(local(diff(lens['aim'],lens['eye'])))
    right=unit(cross(forward,local(AXES[2])))
    normal=unit(cross(right,forward))
    a,b=map(math.radians,(d['pan'],d['tilt']))
    pan=add(times(forward,math.cos(a)),times(right,math.sin(a)))
    direction=add(times(pan,math.cos(b)),times(normal,math.sin(b)))
    near(at(d['eye']),eye,name+' eye',.0001)
    near(as_enu(d['forward'],web),direction,name+' aim',.000002)
    aspect=d['width']/d['height']
    vertical=max(12,min(99,lens['vertical']*d['zoom']*max(1,min(1.42,.82/aspect))))
    horizontal=2*math.degrees(math.atan(aspect*math.tan(math.radians(vertical)/2)))
    assert abs(d['horizontal']-horizontal)<.00002,(name,d['horizontal'],horizontal)
    near([d['shiftX'],d['shiftY']],[0,-.174] if aspect<.82 else [.124,0],name+' shift',1.e-6)
    fields={'poses','platforms','hoist'}
    active={p['id'] for k in fields for p in y.get(k,[])}
    assert set(d['rig'])==active,(name,active^set(d['rig']))
    worst=0.
    for group in fields:
        for p in y.get(group,[]):
            key=p['id']
            q=p['rotation']
            m=d['rig'][key]
            assert m['visible'],(name,key)
            pivot=pivots[key]
            if group=='poses':pivot=rot(q,pivot)
            lever=add(pivot,p.get('offset',(0,0,0)))
            expected=add(origin,turn(s['railYaw'],lever))
            near(at(m['at']),expected,name+' '+key,.0001)
            worst=max(worst,math.dist(at(m['at']),expected))
            stretch=p.get('stretch',1)
            near(m['scale'],(1,stretch,1) if web else (1,1,stretch),key+' scale',1.e-6)
            for axis,direction in zip(AXES,orientations(m['q'],web)):
                if key=='T0':
                    # Coupling folds about local east before changing track heading.
                    x,t,h=axis
                    r=math.radians(-118*s['plug'])
                    axis=x,math.cos(r)*t-math.sin(r)*h,math.sin(r)*t+math.cos(r)*h
                near(direction,turn(s['railYaw'],rot(q,axis)),name+' '+key+' axes',1.e-6)
    return len(active),worst
