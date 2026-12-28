"""Drive both engineer routes using the public pilot. Verify role handoff, saves and walls."""
import argparse
import json
import math
import subprocess
from pathlib import Path
from portable import pilot_args
from abort import probes


def exercise(pilot, compare=None):
    enter='cmd 0 1 1 5 50 1'
    probes(pilot,[(enter,0),('cmd 0 2 3 3 49 0',5),('cmd 0 2 3 5 50 0',0),
                  ('cmd 0 3 3 5 14 90',6),('cmd 0 3 3 5 50 0',5)])
    probes(pilot,[('cmd 0 1 1 5 50 7',1),('cmd 0 1 1 5 50 1.1',1),
                  ('cmd 0 1 1 5 50 -1',1),('cmd 0 1 1 1 50 2',6),
                  ('cmd 0 1 1 5 14 30',0),('cmd 0 2 1 5 50 1',5),
                  ('cmd 0 2 1 5 14 -1',0),('cmd 0 3 1 1 1 0',0),
                  ('cmd 0 4 1 5 50 1',5)])
    probes(pilot,[('cmd 0 1 1 3 49 0',0),('cmd 0 2 3 5 50 1',5)])
    probes(pilot,[('cmd 0 1 1 3 11 4',0),('cmd 0 2 4 5 50 2',6)])
    trail=[]
    with subprocess.Popen(pilot_args(pilot),text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE) as proc:
        state={}
        def line(s,code=0):
            nonlocal state
            proc.stdin.write(s+'\n')
            proc.stdin.flush()
            row=json.loads(proc.stdout.readline())
            assert row['result']==code,(s[:64],row['message'],code)
            state=row['state']
            trail.append(row)
            return row
        def cmd(action,value=0,target=5,code=0):
            line(f"cmd {state['tick']} {state['sequence']+1} {state['role']} {target} {action} {value}",code)
        def step(n):
            line(f"advance {int(state['tick'])+n} 0")
        def go(heading,ticks):
            cmd(14,heading)
            step(ticks)
            cmd(14,-1)
            return state['field']['feet']
        line('read')
        crew=state['access']['feet']
        assert 'field' not in state
        cmd(50,1)
        assert state['role']==3 and state['field']['station']==1
        assert state['field']['feet']==[-3.92,-14.3,-.01]
        assert math.isclose(state['field']['plan'],4.18,abs_tol=.001)
        cmd(15)
        assert state['field']['logged']==1
        cmd(15,code=5)
        cmd(14,360,code=1)
        cmd(14,90)
        step(20)
        assert math.isclose(state['field']['feet'][0],-2.61,abs_tol=1e-9)
        assert state['field']['plan']>4.3 and math.isclose(state['field']['recorded'],4.18)
        cmd(15,code=5)
        cmd(7,target=4)
        frozen=state
        step(120)
        assert state==frozen
        cmd(50,4,code=5)
        cmd(8,target=4)
        step(100)
        cmd(14,-1)
        assert state['field']['station']==2
        cmd(15)
        assert state['field']['logged']==3
        assert go(0,200)[1] < -13
        assert go(90,800)[0] <= 6.21
        cmd(50,1)
        go(90,60)
        x,y,_=go(0,150)
        assert abs(x)<.06 and -4.6<y<-4.1
        go(90,124)
        assert state['field']['station']==3
        cmd(15)
        assert state['field']['logged']==7
        cmd(50,4)
        cmd(15)
        assert state['field']['logged']==15
        x,y,z=go(90,360)
        assert 3.7<x<4.1 and y==-18 and z==.015
        x,y,z=go(180,172)
        assert -29.4<y<-29.
        go(90,90)
        assert state['field']['station']==5
        cmd(15)
        assert state['field']['logged']==31
        x,y,z=go(0,500)
        assert -28.1<y<-27.6
        cmd(14,90)
        step(40)
        at=state
        save=line('save')['save']
        step(106)
        future=state
        line('restore '+save)
        assert state==at
        step(106)
        assert state==future
        go(0,194)
        assert state['field']['station']==6
        cmd(15)
        assert state['field']['logged']==63 and state['access']['feet']==crew
        cmd(50,0)
        assert state['role']==3 and 'field' not in state
        cmd(50,5)
        assert state['field']['logged']==63
        assert 2.4<state['field']['recorded']<2.7
        cmd(14,180)
        cmd(11,1,3)
        assert 'field' not in state and state['role']==1
        assert state['access']['feet']==crew
        cmd(1,target=1)
        assert state['boarded']
        cmd(50,4,code=5)
        final=state
        saved=line('save')['save']
        line('restore '+saved)
        assert state==final
        proc.stdin.close()
        assert proc.wait(timeout=20)==0
    if compare:
        peer=probes(compare,[('restore '+save,0),('advance '+future['tick']+' 0',0),
                             ('restore '+saved,0)])
        assert [p['state'] for p in peer]==[at,future,final]
    print(len(trail),'pilot observations. Six physical survey marks, pause, deck limits, open duct, role handoff, restore and boarding.')

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('pilot',type=Path)
    ap.add_argument('--compare',type=Path)
    args=ap.parse_args()
    exercise(args.pilot,args.compare)
