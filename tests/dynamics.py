"""Read-only range tracking, independent reference and dated ground reports."""
import json
import math
from pathlib import Path
import subprocess
import sys
from portable import pilot_args


def dot(a,b): return sum(x*y for x,y in zip(a,b))
def unit(a): return [x/math.hypot(*a) for x in a]
def sub(a,b): return [x-y for x,y in zip(a,b)]
def cross(a,b): return [a[i-2]*b[i-1]-b[i-2]*a[i-1] for i in range(3)]


def verify(q,nominal,measured,tick):
    d=q['sample']
    assert int(d['tick'])==tick and int(d['received'])==tick+5
    r,v=measured['r'],measured['v']
    radial=unit(nominal['r'])
    normal=unit(cross(nominal['r'],nominal['v']))
    transverse=cross(normal,radial)
    lon=math.degrees(math.atan2(r[1],r[0]))-tick/20*360/86164.09054
    lat=math.degrees(math.asin(r[2]/math.hypot(*r)))
    assert abs(d['longitude']-(lon+180)%360+180)<1e-7 and abs(d['latitude']-lat)<1e-7
    assert abs(d['altitude']-math.hypot(*r)+6378136.6)<1e-6
    assert abs(d['speed']-math.hypot(*v))<1e-7
    dr=sub(r,nominal['r'])
    p=d['offset']
    for axis,name in zip([radial,transverse,normal],['radial','transverse','normal']):
        assert abs(p[name]-dot(dr,axis))<1e-6,(p,name,dr)
    assert abs(p['distance']-math.hypot(*dr))<1e-6
    assert abs(p['deltaV']-math.hypot(*sub(v,nominal['v'])))<1e-6
    assert abs(p['altitude']-math.hypot(*nominal['r'])+6378136.6)<1e-6
    assert abs(p['speed']-math.hypot(*nominal['v']))<1e-6
    assert abs(p['distance']-math.hypot(p['radial'],p['transverse'],p['normal']))<1e-6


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
        def q(): return s['range']['tracking']
        def start():
            for action in (1,2,3): cmd(action,target=1)
            role(10)
        send('read')
        original=send('save')['save']
        role(10)
        assert q()['sample'] is None and not q()['canFlag'] and not q()['mask']
        cmd(55,-1,status=1)
        cmd(55,1.5,status=1)
        cmd(55,1,status=5)
        cmd(56,status=5)
        cmd(56,1,status=6)
        cmd(56,0,target=1,status=6)
        for action in [3,4,5,6,18,19,51,52,53,54]: cmd(action,status=6)
        role(1)
        cmd(55,1,status=6)
        start()
        to(1204)
        assert q()['sample'] is None and not q()['fresh']
        to(1205)
        assert q()['sample']['tick']=='1200' and q()['fresh'] and q()['mask']==1
        to(3600)
        plan=s
        to(3605)
        verify(q(),plan,plan,3600)
        assert q()['sample']['apogee']==plan['apogee'] and q()['sample']['perigee']==plan['perigee']
        assert not q()['canFlag'] and q()['forecast']=='powered' and q()['projection'] is None
        cmd(56,status=5)
        to(3980)
        stage=s['parts'][0]
        send('restore '+original)
        cmd(20,2,actor=5)
        start()
        to(3600)
        measured=s
        to(3605)
        verify(q(),plan,measured,3600)
        assert q()['canFlag'] and q()['sample']['offset']['distance']>q()['limit']
        print('T+110 s',q()['sample']['offset'])
        cmd(7,target=4)
        cmd(56,status=5)
        cmd(8,target=4)
        cmd(56)
        alert=q()['flag']
        assert alert['body']==0 and alert['tick']=='3600' and alert['at']=='3605' and not q()['canFlag']
        cmd(56,status=5)
        role(2)
        assert q()['flag']==alert
        cmd(56,1)
        assert q()['flag']['ack']=='3605'
        cmd(56,1,status=5)
        role(10)
        to(3924)
        cmd(55,1,status=5)
        to(3925)
        assert q()['mask']&7==7
        cmd(55,1)
        assert q()['body']==1 and q()['sample']['tick']=='3920' and len(q()['plot'])==1
        assert q()['forecast']=='powered'
        cmd(55,1,status=5)
        to(3980)
        actual=s['parts'][0]
        to(3985)
        verify(q(),stage,actual,3980)
        assert q()['forecast']=='coast' and q()['projection']['tick']=='4580'
        predicted=q()['projection']
        saved=send('save')['save']
        to(4580)
        r=s['parts'][0]['r']
        error=abs(math.hypot(*r)-6378136.6-predicted['altitude'])
        print('HS.1 +30 s, height error (m)',error)
        assert error<20
        to(4605)
        baseline=s
        send('restore '+saved)
        to(4605)
        assert s==baseline
        cmd(55,2)
        assert q()['body']==2 and len(q()['plot'])==1
        cmd(55,0)
        assert q()['sample']['tick']==s['range']['packet']['tick'] and len(q()['plot'])==1
        to(16000)
        last=q()['sample']
        assert last['tick']==s['range']['packet']['tick'] and not q()['contact'] and not q()['fresh']
        assert not q()['canFlag'] and q()['forecast']=='stale' and q()['projection'] is None
        cmd(56,status=5)
        to(16500)
        assert q()['sample']==last and q()['plot']==[]
        send('branch 3601 42')
        assert q()['flag'] is None and q()['body']==0 and q()['sample']['tick']=='3590'
        to(3605)
        verify(q(),plan,measured,3600)
        # A pad escape has no valid nominal ascent reference.
        send('restore '+original)
        cmd(48,1,actor=5)
        for action in (1,2,3): cmd(action,target=1)
        to(1060)
        cmd(4)
        cmd(48,2,target=1)
        role(10)
        to(1200)
        assert q()['fresh'] and q()['sample']['offset'] is None and not q()['canFlag']
        assert all(len(row)==5 for row in q()['plot'])
        cmd(56,status=5)
        print('Passed independent RTN projection, ground track, selected body, alert, stale receiver and replay')
        proc.stdin.close()


if __name__=='__main__': exercise(Path(sys.argv[1]))
