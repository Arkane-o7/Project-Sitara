"""Run the real daylight exercise. Audit moving visual anchors at display time."""
from pathlib import Path
import json
import math
import sys
from mission import connection

TICKS=[246000,246479,246590,248500,249330,249685,249687,249726,249816,250077,
       250203,250220,250305,250600,256000,270500,272381,272382,272598,
       273800,274550,275050,275690,275736,275916,276095,276096,278000,280760,280841,280948,280968,280988,
        281125,281200,281228,281288,281348,281420,281488,281688,281788,281988,282288,282488]
INPUTS=[(246000,11,7),(246479,41,1),(249687,41,5),(250305,41,6),(272382,46,1),
        (272598,46,2),(275736,46,4),(275736,46,5),(276096,46,6),(280841,47,1),
        (280948,47,2),(280988,47,4),(281488,47,3),(281988,47,5)]


def daytime(pilot):
    with connection(pilot) as send:
        send("prepare 6")
        send("work 245999")
        state=send("adopt")["state"]
        orders=iter(INPUTS)
        cmd=next(orders)
        for tick in TICKS:
            while cmd and cmd[0]<=tick:
                t,action,value=cmd
                if t!=int(state["tick"]):state=send(f"advance {t} 0")["state"]
                actor=state["role"]
                target=3 if action==11 else 6
                state=send(f"cmd {t} {state['sequence']+1} {actor} {target} {action} {value}")["state"]
                cmd=next(orders,None)
            if tick!=int(state["tick"]):state=send(f"advance {tick} 0")["state"]
            assert int(state["tick"])==tick
            yield state


def dot(a,b):
    return sum(x*y for x,y in zip(a,b))


def eci(s,xyz):
    a=s["rotation"]
    x,y,z=xyz
    return [x*math.cos(a)-y*math.sin(a),x*math.sin(a)+y*math.cos(a),z]


def relative(p,origin):
    a,b,c=(x-y for x,y in zip(p,origin['r']))
    w,x,y,z=origin['q']
    tx,ty,tz=2*(z*b-y*c),2*(x*c-z*a),2*(y*a-x*b)
    return [a+w*tx-y*tz+z*ty,b+w*ty-z*tx+x*tz,c+w*tz-x*ty+y*tx]


def dock(s,poses):
    r=s['recovery']
    well=r['well']
    view=r['view']
    ship=poses['REC.Ship']
    assert math.dist(ship['r'],[v*s['radius'] for v in eci(s,r['ship']['up'])])<1e-5
    gate=poses['REC.Gate']
    assert math.dist(relative(gate['r'],ship),[0,0,-1.65])<1e-5
    assert abs(dot(ship['q'],gate['q'])-math.cos((1.-well['gate'])*math.pi/4))<1e-6
    bed=poses['REC.Bed']
    assert math.dist(relative(bed['r'],ship),[0,26,-.85-well['support']/1500000.])<1e-5
    if well['start'] is None:
        if view['shot']:assert view['shot']['subject']=='boat'
        return
    if 'REC.Landing' in poses:
        landing=poses['REC.Landing']
        assert abs(relative(landing['r'],ship)[2]+1.65)<1e-5
        for i in range(1,4):
            chair=poses['REC.Chair'+str(i)]
            back=poses['REC.Back'+str(i)]
            assert chair['q']==landing['q'] and chair['r']==back['r']
            x,y,z=relative(chair['r'],landing)
            assert abs(z-2.027)<1.e-5 and 2.63999<=y<=4.42001
            # Cross-track outside the attendants. Only the bays permit
            # travel away from this line on an outboard station.
            if abs(y-3.6)>.00001:
                assert min(abs(x),abs(x-(i-2)*1.088))<1.e-5
            if well['dry'] is not None:
                who=r['egress']['crew'][i-1]
                if who['activity'] in ('receiving','aboard'):
                    assert math.dist([x,y],who['position'][:2])<1.e-5
                    assert math.dist(relative(poses['REC.Suit'+str(i)]['r'],chair),[0,0,0])<.008
    if well['dry'] is not None:
        assert view['shot']['subject']=='egress'
        assert all('REC.'+part+str(i) in poses for i in range(1,4) for part in ('Suit','Thigh','Boot'))
        for i in range(1,4):
            hip=poses['REC.Suit'+str(i)]['r']
            leg=poses['REC.Thigh'+str(i)]
            knee=poses['REC.Boot'+str(i)]['r']
            assert hip==leg['r']
            assert math.dist(relative(knee,leg),[0,-.412,0])<1.e-5
    else:
        assert view['shot']['subject'] in ('well','gate')
    # The monitored position in ENU is measured at solver time.
    # The displayed origin and mooring eyes use the current display epoch.
    x,y,z=well['local']
    assert math.dist(relative(s['r'],ship),[-x,-y,z])<.20
    winches=[(0,47.7064,.50),(7.27,1.4,.55),(-7.27,1.4,.55),
             (7.27,42.7064,.60),(-7.27,42.7064,.60)]
    for i,line in enumerate(view['lines']):
        assert math.dist(relative(line['eye'],ship),winches[i])<1e-5


