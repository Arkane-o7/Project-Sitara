"""Compare every UE ground rehearsal input against a new native session.

--pilot alone checks the script on the solver. It never claims desktop coverage.
"""
import argparse
from copy import deepcopy
import json
from pathlib import Path
import re

from mission import connection
from phase_starts import load
from portable import PILOT, ROOT

STEPS=ROOT/'desktop/Source/Sitara/Private/GroundSteps.inl'
START={'assembly':9,'rollout':10,'loading':11}
WORK={
    'check':1, 'lift':2, 'delegate':4, 'doors':4, 'manual':5, 'brake':3,
    'haul':3, 'depart':3, 'connect':4, 'take':5, 'trickle':6, 'wait':3, 'restart':3,
    'hold':3, 'resume':3, 'finish':4,
}
CLOCK={'pause':(7,0),'continue':(8,0),'accelerate':(9,1000)}


def steps():
    pattern=re.compile(r'\{TEXT\("([a-z-]+)"\),EKeys::(\w+),(-?\d+)\},')
    rows=[]
    for line in STEPS.read_text().splitlines():
        if line.startswith('//'):continue
        label,key,tick=pattern.fullmatch(line.strip()).groups()
        assert int(tick)<0 or key=='Invalid' or (label=='field-stride' and key=='D')
        rows.append((label,key,int(tick)))
    keys={label for label,_,_ in rows}
    assert len(keys)==len(rows) and set(START)|set(WORK)|set(CLOCK)<=keys
    return rows


SURVEY={
    'left':(5,50,1),'bar':(5,15,0),'right':(5,50,2),'mark':(5,15,0),
    'booster':(5,50,3),'measure':(5,15,0),'post':(5,50,4),'stamp':(5,15,0),
    'lip':(5,50,5),'record':(5,15,0),'rail':(5,50,6),'log':(5,15,0),
    'pause':(4,7,0),'play':(4,8,0),'control':(5,50,0),'crew':(3,11,1),
    'back':(5,50,1),'exit':(3,11,1)}


def reference(pilot,bounded=False):
    rows={}
    stops=edges=0
    with connection(pilot) as send:
        result=send('read')
        events=result['events'][:]
        for name,key,goal in steps():
            state=result['state']
            tick=int(state['tick'])
            def command(target,action,value):
                return send(f"protect cmd {tick} {state['sequence']+1} {state['role']} {target} {action} {value}")
            if name in START:
                result=load(send,START[name],state)
                events=result['events'][:]
            elif name=='save':
                record=send('save')['save']
            elif name=='recover':
                result=send('restore '+held)
                events=result['events'][:]
            elif name=='restore':
                result=send('restore '+record)
                events=result['events'][:]
            elif name in ('replay','review','origin','first','live','present'):
                result=send('live' if name in ('live','present') else
                            'seek 0' if name in ('origin','first') else f'seek {tick}')
                events=result['events'][:]
            elif name.startswith('field-') and name[6:] in SURVEY:
                result=command(*SURVEY[name[6:]])
                events.extend(result['events'])
            elif goal>=0:
                if name=='field-stride':
                    result=command(5,14,90)
                    events.extend(result['events'])
                    state=result['state']
                assert goal>tick,(name,goal,tick)
                while tick<goal:
                    limit=min(goal,tick+1200) if bounded else goal
                    result=send(f'advance {limit} {3 if bounded else 0}')
                    events.extend(result['events'])
                    arrived=int(result['state']['tick'])
                    assert tick<arrived<=limit,(name,tick,arrived,limit)
                    tick=arrived
                    if bounded:
                        stops+=1
                        for event in result['events']:
                            assert int(event['tick'])==tick,(name,tick,event)
                            edges+=1
                assert tick==goal
                if name=='field-stride':
                    state=result['state']
                    result=command(5,14,-1)
                    events.extend(result['events'])
            elif name in WORK or name in CLOCK or name=='board':
                result=(command(3,49,WORK[name]) if name in WORK else
                        command(4,*CLOCK[name]) if name in CLOCK else command(1,1,0))
                events.extend(result['events'])
                if name=='hold':
                    [point]=result['checkpoints']
                    assert point['work']=='Upper loading held'
                    held=point['record']
            s=result['state']
            assert len(events)==s['events'],(name,len(events),s['events'])
            rows[name]=(s,events.copy())
            if goal>=0 and not bounded:
                y=s['yard']
                print(name,s['tick'],y['title'],y['speed'],y['ventAge'],s['role'],flush=True)
        if bounded:
            assert stops>200 and edges>=20,(stops,edges)
            print(stops,'bounded requests and',edges,'events on exact tick edges.')
        return rows


