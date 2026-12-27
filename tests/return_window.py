"""Time a deboost from measured orbit, query controls, replay and compare solar elevation."""
import argparse
import calendar
from datetime import datetime, timezone
import json
import math
from pathlib import Path
import subprocess

from portable import run, equivalent, ROOT, PILOT
from return_profile import launch, ARM

ORBIT = launch[:5]
INTENT = f'cmd {ARM} 5 1 1 37 1'
CONSENT = f'cmd {ARM} 6 1 1 37 3'
EPOCH = json.loads((ROOT/'missions/gaganyaan/environment.json').read_text())['fields']['epoch']['value']


def sunlight(lat, lon, when):
    # P40 NOAA fractional-year expansion, independently of the USNO vector in the core.
    now = datetime.fromtimestamp(EPOCH+when, timezone.utc)
    hour = now.hour + now.minute/60 + now.second/3600 + now.microsecond/3.6e9
    fraction = (now.timetuple().tm_yday-1+(hour-12)/24)/(365+calendar.isleap(now.year))
    a = math.tau*fraction
    c, s = math.cos, math.sin
    minutes = 229.18*(.000075+.001868*c(a)-.032077*s(a)-.014615*c(2*a)-.040849*s(2*a))
    dec = .006918-.399912*c(a)+.070257*s(a)-.006758*c(2*a)+.000907*s(2*a)-.002697*c(3*a)+.00148*s(3*a)
    angle = math.radians(hour*15+minutes/4+lon-180)
    phi = math.radians(lat)
    return math.degrees(math.asin(s(phi)*s(dec)+c(phi)*c(dec)*c(angle)))


def review(state):
    w = state['home']['window']
    plan = w['plan']
    site = plan['nominalLanding']
    assert w['pending'] and int(w['prepare'])+4800 == int(plan['at'])
    assert site['surface']=='ocean' and not site['nearShore'] and site['level']==0
    assert abs(w['when']-int(plan['at'])/20-site['afterBurn'])<1e-6
    assert 0<w['range']<w['radius'] and w['maxChange']<w['radius']
    a,b = map(math.radians,(site['latitude'],w['targetLat']))
    dl = math.radians(site['longitude']-w['targetLon'])
    distance = 2*state['radius']*math.asin(math.sqrt(math.sin((a-b)/2)**2+
                                                math.cos(a)*math.cos(b)*math.sin(dl/2)**2))
    assert abs(distance-w['range'])<1e-3
    sun = sunlight(site['latitude'],site['longitude'],w['when'])
    assert abs(sun-w['sunDeg'])<.6 and w['sunDeg']<0.
    print(f"Slot {plan['at']}. Splash {w['when']:.2f} s. Range {distance*.001:.2f} km. "
          f"Geometric sun {w['sunDeg']:.3f}°, independent estimate {sun:.3f}°.")
    return w


def selection(exe, restore):
    lines = ORBIT+[INTENT,CONSENT,'save','advance 177000 0','cmd 177000 7 1 1 37 0',
                   'cmd 177000 8 1 1 37 2','save',f'seek {ARM-1}',f'seek {ARM}','live']
    rows = run(exe,lines)
    before, proposed, booked, saved, later, cancelled, early = [r['state'] for r in rows[4:11]]
    assert before['home']['window'] is None and before['home']['canPlan']
    w = review(proposed)
    assert w['plan']['at']=='5053356' and not w['early'] and w['consent'] is None
    assert proposed['home']['canApprove'] and not booked['home']['canApprove']
    assert not booked['home']['canPlan'] and booked['home']['plan'] is None
    assert booked['home']['window']['consent']==str(ARM)
    assert saved==booked and booked['home']==later['home']
    assert proposed['recovery']['estimate'] is None
    ship = booked['recovery']['ship']
    assert ship['assigned'] and ship['start']==str(ARM) and int(ship['stop'])<int(w['plan']['at'])
    assert booked['recovery']['estimate']['epoch']==str(round(w['when']*20))
    assert later['recovery']['ship']['speed']>0
    for field in ('r','v','q','mass','habitat','steering','parts'):
        assert before[field]==proposed[field]==booked[field]
    assert cancelled['home']['window']['cancelled']=='177000'
    assert cancelled['home']['canPlan'] and not cancelled['home']['window']['pending']
    for state in (cancelled, early):
        assert not state['recovery']['ship']['assigned'] and state['recovery']['estimate'] is None
        assert state['recovery']['ship']['up']==later['recovery']['ship']['up']
        assert state['recovery']['ship']['speed']==later['recovery']['ship']['speed']
    alternate = review(early)
    assert alternate['early'] and alternate['when']<w['when'] and alternate['consent'] is None
    assert not rows[-3]['state']['home']['window']
    assert rows[-2]['state']==booked and rows[-1]['state']==early
    if restore:
        fresh=run(exe,['restore '+rows[7]['save']]+lines[8:12])
        assert fresh[0]['state']==booked and fresh[-1]['state']==early
        assert fresh[-1]['save']==rows[11]['save']
    print('Planning, explicit consent, cancellation, earlier pass and seek passed.')
    return rows


def guards(exe, restore):
    cmds = [(x,0) for x in ORBIT]
    cmds += [(f'cmd {ARM} 5 1 1 37 0',5), (f'cmd {ARM} 5 1 1 37 3',5),
             (f'cmd {ARM} 5 2 1 37 1',6), (f'cmd {ARM} 5 1 3 37 1',6),
             (f'cmd {ARM} 5 1 1 37 -1',1), (f'cmd {ARM} 5 1 1 37 1.1',1),
             (f'cmd {ARM} 5 1 1 37 4',1), (INTENT,0), (f'cmd {ARM} 6 1 1 37 2',5),
             (f'cmd {ARM} 6 1 1 29 1',5), (f'cmd {ARM} 6 1 1 21 -64',0),
             (f'cmd {ARM} 7 1 1 37 3',5), (f'cmd {ARM} 7 1 1 21 64',0),
             (f'cmd {ARM} 8 1 1 37 3',0), (f'cmd {ARM} 9 1 1 37 3',5)]
    args = ['node',Path(__file__).with_name('worker.mjs'),exe] if exe.suffix=='.mjs' else [exe]
    cmds = [('read',0),('cmd 0 1 1 1 37 1',5)]+cmds
    raw=subprocess.check_output(args,input='\n'.join(x for x,_ in cmds)+'\n',text=True,timeout=60)
    rows=[json.loads(line) for line in raw.splitlines()]
    assert len(rows)==len(cmds)
    for i,(cmd,result) in enumerate(cmds):
        assert rows[i]['result']==result,(cmd,rows[i]['message'])
        if result:
            assert rows[i]['state']==rows[i-1]['state']
    print('Pilot, power, timing, target, bounds and explicit disarm interlocks passed.')
    return rows


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--native',type=Path,default=PILOT)
    parser.add_argument('--wasm',type=Path)
    parser.add_argument('--restore',action='store_true')
    parser.add_argument('--case',choices=['selection','guards'])
    args=parser.parse_args()
    for test in (selection,guards):
        if args.case and args.case!=test.__name__:
            continue
        output=test(args.native,args.restore)
        if args.wasm:
            equivalent(output,test(args.wasm,args.restore),{})
            print(test.__name__,'native / WASM match.')
