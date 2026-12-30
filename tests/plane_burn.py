"""Change the orbital pole with a real, settled vehicle and replay the burn."""
import argparse
import math
from pathlib import Path
from manoeuvre import AT, ORBIT, THRUST_N, EXHAUST
from orbit_stick import fuel
from portable import PILOT, WASM, commands, equivalent, run

def turn(seconds, tick=AT):
    mode = 7 if seconds>0 else 8
    return ORBIT+[f'cmd 176596 5 1 1 26 {mode}', f'advance {tick} 0']

def fire(seconds, order=6, tick=AT):
    return f'cmd {tick} {order} 1 5 65 {seconds}'

def cross(u,v):
    return tuple(u[i-2]*v[i-1]-u[i-1]*v[i-2] for i in range(3))

def pole(state):
    h=cross(state['r'],state['v'])
    n=math.hypot(*h)
    return tuple(x/n for x in h)

def separation(u,v):
    return math.atan2(math.hypot(*cross(u,v)),math.fsum(x*y for x,y in zip(u,v)))

def check(exe, seconds, tick=AT):
    stop=tick+20*abs(seconds)
    rows=run(exe,turn(seconds,tick)+['save',f'plane {seconds}','save',fire(seconds,6,tick),
        f'advance {tick+10} 0','save',f'advance {stop} 0','log'])
    before,read,after,start,_,save,cut,end=rows[-8:]
    assert before['save']==after['save'] and before['state']==read['state']==after['state']
    s,preview=read['state'],read['preview']
    direction='normal' if seconds>0 else 'antinormal'
    assert s['steering']['mode']==direction and s['steering']['locked'] and preview['gate']=='ready'
    assert preview['seconds']==seconds and preview['tick']==str(tick)
    p=preview['plane']
    assert p['tilt']>0 and fuel(s)>preview['mainKg']+preview['reserveKg']>preview['returnKg']>0
    assert preview['path'][0]==abs(seconds) and len(preview['path'])>700
    normal=pole(preview)
    assert abs(p['inclination']-math.atan2(math.hypot(*normal[:2]),normal[2]))<1e-11
    assert abs(p['inclination']-p['coast'])<=p['tilt']+1e-12
    a=start['state']['manoeuvre']
    assert a['running'] and a['plane']['actualTilt'] is None
    assert a['plane']['currentTilt']==0
    assert 0<save['state']['manoeuvre']['plane']['currentTilt']<p['tilt']
    assert save['state']['rate']==1 and save['state']['manoeuvre']['running']
    current=cut['state']
    a=current['manoeuvre']
    assert a['stop']==str(stop) and a['reason']=='complete' and not a['running']
    assert abs(a['mainKg']-abs(seconds)*THRUST_N/EXHAUST)<1e-8
    assert a['dv']>0 and a['jetKg']>=0
    assert math.isclose(fuel(s)-fuel(current),a['mainKg']+a['jetKg'],abs_tol=1e-8)
    assert math.isclose(s['mass']-current['mass'],a['mainKg']+a['jetKg'],abs_tol=1e-8)
    assert end['state']==current and current['home']['canPlan']
    assert {key:a['plane'][key] for key in p}==p
    actual=a['plane']
    assert abs(actual['actualInclination']-current['inclination'])<1e-12
    assert abs(actual['actualCoast']-p['coast'])<1e-12
    assert abs(actual['actualTilt']-p['tilt'])<1e-6
    assert separation(pole(preview),pole(current))<1e-6
    assert math.dist(preview['r'],current['r'])<5 and math.dist(preview['v'],current['v'])<.05
    assert sum(e['kind']=='plane-ignition' for row in rows for e in row['events'])==1
    assert sum(e['kind']=='orbit-cutoff' for row in rows for e in row['events'])==1
    print(direction,seconds,stop,'tilt deg',math.degrees(actual['actualTilt']),
          'inclination change deg',math.degrees(actual['actualInclination']-actual['actualCoast']),
          'velocity error m/s',math.dist(preview['v'],current['v']))
    return rows

