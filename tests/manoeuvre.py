"""Finite service burns in a qualified orbit. No state injection."""
import argparse
import math
from pathlib import Path
from orbit_stick import ORBIT, THRUST, fuel
from portable import PILOT, WASM, commands, equivalent, run

AT = 180596
THRUST_N = THRUST['service_thrust']['value']
EXHAUST = 9.80665*THRUST['service_isp']['value']


def track(duration):
    mode = 2 if duration>0 else 5
    return ORBIT+[f'cmd 176596 5 1 1 26 {mode}', f'advance {AT} 0']


def burn(n, order=6, tick=AT):
    return f'cmd {tick} {order} 1 5 63 {n}'


def trial(exe, duration):
    end = AT+20*abs(duration)
    rows = run(exe, track(duration)+['save', f'manoeuvre {duration}', 'save',
        burn(duration), f'advance {AT+10} 0', 'save', f'advance {end-1} 0',
        f'advance {end} 0', f'advance {end+20} 0'])
    before, read, saved, lit, active, saved2, last, done, cooled = rows[-9:]
    assert before['save']==saved['save'] and before['state']==read['state']==saved['state']
    forecast, initial = read['preview'], before['state']
    assert forecast['gate']=='ready' and forecast['seconds']==duration
    assert forecast['tick']==initial['tick'] and forecast['events']==initial['events']
    assert forecast['model']==initial['model']
    assert forecast['path'][0]==abs(duration) and len(forecast['path'])>7*100
    assert forecast['reserveKg']+forecast['mainKg']<fuel(initial)
    assert forecast['reserveKg']>forecast['returnKg']>0
    for row in (lit, active, last):
        s = row['state']
        assert s['phase']=='orbit' and s['rate']==1 and s['steering']['locked']
        assert s['thrust']==THRUST_N and s['firing']
        assert s['manoeuvre']['running'] and not s['home']['canPlan']
    assert lit['state']['r']==initial['r'] and lit['state']['v']==initial['v']
    assert active['state']==saved2['state']
    s = done['state']
    a = s['manoeuvre']
    assert not a['running'] and a['reason']=='complete' and not s['firing']
    assert s['home']['canPlan'] and s['phase']=='orbit' and not cooled['state']['thrust']
    assert a['start']==str(AT) and a['stop']==str(end) and a['seconds']==duration
    assert math.isclose(fuel(initial)-fuel(s),a['mainKg']+a['jetKg'],abs_tol=1e-8)
    assert math.isclose(initial['mass']-s['mass'],a['mainKg']+a['jetKg'],abs_tol=1e-8)
    assert math.isclose(a['mainKg'],abs(duration)*THRUST_N/EXHAUST,abs_tol=1e-9)
    assert math.isclose(a['mainKg'],forecast['mainKg'],abs_tol=1e-9)
    assert math.isclose(a['jetKg'],s['steering']['spentKg']-initial['steering']['spentKg'],abs_tol=1e-9)
    assert abs(forecast['dv']-EXHAUST*math.log(initial['mass']/(initial['mass']-a['mainKg'])))<1e-8
    assert 0<=a['dv']-forecast['dv']+.000001<.02
    for field in ('perigee','apogee'):
        assert a['actual'+field.title()]==s[field] and a[field]==forecast[field]
        assert a==cooled['state']['manoeuvre']
        assert abs(s[field]-forecast[field])<5, (duration, field, s[field]-forecast[field])
    change = s['perigee']+s['apogee']-forecast['coastPerigee']-forecast['coastApogee']
    assert math.copysign(1,change)==math.copysign(1,duration)
    assert math.dist(forecast['r'],s['r'])<5 and math.dist(forecast['v'],s['v'])<.05
    print(duration,round(a['dv'],5),'m/s',round(a['mainKg'],4),'+',round(a['jetKg'],4),'kg',
          'error m', *(round(s[k]-forecast[k],3) for k in ('apogee','perigee')))
    return rows