def audit(rows):
    def state(name):return rows[name][0]
    def yard(name):return state(name)['yard']
    for label,step,tick in (('assembly',1,0),('rollout',6,17700),('loading',13,340542)):
        assert yard(label)['step']==step and int(state(label)['tick'])==tick
    assert state('pause')['paused'] and state('blocked')==state('pause')
    assert not state('continue')['paused'] and state('accelerate')['requested']==1000
    assert yard('lift')['running'] and yard('delegate')['automatic']
    assert yard('liquid')['step']==2 and len(yard('liquid')['platforms'])==3
    assert yard('tow')['speed']>0 and not yard('manual')['automatic']
    assert yard('brake')['stopped'] and yard('brake')['speed']==yard('tow')['speed']
    assert abs(yard('braking')['speed']-.004)<1e-10
    assert yard('still')['speed']==0 and yard('still')['distance']>yard('brake')['distance']
    assert yard('move')['distance']>yard('still')['distance']
    assert rows['save']==rows['restore']==rows['live']
    assert 2<yard('rail')['distance']<3
    assert 100<yard('road-light')['distance']<160<yard('bend-light')['distance']
    assert yard('origin')['step']==1 and yard('first')['step']==1
    assert yard('core')['flow']>0 and yard('conditioning')['flow']==0
    assert yard('trickle')['feed']==.25
    assert yard('loss')['ventAge']==.1 and yard('dry')['ventAge']==-1
    assert rows['recover']==rows['hold']
    assert yard('vapour')['ventAge']==.05 and yard('vapour')['ventTrail']
    assert yard('top-up')['step']==yard('final')['step']==17
    assert int(state('final')['tick'])+1==int(state('handoff')['tick'])
    assert not yard('handoff')['live'] and yard('handoff')['finished']==state('handoff')['tick']
    assert state('handoff')['requested']==1 and state('handoff')['rate']==1
    assert state('handoff')['role']==1 and not state('handoff')['boarded']
    field=state('field-stride')['field']
    assert abs(field['feet'][0]+2.61)<.00001 and field['heading']==-1
    assert state('field-pause')['paused'] and not state('field-play')['paused']
    assert state('field-log')['field']['logged']==state('field-back')['field']['logged']==63
    assert state('field-control')['role']==3 and 'field' not in state('field-control')
    assert state('field-exit')['role']==1 and 'field' not in state('field-exit')
    assert state('field-exit')['access']==state('handoff')['access']
    assert state('board')['boarded'] and rows['present']==rows['board']
    print(len(rows),'solver frames. Last state has',len(rows['board'][1]),'events.')


def pivots(recipe=None):
    parts=json.loads((ROOT/'build/assets/assembly.json').read_text())['parts']
    points={p['id']:p['pivot_enu'] for p in parts}
    if recipe:
        proof=json.loads(recipe.read_text())
        points.update(proof['level'])
        points.update(proof['pivots'])
    return points


def numeric(ref,recipe,folder):
    # Exercise the same independent SI comparison against the browser transform
    # functions without a renderer. Keep those samples apart from the UE proof.
    import subprocess
    from ground_frame import check
    points=pivots(recipe)
    folder.mkdir(parents=True,exist_ok=True)
    source=folder/'input.json'
    dest=folder/'web.json'
    frames={k:s for k,(s,_) in ref.items() if s.get('yard',{}).get('live')}
    source.write_text(json.dumps(dict(frames=frames,pivots=points))+'\n')
    subprocess.run(['node','--experimental-strip-types','web/test/ground-rig.mjs',source,dest],
                   check=True,cwd=ROOT)
    rows=json.loads(dest.read_text())
    assert len(rows)==len(frames)*3
    count=0
    worst=0.
    for d in rows:
        n,e=check(frames[d['label']],d,points,True)
        count+=n
        worst=max(worst,e)
    print(count,'Three.js poses and scale checks. Maximum origin error',worst,'m.')
    # Corrupt copies of the actual transform results. A valid test must reject
    # small positioning errors, mirrored joints and a stale camera after a cut.
    lifted=next(d for d in rows if d['label']=='liquid' and d['lens']==1)
    for key in ('eye','forward','scale','q','at','horizontal','visible','missing'):
        test=deepcopy(lifted)
        if key in ('eye','forward'):test[key][0]+=.001
        elif key=='horizontal':test[key]-=.01
        elif key=='visible':test['rig']['T0'][key]=False
        elif key=='missing':del test['rig']['HOIST.HOOK']
        elif key=='q':
            assert abs(test['rig']['MOUNT'][key][2])>.05
            test['rig']['MOUNT'][key][2]*=-1
        elif key=='scale':test['rig']['HOIST.FALL'][key][1]+=.002
        else:test['rig']['AP2.E'][key][1]+=.001
        try:
            check(frames[test['label']],test,points,True)
        except AssertionError:
            continue
        raise AssertionError('Missed an invalid '+key)
    print('Rejected eight copied transform faults.')


