"""Check local storm physics, acquisition, archive and launch interlocks."""
import math
import json
from pathlib import Path
from portable import pilot_args
import subprocess
import sys


def rain_column(s):
    # Independent fine quadrature from the survey pier to the pad.
    e,n,_=s['range']['optical']['pier']
    a=s['railYaw']
    east=e*math.cos(a)-n*math.sin(a)
    north=n*math.cos(a)+e*math.sin(a)
    cell=s['storm']
    def beta(t):
        dist=math.hypot(east*t-cell['east'],north*t-cell['north'])
        u=min(1,max(0,(dist-1150)/2130))
        return -math.log(.05)/3000*(1-u*u*(3-2*u))
    assert abs(cell['extinction']-beta(0))<1e-10
    average=sum(beta((i+.5)/1000) for i in range(1000))/1000
    assert abs(cell['lensExtinction']-average)<4e-7
    return math.exp(-average*math.hypot(e,n))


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
        send('read')
        role(9)
        cmd(53,2,status=1)
        cmd(54,status=6)
        cmd(54,1,actor=5,status=1)
        cmd(54,target=1,actor=5,status=6)
        cmd(53,target=1,status=6)
        for action in [3,4,5,6,18,19,51,52]: cmd(action,status=6)
        role(1)
        cmd(53,status=6)
        cmd(1,target=1)
        cmd(2,target=1)
        cmd(3,target=1)
        to(528)
        role(9)
        cmd(7,target=4)
        cmd(54,actor=5,status=5)
        cmd(8,target=4)
        before=p()
        assert before['checks']==31 and before['cellRange'] is None
        frozen=s['met'],s['arm']
        cmd(54,actor=5)
        assert r()['weatherVeto'] and not r()['canReviewWeather'] and s['hold']
        assert p()==before
        assert r()['notices'][0]['kind']=='squall-start'
        cmd(54,actor=5,status=5)
        cmd(53,status=5)
        cmd(53,1,status=5)
        to(534)
        assert before==p()
        to(535)
        assert p()['tick']=='530' and 4500 < p()['cellRange'] < 4700 and p()['checks']==23
        role(2)
        cmd(18)
        to(585)
        assert r()['approved']==23 and not r()['cleared']
        cmd(5,status=5)
        role(1)
        cmd(5,status=6)
        role(9)
        cmd(9,1000,target=4)
        assert s['rate']==100
        # First discharge at 48.55 s arrives with the next sweep at tick 1505.
        to(1504)
        assert not p()['flashes'] and not any(e['kind']=='weather-flash' for e in r()['notices'])
        to(1505)
        assert p()['flashes']==1 and p()['lastFlash']=='1499'
        assert r()['notices'][0]['kind']=='weather-flash'
        to(3520)
        assert s['padWind'][0]<-12
        approach=rain_column(s)
        direct=s['padWind']
        to(3525)
        assert p()['tick']=='3520' and math.isclose(p()['wind'],math.hypot(*direct))
        assert math.isclose(p()['eastWind'],direct[0]) and math.isclose(p()['northWind'],direct[1])
        assert p()['shear']>10 and p()['flashes']>=1 and p()['lastFlash'] is not None
        assert not r()['canReviewWeather']
        save=send('save')['save']
        to(6530)
        assert 400 < s['storm']['distance'] < 1200 and s['storm']['overcast']>.8
        minimum=rain_column(s)
        assert .16<minimum<.27
        to(9535)
        departure=rain_column(s)
        assert departure<approach
        print('Lens transmission on approach / centre / departure',approach,minimum,departure)
        assert p()['eastWind']>6
        assert s['hold'] and frozen==(s['met'],s['arm'])
        peak=s
        send('restore '+save)
        to(9535)
        assert peak==s
        # The departing cell has crossed 5 km. The last discharge still
        # prevents review until its separate electrical exclusion expires.
        to(528+640*20)
        assert p()['cellRange']>5000 and p()['flashes']==7 and p()['holdSeconds']>20
        assert p()['wind']<r()['windLimit'] and not r()['canReviewWeather']
        cmd(53,1,status=5)
        ready=int(p()['lastFlash'])+240*20
        assert abs(int(p()['tick'])+20*p()['holdSeconds']-ready)<1e-7
        to(ready)
        assert s['rate']==1 and not r()['canReviewWeather']
        cmd(53,1,status=5)
        to((ready+9)//10*10+5)
        assert r()['canReviewWeather']
        to(18535)
        assert r()['canReviewWeather'] and s['rate']==1 and p()['checks']==31
        assert rain_column(s)==1.
        assert p()['flashes']>=3 and p()['holdSeconds']==0
        assert len(r()['plot'])==121
        row=r()['plot'][-1]
        assert len(row)==14 and row[0]==int(p()['tick'])
        for value,k in zip(row[8:],['eastWind','northWind','wind2km','wind6km','shear','overcast']):
            assert abs(value-p()[k]*1000)<.50001
        cmd(53,1)
        assert not r()['weatherVeto'] and not r()['cleared']
        cmd(53)
        cmd(53,1,status=5)
        to(18545)
        cmd(53,1)
        role(2)
        cmd(5,status=5)
        cmd(18)
        to(18595)
        assert r()['cleared']
        cmd(5)
        to(21000)
        assert s['phase']=='ascent'
        role(9)
        cmd(53,status=5)
        cmd(54,actor=5,status=5)
        send('branch 527 42')
        assert s['storm'] is None and not r()['weatherVeto'] and not s['hold']
        to(960)
        assert not r()['canSquall']
        cmd(54,actor=5,status=5)
        to(1200)
        assert s['phase']=='ascent'
        send('reset 100 43')
        cmd(48,1,actor=5)
        cmd(54,actor=5,status=5)
        cmd(48,0,actor=5)
        role(2)
        cmd(18)
        to(19)
        cmd(54,actor=5)
        assert not r()['active'] and r()['weatherVeto'] and s['storm']['north']==600
        cmd(48,1,actor=5,status=5)
        to(20)
        role(9)
        cmd(53,1,status=5)
        to(1200)
        assert r()['packet']['flashes']==1
        send('reset 300 44')
        cmd(49)
        cmd(54,actor=5,status=5)
        send('reset 301 45')
        cmd(1,target=1)
        cmd(2,target=1)
        cmd(3,target=1)
        role(3)
        cmd(19)
        to(23)
        cmd(54,actor=5)
        assert r()['weatherVeto'] and r()['veto']
        cmd(19,1)
        assert not r()['veto'] and r()['weatherVeto']
        role(2)
        cmd(6)
        assert s['phase']=='scrub' and s['rate']==0
        print('Passed delayed wind, gust reversal, lightning, NO GO, replay, guarded re-poll, liftoff, branch, drill guards and scrub')
        proc.stdin.close()


if __name__=='__main__': exercise(Path(sys.argv[1]))