def check(s):
    r=s["recovery"]
    view=r["view"]
    poses={p["id"]:p for p in view["poses"]}
    dock(s,poses)
    b=r["boat"]["motion"]
    t=r["tow"]
    assert ("REC.Boat" in poses)==bool(b)
    for pose in poses.values():
        assert abs(dot(pose["q"],pose["q"])-1)<1e-8
    if b:
        assert ("REC.Swimmer" in poses)==(t["inWater"]>0)
        assert ("REC.Diver" in poses)==(t["inWater"]==0)
        hull=poses["REC.Boat"]
        w,x,y,z=hull["q"]
        up=[2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]
        bow=[2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)]
        a=math.radians(b["trimDeg"])
        assert math.dist([u*math.cos(a)+f*math.sin(a) for u,f in zip(up,bow)],eci(s,b["normal"]))<1e-7
        if b["surge"]>8.:
            assert 2.8<b["trimDeg"]<4.1 and b["heave"]>.04
        if b["surge"]<1.5:
            assert b["trimDeg"]==0 and b["heave"]==0
        world_eye=[v*(s["radius"]+b["level"]+b["heave"]+.48) for v in eci(s,b["up"])]
        assert math.dist([v+.48*a for v,a in zip(hull["r"],up)],world_eye)<1e-5
        if "REC.Swimmer" in poses:
            swim=poses["REC.Swimmer"]
            assert abs(math.dist(swim["r"],[0,0,0])-s["radius"])<2.
    lines=view["lines"]
    if t["underway"] and not t["transferred"] and not t["parted"]:
        assert len(lines)==1
        assert math.dist(lines[0]["eye"],world_eye)<1e-5
    else:
        assert len(lines)==len(r["well"]["lines"])
    for line in lines:
        # Collet slides around the actual 1.94 m collar. A stale inertial
        # position is off by about 23 m at these latitudes.
        x,y,z=(a-b for a,b in zip(line["bridle"],s["r"]))
        w,i,j,k=s["q"]
        zbody=z*(1-2*(i*i+j*j))+2*x*(i*k+w*j)+2*y*(j*k-w*i)
        assert abs(math.sqrt(x*x+y*y+z*z-zbody*zbody)-1.94)<1e-5
        assert abs(zbody+s["com"][2]-37.434)<1e-5
    assert len(lines)<=5


if __name__=="__main__":
    pilot=Path(sys.argv[1])
    n=0
    prior=None
    for n,frame in enumerate(daytime(pilot),1):
        check(frame)
        shot=frame["recovery"]["view"]["shot"]
        if shot and prior and prior['subject']==shot['subject']:
            assert dot(shot["direction"],prior['direction'])>.3, frame["tick"]
        prior=shot
    assert frame["phase"]=="recovered" and n==len(TICKS)
    print(n,"recovery poses and line epochs passed")
