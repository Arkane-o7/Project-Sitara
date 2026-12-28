"""Verify advertised ground commands and display values against the live state."""
import math
import sys
from pathlib import Path
from mission import connection, Flight


def check(state):
    y=state['yard']
    if not y['live']:
        assert 'panel' not in y
        return
    assert y['basis']==('Illustrative rig','Estimated route','Estimated flows')[y['segment']-1]
    panel=y['panel']
    assert panel['title']==('Assembly','Rollout','Loading')[y['segment']-1]
    assert panel['note'] and len(panel['note'])<=90
    options=panel['options']
    assert all(0<len(o['label'])<=22 and not o['confirm'] for o in options)
    enabled={(o['action'],o['value']) for o in options if o['enabled']}
    expected=set()
    if state['role']!=3:
        expected.add((11,3))
    else:
        expected.add((49,3 if y['running'] else 2 if y['approved'] else 1))
        if y['automatic'] or not y['stopped']:
            expected.add((49,5 if y['automatic'] else 4))
        if y['adjustable'] and not y['automatic']:
            for code,setting in enumerate((.25,.5,1.),6):
                if setting!=y['feed']:
                    expected.add((49,code))
    if state['paused']:
        expected.clear()
    assert expected==enabled,(y['step'],options,expected)
    meters={m['label']:m['value'] for m in panel['meters']}
    assert len(meters)==len(panel['meters'])==4
    for m in panel['meters']:
        assert math.isfinite(m['value']) and m['unit'] and 0<=m['decimals']<=3
        assert len(m['label'])<=16
    if y['segment']==1:
        assert meters['On hook']==sum(p['mass'] for p in state['parts'] if p.get('suspended'))/1000
        assert meters['To seat']==y['delta'][2]
        assert meters['Lowering']==1000*y['lowering']
    elif y['step']==6:
        assert meters['Open']==100*y['gate']
    elif y['step'] in (7,11):
        assert meters['Lift']==1000*y['jack']
    elif y['step'] in (8,10,12):
        left=(y['park']-y['retreat'] if y['step']==12 else
              (y['turnback'] if y['step']==8 else y['length'])-y['distance'])
        assert meters['Remaining']==left and meters['Stop distance']==y['braking']
        assert meters['Speed']==1000*y['direction']*y['speed']
    elif y['step']==13:
        assert meters['Crew arm']==100*(1-state['arm'])
    elif y['step'] in (14,15,16):
        assert meters['Core']==state['parts'][2]['propellant']
        assert meters['Upper']==state['parts'][3]['propellant']
        assert meters['Supply']==y['flow'] and meters['Loss']==y['loss']
    elif y['step']==17:
        assert meters['Delivered']==y['delivered'] and meters['Vented']==y['vented']
        assert abs(meters['Delivered']-meters['Vented']-meters['Retained'])<1e-4


def exercise(exe):
    with connection(exe) as send:
        f=Flight(send)
        check(f.command(49,0,3))
        check(f.command(7,0,4))
        check(f.command(8,0,4))
        check(f.command(11,4,3))
        check(f.command(7,0,4))
        check(f.command(8,0,4))
        check(f.command(11,3,3))
        for code in (6,7,8,1,2,3,3,4,3,5,3,7,4):
            check(f.command(49,code,3))
        check(f.at(500))
        print('Role, pause, actuator settings, inspection, delegation and hold checked.')
        f.command(9,1000,4)
        f.until(lambda s:s['yard']['step']==6,1200,'assembly')
        f.command(49,4,3)
        f.until(lambda s:s['yard']['step']==12,22000,'to withdrawal')
        s=f.at(f.tick+180*20)
        y=s['yard']
        assert y['automatic'] and y['speed']>0 and y['jack']==0
        assert y['distance']==y['length'] and y['ram']<0 and 0<y['retreat']<y['park']
        manual=f.command(49,5,3)
        returned=f.command(49,4,3)
        check(manual)
        check(returned)
        assert returned['yard']['automatic'] and not manual['yard']['automatic']
        for field in ('speed','ram','offset','retreat','distance','poses'):
            assert returned['yard'][field]==y[field]
        print('Moving empty transporter handed back at',y['speed'],'m/s without a discontinuity.')


if __name__=='__main__':
    exercise(Path(sys.argv[1]))
