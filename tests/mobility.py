"""Orbital restraint, handhold impulse, capture, recall and pilot handover."""
import argparse
import math
from pathlib import Path

from orbit_stick import ORBIT
from portable import PILOT, WASM, commands, equivalent, run

START = 176596
DT = .05
HEIGHT, WIDTH = .515, .62


def move(t, n, key, action=67, target=1, actor=1):
    return f'cmd {START+t} {n} {actor} {target} {action} {key}'


def tick(t):
    return f'advance {START+t} 0'


def fly(exe):
    source = ORBIT + [move(0, 5, 0), move(0, 6, 1), tick(8), tick(38), 'save', tick(120),
                      move(120, 7, 4), tick(212), move(212, 8, 5), tick(230), move(230, 9, 4),
                      tick(460), move(460, 10, 6), tick(860)]
    rows = run(exe, source)
    start, loose, push, end, coast, saved, overhead, left, glide, grip, stop, right, far, back, home = [
        item['state'] for item in rows[-15:]]
    assert start['canUnbuckle'] and not loose['canUnbuckle']
    assert set(loose['mobility']['available'])=={1,6,7,8,9}
    assert push['mobility']['available']==[5,6]
    assert start['access']['restraints']==7 and 'mobility' not in start
    for s in (loose, push, end, coast, overhead, left, glide, grip, stop, right, far, back):
        assert s['boarded'] and s['crew']==1 and s['phase']=='orbit'
        assert s['access']['zone']=='cabin' and s['access']['restraints']==6
        assert s['rate']==s['requested']==1 and not s['canCoast']
        m=s['mobility']
        assert len(m['poses'])==12 and len(m['eye'])==3
        assert m['unitKg']==85 and 0<=m['lift']<=HEIGHT and -.68<=m['hip'][0]<=.68
    assert push['mobility']['activity']=='push' and loose['mobility']['activity']=='grip'
    speed=24*8*DT*(1/85+1/(start['mass']-85))
    for s in (end,coast,glide):
        assert s['mobility']['activity']=='drift'
        assert math.isclose(s['mobility']['speed'],speed,rel_tol=1.e-11)
    assert math.isclose(math.dist(end['mobility']['hip'],coast['mobility']['hip']),speed*30*DT)
    assert saved==coast
    for s in (end,coast,overhead,glide,stop,far):
        m=s['mobility']
        # The suited design mass moves within an otherwise intact module.
        # A mass centroid correction cannot impart an orbital impulse.
        expected=[c+(b-a)*85/s['mass'] for c,a,b in zip(
            start['com'],loose['mobility']['hip'],m['hip'])]
        assert math.dist(s['com'],expected)<1.e-11 and s['inertia']!=start['inertia']
        assert math.isclose(math.hypot(*m['velocity']),m['speed'],abs_tol=1.e-12)
    assert overhead['mobility']['hip']==[-WIDTH,.03,38.193]
    assert overhead['mobility']['activity']==stop['mobility']['activity']=='grip'
    assert grip['mobility']['activity']=='catch'
    x0, x1 = (s['mobility']['hip'][0] for s in (glide,stop))
    assert -.18<x0<x1<0 and stop['mobility']['speed']==0
    assert far['mobility']['hip']==[WIDTH,.03,38.193] and far['mobility']['speed']==0
    assert back['mobility']['goal']=='seat'
    assert home['access']['restraints']==7 and home['access']['zone']=='seated' and 'mobility' not in home
    baseline = run(exe,ORBIT+[tick(860)])[-1]['state']
    for k in ('r','v','mass','q','omega','inertia','com'):
        assert home[k]==baseline[k],k
    print(f'{exe.name} impulse {speed:.6f} m/s, free drift {30*DT*speed:.6f} m, catch {x1-x0:.6f} m')
    return rows, source


