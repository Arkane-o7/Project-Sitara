"""Check physical UE preparation against the live pilot, including pressure, hinges and pad yaw."""
from pathlib import Path
import math
import json
import re
import sys

ROOT=Path(__file__).resolve().parents[1]
def labels():
    recipe=ROOT/'desktop/Source/Sitara/Private/PreparationSteps.inl'
    return re.findall(r'\{TEXT\("([^"]+)"\)',recipe.read_text())

def add(a,b):return [x+y for x,y in zip(a,b)]
def sub(a,b):return [x-y for x,y in zip(a,b)]
def cm(v):return [100*v[1],100*v[0],100*v[2]]
def conj(q):
    w,x,y,z=q
    return [w,-x,-y,-z]

def mul(a,b):
    w,x,y,z=a
    r,s,t,u=b
    return [w*r-x*s-y*t-z*u,w*s+x*r+y*u-z*t,w*t-x*u+y*r+z*s,w*u+x*t-y*s+z*r]

def rot(q,v):return mul(mul(q,[0,*v]),conj(q))[1:]
def axis(angle,dim):
    r=[math.cos(angle/2),0.,0.,0.]
    r[dim]=math.sin(angle/2)
    return r

def check_poses(row):
    state=row['state']
    prep=state.get('prep')
    seats=row['parts']
    label=row['label']
    if not prep or state['role']!=1:
        assert not row['lens'] and row['near']<0 and not seats and row['beams']==0,label
        return 0
    trip=prep.get('trip')
    # Subtract the translated launch-pad datum before comparing poses.
    # Convert ENU and quaternion axes here, independently of renderer code.
    origin=rot(conj(state['site']),sub(state['origin'],state['r']))
    frame=axis(state['railYaw'],3) if trip else [1,0,0,0]
    if not trip:origin[2]-=240.
    expected=set()
    def match(name,r,q):
        expected.add(name)
        measured=seats[name]
        assert measured['sections']>0
        error=math.dist(measured['cm'],cm(add(origin,rot(frame,r))))
        w,x,y,z=mul(frame,q)
        turn=[w,-y,-x,-z]
        angle=min(math.dist(measured['wxyz'],[sign*v for v in turn]) for sign in (1,-1))
        assert error<.002 and angle<2.e-6,(label,name,error,angle)
    for pose in prep['rig']:
        name=pose['id']
        match(name,pose['r'],pose['q'])
        if name.startswith('REC.Suit'):
            pitch=math.radians(-72) if trip else prep['crew'][int(name[-1])-1]['visor']
            hinge=[0,.615,.025]
            turn=axis(pitch,1)
            offset=rot(pose['q'],sub(hinge,rot(turn,hinge)))
            match(name+'.visor',add(pose['r'],offset),mul(pose['q'],turn))
    assert expected==set(seats),(label,expected.symmetric_difference(seats))
    assert row['lens'] and 1.5<row['near']<2. and 2<=row['fov']<=152
    assert abs(math.dist(row['ahead'],[0,0,0])-1.)<.00001
    if trip:
        assert set(row['radiance'])=={'beam','stop','tail'}
        for name,power in row['radiance'].items():
            assert (power>0)==(trip['brake'] if name=='stop' else not state['sunlit']),(label,power,name)
        assert (row['beams']>0)==(not state['sunlit'])
        if trip['stage'] in ('walk','deck'):
            feet=add(origin,rot(frame,trip['feet']))
            feet[2]+=1.56
            assert math.dist(row['eye'],cm(feet))<.002
    return len(expected)

def check(out):
    log=(out/'probe.log').read_text(errors='replace')
    assert 'SITARA preparation complete' in log and ': Error:' not in log
    records={}
    total=0
    for i,name in enumerate(labels()):
        row=json.loads((out/f'preparation-{i:02}.json').read_text())
        assert name==row['label'] and name not in records
        assert (out/f'preparation-{i:02}.png').stat().st_size>1000,name
        assert f'SITARA preparation={i} {name} tick=' in log
        total+=check_poses(row)
        records[name]=row
    def state(label):return records[label]['state']
    def prep(label):return state(label)['prep']
    def suit(label):return prep(label)['crew'][0]
    def trip(label):return prep(label)['trip']
    assert records['offer']['offered'] and records['skip']['offered']
    assert not prep('intro')['delegate'] and prep('auto')['delegate']
    assert state('other')['role']!=1 and prep('other')['ready']
    assert state('back')['role']==1 and prep('back')['ready']
    assert 'prep' not in state('skip') and 'prep' in state('begin')
    assert suit('fault')['ringFault'] and suit('dressing')['step']=='donning'
    assert [state(k)['crew'] for k in ('second','third','first')]==[2,3,1]
    assert suit('first')['step']=='gloves' and suit('rings')['step']=='closing'
    assert suit('sealed')['step']=='test' and suit('sealed')['visor']==0
    assert 7000<suit('leaking')['pressurePa']<7700
    assert state('paused')['paused'] and state('paused')['tick']==state('leaking')['tick']
    assert suit('paused')==suit('leaking')
    assert not state('resume')['paused'] and suit('resume')['step']=='refit'
    assert suit('repair')['step']=='test' and not suit('repair')['ringFault']
    assert suit('abort-fill')['step']=='charging' and suit('vent')['outcome']=='stopped'
    assert suit('test')['step']=='charging' and 21000<suit('test')['pressurePa']<23000
    for label,lens in (('dial','Gauge'),('side','Side'),('reference','Side'),('framed','Side'),('wide','Room')):
        assert records[label]['lens']==lens and state(label)==state('test')
    assert not records['reference']['hud'] and records['framed']['hud']
    assert suit('crew')['step']=='fan' and prep('fan')['ready']
    for label,lens in (('front','Front seat'),('passengers','Crew'),('follow','Follow'),('port','Port'),('starboard','Starboard')):
        assert records[label]['lens']==lens and state(label)==state('ride')
    assert trip('bend')['speed']==5 and trip('brake')['brake'] and 0<trip('brake')['speed']<5
    assert trip('stopped')['speed']==0 and trip('stopped')['hold']
    assert not trip('straight')['hold'] and trip('straight')['speed']>0
    assert trip('door')['stage']=='parked' and trip('door')['door']==1
    assert trip('apron')['stage']=='walk' and trip('rest')['hold']
    assert trip('rest')['feet']==trip('inside')['feet']
    assert not trip('flight')['hold'] and trip('flight')['progress']>trip('rest')['progress']
    assert trip('deck')['stage']=='deck'
    assert records['walk']['onFoot'] and not records['walk']['offered']
    assert state('walk')['access']['suited'] and not state('walk')['boarded'] and 'prep' not in state('walk')
    print(len(records),'UE views,',total,'visible poses. Ring fault, vent, retry, delegation, brake, stairs and lift handoff passed.')

if __name__=='__main__':check(Path(sys.argv[2]))
