"""Two ground vetoes, one crew reply and delayed cabin data on the real pilot."""
import json
from pathlib import Path
from portable import pilot_args
import subprocess
import sys


def exercise(exe):
    with subprocess.Popen(pilot_args(exe),stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as proc:
        s={}
        def send(line,status=0):
            nonlocal s
            proc.stdin.write(line+'\n')
            proc.stdin.flush()
            result=json.loads(proc.stdout.readline())
            assert result['result']==status,(line[:55],result['message'],status)
            if status: assert s==result['state']
            s=result['state']
            return result
        def cmd(action,value=0,target=3,status=0,actor=0):
            send(f"cmd {s['tick']} {s['sequence']+1} {actor or s['role']} {target} {action} {value}",status)
        def role(i): cmd(11,i)
        def to(tick): send(f'advance {tick} 0')
        def r(): return s['range']
        def p(): return r()['packet']
        def check(h):
            for k in ['airPa','co2Pa','o2Pa','charge','drawnW','kelvin','alarms','switches','occupants','reserve','powered']:
                assert p()[k]==h[k],(k,p()[k],h[k])
        send('read')
        role(8)
        assert p() is None and not r()['crewVeto']
        initial=s['habitat']
        to(7)
        check(initial)
        cmd(51,2,status=1)
        for action in [3,4,5,6,18,19,52]:cmd(action,status=6)
        cmd(51,target=1,status=6)
        role(1)
        cmd(51,status=6)
        cmd(52,target=1,status=5)
        cmd(1,target=1)
        assert p()['occupants']==0
        to(10)
        board=s['habitat']
        cmd(17,target=1)
        to(16)
        check(board)
        assert p()['occupants']==7 and p()['belts']==6
        role(8)
        cmd(51)
        assert r()['crewVeto'] and not r()['veto'] and r()['manual']
        role(1)
        cmd(52,target=1,status=5)
        cmd(17,target=1)
        cmd(2,target=1)
        cmd(52,target=1)
        cmd(52,target=1,status=5)
        assert p()['reply'] is None
        role(8)
        to(24)
        assert not r()['canReviewCrew']
        cmd(51,1,status=5)
        to(25)
        assert p()['reply']=='16' and r()['canReviewCrew']
        cmd(51,1)
        assert not r()['crewVeto'] and not r()['cleared']
        role(2)
        cmd(18)
        to(75)
        assert r()['cleared']
        cmd(3)
        to(528)
        role(8)
        cmd(51)
        assert s['hold'] and r()['crewVeto'] and p()['checks']==31
        t=s['met']
        # A reply to a different request can never clear a later one.
        to(550)
        assert not r()['canReviewCrew']
        cmd(51,1,status=5)
        role(3)
        cmd(19)
        role(2)
        cmd(18)
        to(600)
        assert r()['approved']==28 and r()['answered']==31 and not r()['cleared']
        cmd(5,status=5)
        role(1)
        cmd(52,target=1)
        cmd(52,target=1,status=5)
        save=send('save')['save']
        role(8)
        to(620)
        assert s['met']==t and p()['checks']==31 and r()['canReviewCrew']
        final=s
        send('restore '+save)
        role(8)
        to(620)
        assert s==final
        cmd(51,1)
        assert r()['veto'] and not r()['crewVeto'] and not r()['approved']
        role(3)
        cmd(19,1)
        role(2)
        cmd(5,status=5)
        cmd(18)
        to(670)
        assert r()['cleared']
        cmd(5)
        role(8)
        to(4000)
        cmd(51,status=5)
        assert len(r()['plot'])==121
        row=r()['plot'][-1]
        assert row[0]==int(p()['tick'])
        for actual,k,m in zip(row[8:],['airPa','co2Pa','o2Pa','charge','drawnW','kelvin'],[1,100,1,1e5,10,100]):
            assert abs(actual-p()[k]*m)<=.50001,(k,actual,p()[k]*m)
        assert len(row)==14
        to(24000)
        last=p()
        assert not r()['fresh'] and not r()['plot']
        to(34000)
        assert p()==last and not r()['fresh']
        to(121000)
        assert r()['fresh']
        role(1)
        to(121001)
        old=p()
        cmd(21,-8,target=1)
        assert s['habitat']['switches']&8==0 and old['switches']&8
        role(8)
        to(121009)
        assert p()['switches']&8
        to(121010)
        switched=s['habitat']
        to(121015)
        check(switched)
        assert not p()['switches']&8 and r()['fresh']
        print('Preflight interlocks, dual NO GO, physical restraint, delayed crew reply, archive, launch, outage and orbital switch passed')
        proc.stdin.close()


if __name__=='__main__': exercise(Path(sys.argv[1]))