def interlocks(exe):
    setup=[('plane 30',5),('cmd 0 1 1 5 65 30',5)]
    setup+=[(c,0) for c in ORBIT]
    setup+=[('cmd 176596 5 1 1 26 6',1),('cmd 176596 5 1 1 26 9',1),
            (fire(20,5,176596),5),('cmd 176596 5 1 1 26 7',0),
            (fire(20,6,176596),5),(f'advance {AT} 0',0)]
    guards=[('plane 0',1),('plane -121',5),('plane 1.5',1),(fire(0),5),(fire(121),1),
            (fire(.5),1),(fire(-60),5),(f'cmd {AT} 6 1 5 63 60',5),
            (f'cmd {AT} 6 2 5 65 60',6),(f'cmd {AT} 6 1 1 65 60',6),
            (fire(60),0),('plane 60',0),(fire(30,7),5),
            (f'cmd {AT} 7 1 1 26 8',5),(f'cmd {AT} 7 1 1 29 1',5),
            (f'advance {AT+25} 0',0),(f'cmd {AT+25} 7 1 4 7 0',0),
            (fire(0,8,AT+25),5),(f'advance {AT+200} 0',0),
            (f'cmd {AT+25} 8 1 4 8 0',0),(fire(0,9,AT+25),0),(fire(0,10,AT+25),5)]
    rows=commands(exe,setup+guards)
    a=rows[-1]['state']['manoeuvre']
    assert a['reason']=='pilot' and a['stop']==str(AT+25)
    assert 0<a['plane']['actualTilt']<a['plane']['tilt']/20
    assert a['plane']['actualCoast']!=a['plane']['coast']
    assert not rows[-1]['state']['firing']
    # A long burn planned near the opposite side of the orbit has the
    # opposite effect on inclination, even for the same thrust direction.
    preview=run(exe,turn(60)+['plane 60',f'advance {AT+55500} 0','plane 60'])
    p,q=[r['preview']['plane'] for r in preview[-3::2]]
    assert p['inclination']>p['coast'] and q['inclination']<q['coast']
    assert abs(p['tilt']-q['tilt'])<.0001
    print('Plane locks, pause, manual cutoff and sign reversal passed')
    return rows+preview

def replay(exe,rows,stats):
    mid=rows[-3]
    stop=int(rows[-1]['state']['tick'])
    trial=run(exe,['restore '+mid['save'],f'advance {stop} 0',f'seek {AT+10}','live',
                   f'branch {AT+10} 9',fire(0,7,AT+10),f'advance {stop} 0'])
    for i,source in enumerate((mid,rows[-1],mid,rows[-1])):
        equivalent(trial[i]['state'],source['state'],stats)
    branch=trial[-1]['state']
    assert branch['branch']==9 and fuel(branch)>fuel(rows[-1]['state'])
    assert branch['manoeuvre']['plane']['actualTilt']==mid['state']['manoeuvre']['plane']['currentTilt']
    assert branch['manoeuvre']['reason']=='pilot' and branch['manoeuvre']['stop']==str(AT+10)
    assert math.dist(branch['r'],rows[-1]['state']['r'])>100
    print('Plane mid-burn restore, rewind and early cut branch passed')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--native',type=Path,default=PILOT)
    parser.add_argument('--peer',action='store_true')
    args=parser.parse_args()
    stats={}
    for n in (60,-60,1,-120,120):
        rows=check(args.native,n)
        if n==60: replay(args.native,rows,stats)
        if args.peer:
            web=check(WASM,n)
            equivalent(rows,web,stats)
            if n==60:
                replay(WASM,rows,stats)
                replay(args.native,web,stats)
    guards=interlocks(args.native)
    if args.peer:
        equivalent(guards,interlocks(WASM),stats)
        print('Native and WebAssembly agree',stats)
