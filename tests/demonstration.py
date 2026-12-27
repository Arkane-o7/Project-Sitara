"""Reproduce the M1 flights from controller events. Compare recordings with the headless library."""
from pathlib import Path
import csv
import hashlib
import json
import math
import sys

from portable import PILOT,WASM,equivalent,run

# Input lines say when to use the controller or take a picture. The world
# must reach every tick under its own rate limits. No state or orbit in plan.
VISIT=[
    (0,'-','title'),(0,'Enter','exterior'),(0,'V','walk'),
    (30,'+W','-'),(92,'-','underpass'),(151,'-W','lift'),
    (160,'T','-'),(166,'I','-'),(170,'D','selected'),(180,'Three','section'),
    (210,'Home','restore'),(225,'I','return'),(240,'F','-'),(245,'Two','-'),
    (510,'-','ride'),(750,'One','landing'),(770,'+W','-'),(840,'-','bridge'),
    (914,'-W','hatch'),(930,'O','-'),(975,'-','opening'),(1030,'F','seat'),
    (1040,'B','-'),(1060,'O','-'),(1145,'-','sealed'),(1160,'Enter','ready'),
    (1170,'X','-'),(1200,'Enter','count'),(1220,'Three','-')]
HOLD=[
    (0,'-','title'),(0,'Enter','exterior'),(20,'Enter','-'),(40,'Enter','ready'),
    (60,'X','seat'),(80,'K','-'),(100,'P','poll'),(165,'-','go'),(180,'Enter','count'),
    (610,'E','engineer'),(640,'N','hold'),(660,'R','review'),(680,'D','-'),
    (685,'H','blocked'),(700,'P','-'),(770,'-','cleared'),
    (780,'SpaceBar','pause'),(780,'-','still'),(780,'SpaceBar','resume'),
    (830,'K','crewHold'),(1140,'K','deskHold'),(1240,'H','resumed'),
    (1260,'K','-'),(1265,'X','-'),(1270,'Three','-')]
ARC=[
    (0,'-','title'),(0,'Enter','exterior'),(0,'U','-'),(0,'Up','-'),
    (0,'Enter','instructor'),(0,'Enter','armed'),(20,'Enter','-'),
    (40,'Enter','ready'),(60,'Enter','count'),(80,'Three','-')]


def plan(route):
    if route=='return':
        from return_console import steps
        return steps()
    if route=='attitude':
        from attitude_console import steps
        return steps(plan('visit'))
    if route=='radio':
        from radio_console import steps
        return steps(plan('visit'))
    if route=='systems':
        from systems import steps
        return steps(plan('visit'))
    if route=='watch':
        # Preserve the whole first visit through closing the map. Then
        # deliberately leave warp and watch the live spacecraft for 360 s.
        flight=plan('visit')[:-3]
        start=flight[-1][0]
        assert flight[-1][2]=='orbit'
        end=start+360*20
        return flight+[(start,'One','normalRate'),(start+180*20,'-','halfway'),
                       (end,'-','endWatch'),(end,'F5','save'),(end,'U','-'),(end,'F6','report')]
    flight={'visit':VISIT,'manual':VISIT,'hold':HOLD,'arc':ARC}[route].copy()
    zero={'visit':2400,'manual':2400,'hold':1980,'arc':1260}[route]
    if route=='visit':
        flight.append((1180,'P','director'))
    if route=='manual':
        # Remain attached to HS.1 until the physical target reaches the surface.
        flight.extend((zero+offset,key,label) for offset,key,label in [
            (-820,'C','tower'),(-700,'C','remote'),(160,'C','chase'),
            (300,'X','ascentSeat'),(650,'X','-'),(1850,'Y','crown'),
            (2520,'Y','-'),(2540,'Y','booster'),(3200,'-','detached'),
            (15000,'-','fallback')])
    for offset,label in [
            (-710,'movingArm'),(-270,'umbilical'),(-3,'lastCount'),(0,'ignition'),
            (36,'steam'),(118,'departure'),(1370,'aero'),(2175,'core'),
            (2719,'paired'),(2720,'separation'),(2780,'clear'),(3620,'escape'),
            (6040,'releaseCore'),(6100,'upper'),(12500,'limb')]:
        flight.append((zero+offset,'-',label))
    if route=='arc':
        end=zero+13600
        flight.extend([(end-20,'-','lastBurn'),(end,'-','failed')])
    else:
        for offset,label in [(16368,'module'),(50000,'transfer'),(59908,'circularize'),
                             (64439,'coast'),(120000,'antipode'),(175238,'certified')]:
            flight.append((zero+offset,'-',label))
        end=180000
        flight.extend([(zero+65000,'L','map'),(zero+175700,'L','orbit')])
        # At 1000x a 30 Hz frame can contain 667 ticks. Successive
        # 1200-tick history samples then drift apart by up to 66.7 s.
        # Bound the coast gaps with additional five-minute observations
        # from the running game, at identical ticks for every cadence.
        for k in range(1,19):
            flight.append((zero+64439+k*6000,'-',f'track{k:02}' if k in (5,14) else '-'))
    flight.extend([(end,'F5','save'),(end,'U','-'),(end,'F6','report')])
    return sorted(flight,key=lambda row:row[0])


