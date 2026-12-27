"""Check per-tick camera continuity, real cuts and independence of flight from edits."""
import json
import math
import sys
from pathlib import Path
from portable import PILOT,run,equivalent

# The proof times are for the default mission. The director never reads this list.
MOMENTS=(0,399,400,401,430,540,695,700,803,960,1060,1199,1200,1250,1303,1340,1360,1400,
         1640,2200,2800,3359,3360,3500,3919,3920,3921,3940,3970,4040,4100,
         4625,4626,4637,4845,7239,7240,7280,7360,7460,9800,14900,17509,17568,17569,
         17688,17788,46000,61258,63400,65793,108000,176596)
RELEASE=(3920,4626,7240,17569)
COMMANDS=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 1 3 0']


def plan(directed):
    capture=set(MOMENTS)
    all_ticks=set(MOMENTS)
    if not directed:
        for t in RELEASE:
            all_ticks.update(range(t-2,t+(7 if t==3920 else 230)))
    for tick in sorted(all_ticks):
        yield tick,'P' if directed and not tick else '-',tick in capture
    if directed:
        # Manual override, re-engage, release to keyboard rotation, physical D-pad
        # action injected through the gamepad path, final explicit opt-out.
        for key in ('C','P','Right','Gamepad_DPad_Up','P'):
            yield MOMENTS[-1],key,True


def expected(s):
    if s['phase'] in ('failed','scrub'):
        return 0
    if s['releaseTick'] is None:
        if 0<s['arm']<1:return 3
        if 0<s['umbilical']<1:return 4
        if s['umbilical']>=1:return 2
        return 0
    if s['met']<8 and s['altitude']<500:return 2
    hs=next(p for p in s['parts'] if p['id']=='HS.1')
    if (s['firing']&4 and hs['attached']) or (hs['released'] is not None and
            int(s['tick'])-int(hs['released'])<120):
        return 7
    return 0


def diff(a,b):
    return [x-y for x,y in zip(a,b)]


def angular(a,b):
    return math.degrees(2*math.asin(min(1.,math.dist(a,b)*.5)))


def check(folder,directed):
    text=(folder/'probe.log').read_text(errors='replace')
    assert 'SITARA camera complete' in text and ': Error:' not in text
    lines=[json.loads(l.split('SITARA shot=')[1]) for l in text.splitlines() if 'SITARA shot=' in l]
    steps=list(plan(directed))
    assert len(lines)==len(steps),(len(lines),len(steps))
    states=run(PILOT,COMMANDS+['advance '+str(t)+' 0' for t in MOMENTS])[3:]
    lookup=dict(zip(MOMENTS,(s['state'] for s in states)))
    for tick,mask in zip(RELEASE,(3,64,4,8)):
        assert lookup[tick-1]['attached']&mask==mask and lookup[tick]['attached']&mask==0,tick
    previous=None
    shots=[]
    worst=[0.,0.,0.,0.]
    comparable=0
    faults=[]
    for i,((tick,key,capture),item) in enumerate(zip(steps,lines)):
        assert item['tick']==tick
        if capture:
            s=lookup[tick]
            equivalent(item['state'],s,{})
            active=directed and key not in ('C','Right')
            if i==len(lines)-1 and directed:active=False
            target=expected(s) if active else 0
            assert item['grade']==item['directed']
            if (item['view'],item['directed'])!=(target,active):
                faults.append((i,tick,item['view'],item['directed'],target,active))
            shots.append((tick,item['view']))
            for name in ('forward','up'):
                assert math.isclose(math.hypot(*item[name]),1.,abs_tol=1e-7)
        relative=diff(item['eye'],item['cm'])
        if previous and not directed and tick==previous['tick']+1:
            comparable+=1
            changes=[math.dist(relative,previous['rel']),abs(item['fov']-previous['fov']),
                     angular(item['forward'],previous['forward']),angular(item['up'],previous['up'])]
            worst=[max(a,b) for a,b in zip(worst,changes)]
        previous=dict(item,rel=relative)
    print('Captured',len(shots),'shots. Matched every capture to the native pilot.')
    if not directed:
        print('Adjacent ticks',comparable,'worst eye step (m), FOV, direction and up (deg)',*worst)
        assert comparable>=700
        assert worst[0]<1 and max(worst[1:])<.3,worst
    print('Lens selection mismatches',len(faults),faults[:8])
    assert not faults
    assert lookup[MOMENTS[-1]]['phase']=='orbit'
    (folder/'frames.json').write_text(json.dumps([l for l in lines if 'state' in l]))
    print('Order and overrides passed' if directed else 'Uninterrupted chase passed')


if __name__=='__main__':
    action,directory,preset=sys.argv[1:]
    path=Path(directory)
    directed=preset=='directed'
    if action=='web':
        source=json.loads((Path(preset)/'directed/frames.json').read_text())
        frames=json.loads(path.read_text())
        names={0:('chase','director'),2:('remote',),3:('bridge',),4:('cryo',),7:('west',)}
        assert len(frames)==len(MOMENTS)
        stats={}
        for counter,(row,base) in enumerate(zip(frames,source)):
            assert row['mode'] in names[base['view']], (counter,row['mode'],base['view'])
            equivalent(row['state'],base['state'],stats)
        print('Web cameras agree with Unreal. Worst position and velocity deviations',stats)
    elif action=='prepare':
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_text(''.join(f'{t} {key} {int(shot)}\n' for t,key,shot in plan(directed)))
    else:
        check(path,directed)