def guards(exe):
    cases=[('cmd 0 1 1 1 67 0',5)] + [(s,0) for s in ORBIT]
    cases += [(move(0,5,1),5),(move(0,5,0,actor=2),6),(move(0,5,0,target=5),6),
              (move(0,5,-1),1),(move(0,5,2.5),1),(move(0,5,10),1),
              (move(0,5,0),0),(move(0,6,4),5),(move(0,6,5),5),(move(0,6,2),5),
              (move(0,6,7),0),(move(0,7,0),0),(move(0,8,1),0),(tick(22),0)]
    cases += [(move(22,9,v,a,t),5) for a,t,v in (
        (9,4,10),(26,1,1),(29,1,1),(37,1,1),(62,5,100),(63,5,1),(65,5,1),
        (66,4,START+200),(67,1,0),(67,1,1),(67,1,2),(67,1,4),(67,1,7))]
    cases += [(move(22,9,0,7,4),0),(tick(65),0),(move(22,10,5),5),
              (move(22,10,0,8,4),0),(move(22,11,5),0),(tick(50),0),
              (move(50,12,2),0),(tick(130),0),(move(130,13,7),0)]
    rows=commands(exe,cases)
    assert rows[-1]['state']['access']['restraints']==7
    for first in (move(0,5,START+200,66,4),move(0,5,1,26)):
        commands(exe,[(s,0) for s in ORBIT+[first]]+[(move(0,6,0),5)])


def handover(exe):
    rows=run(exe,ORBIT+[move(0,5,2,13),move(0,6,0),move(0,7,8),tick(280),
                       move(280,8,3,13),tick(550),move(550,9,0),move(550,10,9),
                       tick(750),move(750,11,2,11),tick(970)])
    low,queued,secure,open3,_,high,other,returned=[r['state'] for r in rows[-8:]]
    assert low['crew']==2 and low['mobility']['hip'][0]==-WIDTH and low['access']['restraints']==5
    assert queued['crew']==2 and queued['mobility']['nextCrew']==3
    assert secure['crew']==3 and secure['access']['restraints']==7 and open3['access']['restraints']==3
    assert high['mobility']['hip'][0]==WIDTH and other['role']==2
    assert returned['access']['restraints']==7 and 'mobility' not in returned
    return rows


def short_reversals(exe):
    # Grab early during the pulse, coast, or the final contact. Reverse
    # only after the grab. Include a zero-duration push on the same tick.
    lines=ORBIT+[move(0,5,0)]
    t,n=0,6
    for wait in (0,1,2,3,5,7,8,10,35,72):
        lines+=[move(t,n,1),tick(t+wait),move(t+wait,n+1,5),tick(t+wait+15)]
        t+=wait+15
        n+=2
        if wait:
            lines+=[move(t,n,2),tick(t+120)]
            n+=1
            t+=120
    rows=run(exe,lines+[move(t,n,7)])
    for r in rows:
        m=r['state'].get('mobility')
        if m:
            assert -.680001<=m['hip'][0]<=-.619999 and 37.678<=m['hip'][2]<=38.193
            assert 0<=m['speed']<.115
    assert rows[-1]['state']['access']['restraints']==7


def check(exe):
    rows, source=fly(exe)
    guards(exe)
    short_reversals(exe)
    pick=source.index('save')
    resume=run(exe,['restore '+rows[pick]['save']]+source[pick+1:]+[f'seek {START+38}','live'])
    assert resume[0]['state']==rows[pick]['state'] and resume[-3]['state']==rows[-1]['state']
    assert resume[-2]['state']['mobility']==rows[pick]['state']['mobility']
    assert resume[-1]['state']==rows[-1]['state']
    return rows+handover(exe)


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--native',type=Path,default=PILOT)
    ap.add_argument('--both',action='store_true')
    args=ap.parse_args()
    a=check(args.native)
    if args.both:
        stats={}
        equivalent(a,check(WASM),stats)
        print('native and Wasm agree',stats)