def prepare(folder,route):
    rows=plan(route)
    folder.mkdir(parents=True,exist_ok=True)
    (folder/'run.txt').write_text(''.join(f'{tick} {key} {label}\n' for tick,key,label in rows))
    print(route,len(rows),'controller and observation points')


def load_rows(path):
    return [json.loads(row) for row in path.read_text().splitlines()]


def digest(data):
    return hashlib.sha256(json.dumps(data,sort_keys=True,allow_nan=False,separators=(',',':')).encode()).hexdigest()


def verify_flight(folder,route):
    views=load_rows(folder/'views.jsonl')
    tape=(folder/'final.sitara').read_text()
    commands=json.loads((folder/'commands.json').read_text())
    events=json.loads((folder/'events.json').read_text())
    assert events and [e['index'] for e in events]==list(range(len(events)))
    assert [c['seq'] for c in commands]==list(range(1,len(commands)+1))
    assert all(c['tick']==c['issued'] for c in commands)
    assert not any(e['kind']=='command-rejected' for e in events)
    assert any(p.read_text()==tape for p in folder.glob('*__*.sitara')),'F5 recording missing'
    # Restore using the portable command stream, then replay independently
    # from the seed at every actual checkpoint, including multi-key ticks.
    loaded,logged,saved=run(PILOT,['restore '+tape,'log','save'])
    final=views[-1]['state']
    assert saved['save']==tape and logged['commands']==commands
    assert loaded['state']==final and loaded['events']==events
    lines=[]
    sequence=0
    last_run=None
    captures=[]
    for row in views:
        state=row['state']
        if state['run']!=last_run:
            lines.append(f"reset {state['seed']} {state['run']}")
            last_run=state['run']
            sequence=0
        while sequence<state['sequence']:
            c=commands[sequence]
            lines.append('advance '+c['issued']+' 0')
            lines.append('cmd {tick} {seq} {actor} {target} {action} {value}'.format(**c))
            sequence+=1
        lines.append('advance '+state['tick']+' 0')
        captures.append(len(lines)-1)
    tracked=run(PILOT,lines)
    assert all(row['result']==0 for row in tracked)
    for point,index in enumerate(captures):
        expected=tracked[index]['state']
        actual=views[point]['state']
        assert expected==actual,(point,[k for k in expected if expected[k]!=actual[k]])
    assert [e for r in tracked for e in r['events']]==events
    other=run(WASM,lines)
    stats={}
    assert len(tracked)==len(other)
    for native,portable in zip(tracked,other):
        equivalent(portable,native,stats)
    print('WASM maximum error relative to the native run',stats)
    return views,commands,events