def interlocks(exe):
    # The selected duration alone must never steer the module or ignite
    # a bank which is already firing. Rejections leave the snapshot alone.
    setup = [('manoeuvre 10',5), ('cmd 0 1 1 5 63 5',5)]
    setup += [(c,0) for c in ORBIT]+[('manoeuvre 60',0), ('manoeuvre -60',0),
             (burn(60,5,176596),5), ('cmd 176596 5 1 1 26 2',0),
             ('manoeuvre 60',0), (burn(60,6,176596),5), (f'advance {AT} 0',0)]
    trials = setup+[
        ('manoeuvre 0',1), ('manoeuvre 121',5), ('manoeuvre -121',5),
        (burn(.5),1), (burn(121),1), (burn(-121),1), (burn(-60),5), (burn(0),5),
        (f'cmd {AT} 6 2 5 63 60',6), (f'cmd {AT} 6 1 1 63 60',6),
        (burn(60),0), ('manoeuvre -30',0), (burn(60,7),5),
        (f'cmd {AT} 7 1 1 26 0',5), (f'cmd {AT} 7 1 1 29 1',5),
        (f'cmd {AT} 7 1 1 37 2',5), (f'cmd {AT} 7 1 5 62 1',5),
        (f'advance {AT+40} 0',0), (f'cmd {AT+40} 7 1 4 7 0',0),
        (burn(0,8,AT+40),5), (f'advance {AT+70} 0',0), (f'cmd {AT+40} 8 1 4 8 0',0),
        (burn(0,9,AT+40),0), (burn(0,10,AT+40),5), (f'advance {AT+120} 0',0)]
    rows=commands(exe,trials)
    assert [r['preview']['gate'] for r in rows if 'preview' in r]==['point','point','settle','burning']
    assert rows[-5]['state']['paused'] and rows[-5]['state']['tick']==str(AT+40)
    final=rows[-1]['state']
    a=final['manoeuvre']
    assert not final['firing'] and not a['running'] and a['reason']=='pilot'
    assert a['stop']==str(AT+40) and math.isclose(a['mainKg'],2*THRUST_N/EXHAUST)
    assert sum(e['kind']=='orbit-cutoff' for r in rows for e in r['events'])==1
    for reason,cmd in [('power','1 1 21 -64'), ('handover','1 4 11 2')]:
        more=run(exe,track(60)+[burn(60), f'advance {AT+45} 0',
                 f'cmd {AT+45} 7 {cmd}', f'advance {AT+150} 0'])
        a=more[-2]['state']['manoeuvre']
        assert a['stop']==str(AT+45) and a['reason']==reason and not a['running']
        assert not more[-2]['state']['thrust'] and not more[-1]['state']['firing']
        assert a==more[-1]['state']['manoeuvre']
        rows+=more
    ret=commands(exe,[(c,0) for c in track(-60)]+[(f'cmd {AT} 6 1 1 29 1',0),
                  ('manoeuvre -60',0),(burn(-60,7),5)])
    assert ret[-2]['preview']['gate']=='return'
    print('Phase, values, role, target, alignment, authority, pause, cutoff, power and return interlocks passed.')
    return rows+ret


def restore(exe, rows, stats):
    mid=rows[-4]
    end=int(rows[-2]['state']['tick'])
    path=['restore '+mid['save'],f'advance {end-1} 0',f'advance {end} 0',
          f'advance {end+20} 0',f'seek {AT+10}','live',f'branch {AT+10} 7',burn(0,7,AT+10),
          f'advance {end} 0']
    replay=run(exe,path)
    equivalent(replay[0]['state'],mid['state'],stats)
    equivalent(replay[1:4],rows[-3:],stats)
    equivalent(replay[4]['state'],mid['state'],stats)
    equivalent(replay[5]['state'],rows[-1]['state'],stats)
    actual=replay[-1]['state']
    assert actual['manoeuvre']['stop']==str(AT+10) and actual['manoeuvre']['reason']=='pilot'
    assert actual['branch']==7 and fuel(actual)>fuel(rows[-2]['state'])
    assert math.dist(actual['r'],rows[-2]['state']['r'])>100
    print('Mid-burn save, replay and half-second cutoff branch passed.')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--native',type=Path,default=PILOT)
    parser.add_argument('--peer',action='store_true')
    args=parser.parse_args()
    stats={}
    for duration in (60,-60,1,-120,120):
        rows=trial(args.native,duration)
        if args.peer:
            equivalent(rows,trial(WASM,duration),stats)
        if duration==60:
            restore(args.native,rows,stats)
            if args.peer:
                restore(WASM,rows,stats)
                restore(args.native,trial(WASM,duration),stats)
    guards=interlocks(args.native)
    if args.peer:
        equivalent(guards,interlocks(WASM),stats)
        print('Native and WebAssembly agree',stats)
