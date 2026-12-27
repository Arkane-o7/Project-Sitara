"""Exercise a manual launch decision through the actual flight protocol."""
from pathlib import Path
import json
import subprocess
import sys
import math

exe=Path(sys.argv[1])
command=[exe] if exe.suffix!='.mjs' else ['node',Path(__file__).with_name('worker.mjs'),exe]
process=subprocess.Popen(command,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
state={}

def tx(line,status=0):
    global state
    process.stdin.write(line+'\n')
    process.stdin.flush()
    reply=json.loads(process.stdout.readline())
    assert reply['result']==status,(line,reply['result'],reply['message'])
    if status!=0: assert state==reply['state']
    state=reply['state']
    return reply

def act(action,value=0,status=0,actor=None,target=3):
    return tx('cmd %s %d %d %d %d %s'%(state['tick'],state['sequence']+1,
        actor or state['role'],target,action,value),status)
def advance(t): return tx('advance %d 0'%t)
def role(r): act(11,r)
def desk(): return state['range']

try:
    tx('read')
    act(18,status=6)
    role(2)
    assert desk()['packet'] is None and not desk()['fresh']
    act(3,status=5)
    act(18)
    act(18,status=5)
    advance(49)
    assert desk()['active'] and desk()['answered']==15
    advance(50)
    assert not desk()['active'] and desk()['approved']!=31
    assert not desk()['approved']&1 and not desk()['cleared']
    act(3,status=5)
    role(1)
    act(1,target=1)
    act(2,target=1)
    act(3,status=6)
    role(2)
    act(18)
    mid=advance(80)['state']
    partial=tx('save')['save']
    advance(100)
    assert desk()['cleared'] and desk()['approved']==31
    good=state
    tx('restore '+partial)
    assert state==mid
    advance(100)
    assert state==good
    act(3)
    advance(570)
    assert 0<state['arm']<1
    assert state['range']['packet']['tick']=='560'
    role(3)
    act(19,0)
    assert desk()['veto'] and state['hold'] and not state['polled']
    assert not desk()['answered'] and not desk()['approved']
    assert desk()['packet']['checks']==31
    fixed=state['met'],state['arm']
    act(19,1,status=5) # needs a newly acquired sample
    act(5,status=6)
    act(8,status=5)
    act(7,target=4)
    frozen=state
    advance(780)
    assert state==frozen
    act(8,target=4)
    advance(590)
    assert desk()['canReview']
    role(1)
    assert state['hold'] and desk()['veto']
    act(5,status=6)
    role(2)
    act(5,status=5)
    act(19,1,status=6)
    assert desk()['packet']['checks']==31
    role(3)
    act(19,1)
    assert not desk()['veto'] and not desk()['cleared']
    role(2)
    act(5,status=5)
    act(18)
    advance(640)
    assert desk()['cleared'] and desk()['approved']==31
    wait=tx('save')['save']
    role(1)
    advance(1170)
    assert state['hold'] and fixed==(state['met'],state['arm'])
    assert state['releaseTick'] is None
    assert state['world']-570/20==30
    assert state['padWind']!=frozen['padWind']
    role(2)
    assert desk()['heldSince']=='570'
    act(5)
    assert not state['hold']
    launch=advance(1900)
    assert [e['kind'] for e in launch['events']].count('release')==1
    assert state['releaseTick']=='1900'
    assert desk()['packet']['firing']==0
    assert 'release' not in [row['kind'] for row in desk()['notices']]
    at0=state
    advance(1905)
    sample=desk()['packet']
    assert sample['tick']=='1900' and sample['received']=='1905'
    assert 'release' in [row['kind'] for row in desk()['notices']]
    assert sample['firing']==3 and sample['altitude']==at0['altitude']
    assert sample['thrust']==at0['thrust']
    assert sample['velocity']==at0['speed']
    assert math.isclose(sample['wind'],math.hypot(*at0['padWind']))
    act(4,status=5)
    act(18,status=5)
    advance(2800)
    assert desk()['fresh'] and len(desk()['plot'])==121
    assert all(len(row)==8 for row in desk()['plot'])
    assert desk()['plot'][-1][0]==int(desk()['packet']['tick'])
    advance(14000)
    assert not desk()['fresh'] and not desk()['contact']
    last=desk()['packet']
    advance(14800)
    assert last==desk()['packet']
    assert not desk()['plot']
    tx('restore '+wait)
    fork=tx('branch 640 42')
    assert desk()['cleared'] and state['hold']
    act(6)
    assert state['phase']=='scrub' and state['cause']=='count-scrubbed'
    assert not state['hold'] and not state['polled'] and desk()['heldSince'] is None
    assert not desk()['active'] and not desk()['cleared'] and state['releaseTick'] is None
    role(1)
    assert state['phase']=='scrub' and state['rate']==0
    assert tx('restore '+wait)['state']['phase']=='countdown'
    role(4)
    act(5,status=6)
    act(1,status=6,target=1)
    print('Delayed station telemetry, manual authority, poll, veto, 30s hold, pause, recovery, one launch, stale link and sibling scrub passed.')
finally:
    process.stdin.close()
    process.wait(timeout=5)