def check_controls(views,route,events):
    s={v['display']['label']:v['state'] for v in views}
    ui={v['display']['label']:v['display'] for v in views}
    assert ui['title']['title'] and not ui['exterior']['title']
    assert ui['exterior']['inspect']==0 and not ui['exterior']['walk']
    assert ui['save']['menu'] and ui['report']['menu'] and s['save']==s['report']
    assert s['ready']['boarded'] and s['ready']['checked'] and s['count']['phase']=='countdown'
    def at(kind):
        hits=[int(row['tick']) for row in events if row['kind']==kind]
        assert len(hits)==1,(kind,hits)
        return hits[0]
    hold=600 if route=='hold' else 0
    assert at('ignition')==at('release')==at('count-start')+1200+hold
    assert at('release')==int(s['report']['releaseTick'])==int(s['ignition']['tick'])
    assert s['ignition']['met']==0 and s['ignition']['firing']==3
    assert at('booster-release')==int(s['separation']['tick'])
    if route=='systems':
        from systems import verify
        verify(ui,s,events)
    if route=='radio':
        from radio_console import verify
        verify(ui,s,events)
    if route=='attitude':
        from attitude_console import verify
        verify(ui,s,events)
    if route in ('visit','manual','watch','systems','radio','attitude'):
        for label,zone in [('walk','mount'),('underpass','threshold'),('lift','lift'),
                           ('return','lift'),('ride','lift'),('landing','lift'),
                           ('bridge','arm'),('hatch','hatch'),('seat','seated')]:
            assert s[label]['access']['zone']==zone,(label,s[label]['access']['zone'])
        assert ui['walk']['walk'] and ui['return']['walk'] and ui['seat']['seat']
        assert ui['section']['inspect']==3 and ui['section']['part']=='HS.1',ui['section']
        assert ui['restore']['inspect']==1 and ui['return']['inspect']==0
        assert s['lift']['access']==s['return']['access']
        assert s['sealed']['access']['restraints']==7 and s['sealed']['access']['sealed']
        assert s['seat']['access']['manual']
        if route in ('visit','watch','systems','radio','attitude'):
            for label,camera in [('movingArm',3),('umbilical',4),('ignition',2),('departure',2),
                                 ('aero',0),('core',7),('separation',7),('escape',0),('module',0)]:
                assert ui[label]['directed'] and ui[label]['view']==camera,(label,ui[label])
        else:
            assert not any(v['display']['directed'] for v in views)
            for label,camera in [('tower',1),('remote',2),('chase',0),('crown',7),
                                 ('booster',9),('detached',9),('fallback',0)]:
                assert ui[label]['view']==camera,(label,ui[label])
            assert ui['ascentSeat']['seat']
            assert s['booster']['parts'][0]['attached'] and not s['detached']['parts'][0]['attached']
            assert s['detached']['parts'][0]['landed'] is None
            assert int(s['fallback']['parts'][0]['landed'])<=int(s['fallback']['tick'])
    if route=='watch':
        for label in ('normalRate','halfway','endWatch'):
            assert s[label]['phase']=='orbit' and s[label]['rate']==1
            assert ui[label]['view']==0 and not ui[label]['map']
        a,b=s['normalRate'],s['endWatch']
        assert b['world']-a['world']==360 and a['mass']==b['mass']
        assert math.dist(a['r'],b['r'])>2e6
        assert at('orbit-certified')<=int(a['tick'])
    if route=='hold':
        assert at('hold')==at('vehicle-no-go')==640 and at('resume')==1240
        assert at('paused')==at('resumed')==780 and s['pause']==s['still']
        assert s['pause']['paused'] and not s['resume']['paused']
        assert ui['crewHold']['seat'] and ui['deskHold']['desk'] and ui['engineer']['desk']
        assert s['hold']['range']['veto'] and not s['blocked']['range']['cleared']
        assert 'five' in ui['blocked']['notice'] and s['cleared']['range']['cleared']
        for name in ('blocked','cleared','pause','crewHold','deskHold'):
            assert s[name]['hold'] and s[name]['met']==s['hold']['met']
            assert 0<s[name]['arm']==s['hold']['arm']<1
        assert not s['resumed']['hold'] and s['resumed']['world']-s['hold']['world']==30
        assert s['resumed']['padWind']!=s['hold']['padWind'] and s['resumed']['cloudDeck']!=s['hold']['cloudDeck']
    final=s['report']
    if route=='return':
        from return_console import verify
        verify(ui,s,events)
        assert at('orbit-certified')==int(s['certified']['tick'])
        assert at('service-cutoff')==int(final['quietTick'])==at('coast-test')
    elif route=='arc':
        assert ui['instructor']['menu'] and not ui['armed']['menu']
        assert s['armed']['cutoff']==680 and abs(s['armed']['pitchFaultDeg']-7.7)<1e-6
        assert final['phase']=='failed' and final['cause']=='surface-intersection'
        assert final['intersects'] and final['altitude']>400000 and final['perigee']<0
        assert at('early-cutoff')==at('surface-intersection')==int(final['tick'])
        assert not any(e['kind']=='orbit-certified' for e in events)
    else:
        assert ui['map']['map'] and ui['certified']['map'] and not ui['orbit']['map']
        assert final['phase']=='orbit' and final['bound'] and final['inBand'] and not final['intersects']
        assert final['firing']==0 and final['turns']>=1
        assert 380000<=final['perigee']<=final['apogee']<=420000
        assert 380000<=final['coastMin']<=final['coastMax']<=420000
        assert at('orbit-certified')==int(s['certified']['tick'])
        assert at('service-cutoff')==int(final['quietTick'])==at('coast-test')
    print(route,len(views),'verified states,',len(events),'events. Release',at('release'),
          'outcome',final['phase'],final['cause'],round(final['altitude'],2),
          'm. Perigee',round(final['perigee'],2),'apogee',round(final['apogee'],2))

