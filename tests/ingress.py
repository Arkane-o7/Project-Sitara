"""Manual ingress and readiness through the same public protocol as both games."""
import json
from pathlib import Path
import subprocess
import sys

exe=Path(sys.argv[1])
driver=['node',Path(__file__).with_name('worker.mjs'),exe] if exe.suffix=='.mjs' else [exe]
proc=subprocess.Popen(driver,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
events=[]
def read(line,expected=0):
    global state,access
    proc.stdin.write(line+'\n')
    proc.stdin.flush()
    reply=json.loads(proc.stdout.readline())
    assert reply['result']==expected,(line,reply['message'],expected)
    state=reply['state']
    access=state['access']
    if line.startswith(('reset','restore')):events.clear()
    events.extend(k['kind'] for k in reply['events'])
    return reply

def act(code,value=0,expected=0,actor=1,target=1):
    read(f"cmd {state['tick']} {state['sequence']+1} {actor} {target} {code} {value}",expected)

def advance(ticks):
    read(f"advance {int(state['tick'])+ticks} 0")

def walk(angle,ticks):
    act(14,angle,target=5)
    advance(ticks)
    act(14,-1,target=5)

def board():
    walk(0,140)
    act(15,target=5)
    advance(480)
    walk(180,160)
    assert access['zone']=='hatch'

try:
    read('read')
    act(16,expected=5)
    act(17,expected=5)
    board()
    act(16,actor=4,expected=6)
    act(16,target=3,expected=6)
    act(16)
    act(14,0,expected=5,target=5)
    act(1,expected=5)
    act(16,expected=5)
    advance(10)
    assert access['outer']==[0,.115,0] and access['inner']==[0,0,0]
    advance(30)
    assert access['outer']==[1.12,.115,0] and access['inner']==[0,0,0]
    act(15,target=5,expected=5)
    act(7,target=4)
    held=state
    advance(200)
    assert state==held
    act(8,target=4)
    advance(21)
    assert 0<access['inner'][0]<.86 and access['door']==1
    mid=read('save')['save']
    advance(19)
    openState=state
    assert access['inner']==[.86,.186,0] and access['door']==0
    assert not access['sealed']
    read('restore '+mid)
    advance(19)
    assert state==openState
    act(1,expected=5)
    act(13,2)
    act(15,target=5)
    assert state['boarded'] and access['manual'] and access['restraints']==0
    act(2,expected=5)
    act(17)
    assert access['restraints']==2
    advance(89)
    assert access['restraints']==7 and not access['assist']
    act(2,expected=5)
    act(13,3)
    act(17)
    assert access['restraints']==3
    act(16)
    advance(40)
    assert access['inner']==[0,0,0] and access['outer']==[1.12,.115,0]
    act(2,expected=5)
    advance(40)
    assert access['sealed'] and not access['door']
    act(2,expected=5)
    act(17)
    act(2)
    act(16,expected=5)
    act(17,expected=5)
    act(3)
    advance(1600)
    assert state['phase']=='ascent'
    act(16,expected=5)
    act(17,expected=5)
    for name in ['hatch-open','hatch-sealed','cabin-ready','count-start','release']:
        assert events.count(name)==1,(name,events)
    check=state
    saved=read('save')['save']
    read('restore '+saved)
    assert state==check
    read('reset')
    board()
    act(16)
    advance(80)
    act(16)
    advance(80)
    walk(0,50)
    assert access['zone']=='arm'
    act(1)
    assert access['sealed'] and access['restraints']==7 and not access['manual']
    print('Cover travel, pause, restore, assisted seats, independent buckles, poll interlocks, return and launch passed.')
finally:
    proc.stdin.close()
    proc.wait(timeout=5)