def first_pad(actual):
    from math import atan2,degrees,dist,ulp
    from ground_frame import as_enu,diff,times,unit
    from yard_scene import add,near,rot,turn
    parts=json.loads((ROOT/'build/assets/assembly.json').read_text())['parts']
    points=next(p['sockets'] for p in parts if p['id']=='FLP.Rail')
    for key,station in [('site-hall','P9'),('site-curve','P10'),('site-approach','C60'),
                        ('site-tower','M2'),('site-frame','M1'),
                        ('site-duct','U38'),('site-park','U23')]:
        d=actual[key]
        s=d['state']
        w,x,y,z=s['site']
        origin=rot((w,-x,-y,-z),diff(s['origin'],s['r']))
        mst=next(p for p in parts if p['id']=='FLP.MST')
        anchor=mst['sockets']['Park'] if station in ('U38','U23') else mst['pivot_enu']
        near(times(as_enu(d['mst'],False),.01),add(origin,turn(s['railYaw'],anchor)),key+' MST',.0002)
        eye,aim,up,edge=[turn(s['railYaw'],points[station+p]) for p in ('Eye','Look','Up','Edge')]
        forward=unit(diff(aim,eye))
        near(times(as_enu(d['eye'],False),.01),add(origin,eye),key+' eye',.0002)
        near(as_enu(d['forward'],False),forward,key+' aim',.000004)
        near(as_enu(d['up'],False),unit(diff(up,eye)),key+' roll',.000004)
        expected=2*degrees(atan2(dist(edge,aim)*max(1.,d['width']*9/(d['height']*16)),dist(aim,eye)))
        assert abs(d['horizontal']-expected)<.0001,(key,d['horizontal'],expected)
    # UE serializes the eye in cm after a relative transform. A camera cut
    # can round its last bits even at a frozen tick. Bound each component
    # separately and require exact lens and attitude restoration.
    def same_eye(start,end):
        for x,y in zip(actual[start]['eye'],actual[end]['eye']):
            assert abs(x-y)<=8*max(ulp(x),ulp(y)),(start,end,x,y)
    for start,end in [('site-hall','site-reset'),('site-hall','site-loop'),
                      ('site-exit','handoff'),('board','no-visit')]:
        same_eye(start,end)
        for name in ('forward','up','horizontal'):
            assert actual[start][name]==actual[end][name],(start,end,name)
    assert actual['site-zoom']['horizontal']<actual['site-hall']['horizontal']
    assert actual['site-right']['forward']!=actual['site-hall']['forward']
    same_eye('site-hall','site-right')
    for key in ('site-loop','site-exit','board','no-visit'):
        assert dist(actual[key]['mst'],actual['site-hall']['mst'])<.03,key
    print('First Pad lens transfer through the player, look, zoom, return and boarding lock passed.')


def tower_panel(actual,out):
    """Compare actual pixels with the same camera and the HUD toggled."""
    import subprocess
    from statistics import mean
    frames={label:out/f'ground-{i:02d}.png' for i,(label,_,_) in enumerate(steps())}
    w,h=(actual['site-tower'][size] for size in ('width','height'))
    assert actual['site-tower']['hud'] and not actual['site-clear']['hud'] and actual['site-restore']['hud']
    def sample(name,area):
        x,y,b,r=area
        crop=f'{round(w*b)}x{round(h*r)}+{round(w*x)}+{round(h*y)}'
        return subprocess.check_output(['magick',frames[name],'-crop',crop,'+repage',
                                        '-colorspace','Gray','-depth','8','gray:-'])
    for key,area in [('feet',(.39,.887,.22,.058)),('note',(.027,.842,.218,.105))]:
        reference=sample('site-clear',area)
        for label in ('site-tower','site-restore'):
            present=sample(label,area)
            assert len(reference)==len(present)
            delta=mean(abs(a-b) for a,b in zip(present,reference))
            print('HUD change',label,key,round(delta,3))
            assert delta<4 if key=='feet' else delta>12,(label,key,delta)