def orbit_and_mass(history,route):
    # Compute osculating radii from simultaneous ECI measurements. The
    # trajectory is perturbed. Do not take a stored mission grade as proof.
    data=Path(__file__).resolve().parents[1]/'missions/gaganyaan'
    band=json.loads((data/'reference.json').read_text())['game_acceptance']
    lower,upper=band['minimum_apsis_altitude_m'],band['maximum_apsis_altitude_m']
    radius=band['reference_radius_m']
    mu=json.loads((data/'environment.json').read_text())['fields']['mu']['value']
    angle=0.
    last=None
    count=0
    residual=0.
    for row in history:
        parts=row['parts']
        assert len(set(p['id'] for p in parts))==len(parts)
        attached=sum(p['mass'] for p in parts if p['attached'])
        assert abs(row['mass']-attached)<1e-7
        r,v=row['r'],row['v']
        length=math.hypot(*r)
        assert abs(length-radius-row['altitude'])<1e-6
        if row['phase'] not in ('qualifying','orbit','failed'):continue
        rv=sum(x*y for x,y in zip(r,v))
        vv=sum(x*x for x in v)
        a=1/(2/length-vv/mu)
        e=math.hypot(*[((vv-mu/length)*x-rv*y)/mu for x,y in zip(r,v)])
        near,far=(a*(1-e)-radius,a*(1+e)-radius)
        residual=max(residual,abs(near-row['perigee']),abs(far-row['apogee']))
        if route=='arc':
            assert length-radius>400000 and near<0
        else:
            assert lower<=near<=far<=upper
            assert row['firing']==0 and row['thrust']==0
            if last is not None:
                dt=row['world']-last['world']
                cosine=sum(x*y for x,y in zip(r,last['r']))/(length*math.hypot(*last['r']))
                assert 0<=dt<120 and cosine>.98
                if route in ('attitude','return') and row['phase']=='orbit':
                    spent=row['steering']['spentKg']-last['steering']['spentKg']
                    assert spent>=0 and abs(last['mass']-row['mass']-spent)<1e-7
                else:
                    assert last['mass']==row['mass']
                # Short chords, with direction independently checked against velocity.
                if dt>0:
                    assert sum((x-y)*z for x,y,z in zip(r,last['r'],last['v']))>0
                    angle+=math.acos(max(-1.,min(1.,cosine)))
            last=row
        count+=1
    assert count and residual<.001,(count,residual)
    if route!='arc':
        assert count>=90 and angle>=2*math.pi*band['unpowered_revolutions'],(count,angle)
    print('Independent apsides',count,'samples, residual',round(residual,7),'m and',round(angle/(2*math.pi),6),'coast turns')
    return {'count':count,'apsisErrorM':residual,'observedTurns':angle/(2*math.pi)}


