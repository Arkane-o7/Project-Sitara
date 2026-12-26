"""Run the pad route through the portable client exactly as a player can."""
import json
import math
from pathlib import Path
import sys
import subprocess

exe=Path(sys.argv[1])
driver=['node',Path(__file__).with_name('worker.mjs'),exe] if exe.suffix=='.mjs' else [exe]
proc=subprocess.Popen(driver,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
events=[]
def run(line,expected=0):
    global state
    proc.stdin.write(line+'\n')
    proc.stdin.flush()
    reply=json.loads(proc.stdout.readline())
    assert reply['result']==expected,(line,reply['message'])
    state=reply['state']
    if line.startswith(('reset','restore')):events.clear()
    events.extend(k['kind'] for k in reply['events'])
    return reply
def act(code,value=0,expected=0,target=5,actor=1):
    run(f"cmd {state['tick']} {state['sequence']+1} {actor} {target} {code} {value}",expected)
def advance(n,stop=0):
    run(f"advance {int(state['tick'])+n} {stop}")
def move(angle,n):
    act(14,angle)
    advance(n)
    act(14,-1)
def point():
    return state['access']['feet']
def save():
    return run('save')['save']
try:
    run('read')
    act(14,0)
    assert state['access']['feet']==[0,4.25,0]
    act(14,-1)
    act(15,0,5)
    act(14,-2,1)
    act(14,360,1)
    act(14,0,6,actor=4)
    act(14,0,6,target=1)
    move(180,200)
    assert 3.25<=point()[1]<3.5
    move(90,200)
    assert 9<point()[0]<9.3
    move(180,350)
    assert -9.3<point()[1]<-9
    move(270,130)
    assert abs(point()[0])<.4
    move(180,100)
    assert -15.8<point()[1]<-15.4
    move(0,220)
    assert -3.5<point()[1]<-3.25
    run('reset')
    move(0,140)
    assert state['access']['zone']=='lift'
    assert 12.95<point()[1]<13.12
    act(15)
    assert state['access']['direction']==1
    act(15,0,5)
    act(1,0,5,target=1)
    act(14,180,5)
    advance(20)
    assert state['access']['gate']==0 and point()[2]==0
    advance(220)
    assert math.isclose(point()[2],37.53/2,abs_tol=1e-6)
    half=save()
    act(7,0,target=4)
    frozen=state
    advance(200)
    assert frozen==state
    act(8,0,target=4)
    advance(300,1)
    assert state['access']['gate']==1 and point()[2]==37.53
    assert state['access']['direction']==0
    act(15)
    advance(480)
    assert point()[2]==0
    act(15)
    advance(480)
    assert point()[2]==37.53
    run('restore '+half)
    advance(240)
    assert state['access']['direction']==0 and point()[2]==37.53
    move(180,105)
    assert state['access']['zone']=='arm'
    move(90,15)
    assert .3<point()[0]<.54
    move(270,6)
    move(180,100)
    assert state['access']['zone']=='hatch' and 2.85<point()[1]<3.15
    act(15)
    assert state['boarded']
    act(14,0,5)
    act(2,target=1)
    act(3,target=1)
    advance(1600)
    assert state['phase']=='ascent'
    assert events.count('lift-arrived')==1 and events.count('release')==1
    restored=save()
    check=state
    run('restore '+restored)
    assert state==check
    print('Deck, trench, apron, rails, lift interlocks, both directions, pause, hatch, launch and restore passed.')
finally:
    proc.stdin.close()
    proc.wait(timeout=5)