def desktop(ref,library,out,pilot):
    from ground_frame import check
    log=(out/'probe.log').read_text(errors='replace')
    assert 'SITARA ground complete' in log and ': Error:' not in log
    assert log.count('SITARA ground=')==len(steps())
    points=pivots()
    poses=sights=0
    worst=0.
    actual={}
    for i,(name,_,_) in enumerate(steps()):
        d=json.loads((out/f'ground-{i:02d}.json').read_text())
        actual[name]=d
        assert d['label']==name
        if name in ('opening','starts','assembly-card'):continue
        s,events=ref[name]
        for key,value in s.items():
            assert d['state'][key]==value,(name,key,str(d['state'][key])[:88],str(value)[:88])
        assert s==d['state'] and events==d['events'],(name,events[-2:],d['events'][-2:])
        if s['yard']['live'] and not d['title'] and not d['inspect']:
            n,e=check(s,d,points)
            poses+=n
            worst=max(worst,e)
            sights+=1
    title={'opening','starts','assembly-card','earth','choices','rollout-card','replace',
           'title','work','loading-card','confirm','automatic','authorize'}
    menus={'files','save','library','menu','summary','actions'}
    replay={'replay','origin','replay-lens','replay-snap','review','first'}
    for key,names in (('title',title),('menu',menus),('replay',replay),
                      ('inspect',{'study'}),('walk',{'walk'}|{k for k in ref if 'field' in ref[k][0]}),('confirm',{'confirm','replace','authorize'})):
        found={k for k,d in actual.items() if d[key]}
        assert found==names,(key,names^found)
    for n in ('automatic','authorize'):
        assert actual[n]['checkpoint']=='Upper loading held'
        assert actual[n]['rangeTick']==int(ref['hold'][0]['tick'])
    assert actual['recover']['pointer'] and not actual['recover']['title']
    for i,name in enumerate(('assembly-card','rollout-card','loading-card')):
        d=actual[name]
        assert d['preparing'] and d['choice']==i and not d['titleError']
    for name,lens in {'booster-side':1,'liquid':0,'crane':1,'clamp':2,'centre':2,
                      'back':2,'rail':1,'origin':0,'replay-snap':2,'live':1,
                      'door-light':1,'road-light':1,'bend-light':1,
                      'valve-side':1,'valve-detail':2}.items():
        assert actual[name]['lens']==lens,(name,actual[name]['lens'])
    for field in ('lens','pan','tilt','zoom','eye','forward'):
        assert actual['live'][field]==actual['track'][field],field
    assert actual['zoom']['tilt']>0 and actual['zoom']['zoom']<1
    assert actual['track']['pan']>0 and actual['track']['zoom']<1
    assert actual['centre']['tilt']==0 and actual['centre']['zoom']==1
    assert not actual['clear']['hud'] and not actual['clear']['pointer']
    assert actual['restore-hud']['hud'] and actual['back']['pointer'] and actual['live']['pointer']
    assert not any(actual[n]['pointer'] for n in ('handoff','board','present'))
    for n in ('assembly','cold','core','conditioning'):assert not actual[n]['mist'],n
    for n in ('dry','rest','vapour','valve','final'):assert actual[n]['mist'],n
    first_pad(actual)
    from field_camera import check as field_camera
    field_camera(actual.values())
    tower_panel(actual,out)
    from hall_lighting import desktop_banks
    desktop_banks(actual,out)
    saved=list(library.glob('*.sitara'))
    assert len(saved)==1 and not list(library.glob('*.pending')),saved
    with connection(pilot) as send:
        restored=send('restore '+saved[0].read_text())
        assert (restored['state'],restored['events'])==ref['save']
        folder=library/'Checkpoints'/ref['board'][0]['model']
        assert not list(folder.glob('*.pending'))
        for name,step in [('second booster','check'),('rollout','rollout'),('loading','loading')]:
            [file]=folder.glob(f'*__before-{name}__*.sitara')
            restored=send('restore '+file.read_text())
            assert (restored['state'],restored['events'])==ref[step],step
    print(len(ref),'UE observations,',sights,'camera poses,',poses,
          'components. Maximum applied pivot error',worst,'m. Manual save verified independently.')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--pilot',type=Path,default=PILOT)
    p.add_argument('--numeric',type=Path,help='run the web camera and component checks in this directory')
    p.add_argument('--recipe',type=Path,help='supplement old exports with source recipe pivots for --numeric')
    p.add_argument('library',type=Path,nargs='?')
    p.add_argument('output',type=Path,nargs='?')
    args=p.parse_args()
    ref=reference(args.pilot)
    audit(ref)
    split=reference(args.pilot,bounded=True)
    for label in ref:assert split[label]==ref[label],label
    if args.numeric:numeric(ref,args.recipe,args.numeric.resolve())
    if args.output or args.library:
        assert args.output and args.library
        desktop(ref,args.library,args.output,args.pilot)