def title_focus(path):
    # The UI's two primary buttons. Sample their inner margins above the
    # lettering. This catches a displaced focus even if a later key recovers.
    from PIL import Image
    with Image.open(path) as shot:
        w,h=shot.size
        scale=min(w/1190,h/720)
        begin,inspect=[shot.getpixel((int(w*.085+scale*x),int(h*.49+scale*97)))[0] for x in (9,214)]
        assert begin>inspect+80,('Unexpected initial title focus',begin,inspect)


def check(folder,route,clock,size,mode):
    log=(folder/'probe.log').read_text(errors='replace')
    assert 'SITARA demonstration complete' in log and ': Error:' not in log
    assert 'Set new viewmode:' not in log,'Controller key also changed the engine rendering mode'
    assert 'SITARA demonstration cadence='+clock+' capture='+str(int(mode=='proof')) in log
    views,commands,events=verify_flight(folder,route)
    expected=plan(route)
    assert len(views)==len(expected)
    for index,(row,(tick,key,label)) in enumerate(zip(views,expected)):
        assert int(row['state']['tick'])==tick and row['display']['label']==label
        assert row['display']['point']==index
        if label!='-' and mode=='proof':
            assert (folder/(label+'.png')).stat().st_size>1000,label
    if mode=='proof':
        title_focus(folder/'title.png')
    check_controls(views,route,events)
    history=load_rows(folder/'history.jsonl')
    assert all(int(a['tick'])<=int(b['tick']) for a,b in zip(history,history[1:]))
    assert all(s['mass']>0 and all(p['propellant']>=0 for p in s['parts']) for s in history)
    assert all(abs(math.hypot(*s['q'])-1)<1e-8 for s in history)
    verification=orbit_and_mass(history,route)
    with (folder/'frames.csv').open() as stream:
        rows=list(csv.DictReader(stream))
    measured=[f for f in rows if f['active']=='1']
    assert len(measured)>500
    output={r['outWidth']+'x'+r['outHeight'] for r in measured}
    internal={r['width']+'x'+r['height'] for r in measured}
    print(len(measured),'timed flight samples,',len(history),'state samples. Output',output,'scene',internal)
    assert output=={size} and internal=={size},(output,internal,size)
    assert all(int(r['rendered'])>0 for r in measured)
    state_hashes={v['display']['label']:digest(v['state']) for v in views if v['display']['label']!='-'}
    index={'route':route,'orbit':verification,'states':state_hashes,'commands':digest(commands),'events':digest(events)}
    (folder/'index.json').write_text(json.dumps(index,indent=2)+'\n')
    print('Verified seed, exact ordered events, commands, live state and recording. Digest',index['events'])


if __name__=='__main__':
    action,location,route=sys.argv[1:4]
    if action=='prepare':
        prepare(Path(location),route)
    elif action=='check':
        check(Path(location),route,*sys.argv[4:7])
    else:
        raise ValueError(action)
