"""Black-box rehearsal countdown and both disconnects through the bridge protocol."""
from pathlib import Path
import json
import subprocess
import sys

exe=Path(sys.argv[1])
driver=['node',Path(__file__).with_name('worker.mjs'),exe] if exe.suffix=='.mjs' else [exe]
proc=subprocess.Popen(driver,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
log=[]
def send(line,expected=0):
    global state
    proc.stdin.write(line+'\n')
    proc.stdin.flush()
    result=json.loads(proc.stdout.readline())
    assert result['result']==expected,(line,result['message'])
    state=result['state']
    if not expected and line.startswith(('branch','restore','reset')):log.clear()
    log.extend(result['events'])
    return result
def action(code):
    target=4 if code in (7,8) else 1
    send(f'cmd {state["tick"]} {state["sequence"]+1} 1 {target} {code} 0')
def step(tick):
    send(f'advance {tick} 0')

try:
    send('read')
    # Deterministic short recording from the pre-service v2 model. It must
    # not replace the current rehearsal when the declared pack changes.
    initial=state
    old=(Path(__file__).parent/'fixtures/rehearsal_v2.txt').read_text().strip()
    assert 'umbilical' in initial and 'plug' in initial
    send('restore '+old,8)
    assert initial==state
    for code in (1,2,3):action(code)
    step(550)
    assert state['arm']==.5 and state['umbilical']==state['plug']==0
    step(700)
    assert state['arm']==1 and state['umbilical']==0
    step(930)
    assert state['arm']==1 and state['umbilical']==.5 and state['met']==-13.5
    action(4)
    held=state
    prior=send('save')['save']
    step(1530)
    assert state['world']==held['world']+30 and state['met']==held['met']
    assert state['r']!=held['r'] and state['wind']!=held['wind']
    assert state['umbilical']==held['umbilical'] and state['arm']==1 and state['plug']==0
    assert state['mass']==held['mass'] and not state['firing']
    action(7)
    frozen=state
    step(2000)
    assert state==frozen
    action(8)
    action(5)
    step(1660)
    assert state['met']==-7 and state['umbilical']==1 and not state['firing']
    assert not state['habitat']['external'] and state['habitat']['service']
    step(1800)
    assert state['releaseTick']=='1800' and state['plug']==0 and state['firing']==3
    step(1808)
    assert 0<state['plug']<1
    half=state
    recorded=send('save')['save']
    step(1820)
    assert state['plug']==1
    after=state
    kinds=[e['kind'] for e in log]
    expected=['arm-moving','arm-clear','umbilical-moving','hold','resume','umbilical-clear',
              'ignition','release','plug-free','plug-parked']
    assert [key for key in kinds if key in expected]==expected,kinds
    send('restore '+recorded)
    assert state==half
    step(1820)
    assert state==after
    send('restore '+prior)
    assert state==held
    action(5)
    step(1200)
    assert state['releaseTick']=='1200' and state['plug']==0
    assert sum(e['kind']=='ignition' for e in log)==1
    print('Two arm drives, 30 s weather hold, pause, both plug poses, replay, earlier release and model guard passed.')
finally:
    proc.stdin.close()
    assert proc.wait(timeout=5)==0
