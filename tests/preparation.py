"""Drive three crew through a shared preflight exercise, including a bad seal."""
import json
import math
from pathlib import Path
import subprocess
import sys
from portable import equivalent, pilot_args


def fill_time(p1,p2,outlet):
    """Integrate dt using exit velocity and static density, not the core's expression."""
    gamma=1.4
    def discharge(dp):
        tr=(101325/(101325+dp))**((gamma-1)/gamma)
        mach=math.sqrt(2/(gamma-1)*(1/tr-1))
        return mach/math.sqrt(tr)
    reference=discharge(35463.75)
    dp=(p2-p1)/4096
    return sum(dp*.060/101325/(.00036-outlet*discharge(p1+(i+.5)*dp)/reference)
               for i in range(4096))


def check(exe):
    with subprocess.Popen(pilot_args(exe),stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as proc:
        state={}
        samples=[]
        def send(line,status=0):
            nonlocal state
            proc.stdin.write(line+'\n')
            proc.stdin.flush()
            result=json.loads(proc.stdout.readline())
            assert result['result']==status,(line[:72],result['message'],status)
            if status:
                assert result['state']==state,('mutation on rejection',line)
            state=result['state']
            if not status and 'prep' in state:
                samples.append(state['prep'])
            return result
        def cmd(action,value=0,target=5,status=0,actor=0):
            return send(f"cmd {state['tick']} {state['sequence']+1} {actor or state['role']} {target} {action} {value}",status)
        def prep(value,status=0):
            return cmd(57,value,status=status)
        def seat(i=1):
            return state['prep']['crew'][i-1]
        def advance(n,stop=0):
            return send(f"advance {int(state['tick'])+n} {stop}")
        send('read')
        original=send('save')['save']
        assert 'prep' not in state
        def poses():
            return {m['id']:m for m in state['prep']['rig']}
        prep(0)
        assert {'REC.Fitting','REC.Liner1','REC.Head1','REC.Rig1','REC.Dial1'}<=poses().keys()
        assert 'REC.Suit1' not in poses()
        assert not state['prep']['ready'] and seat()['step']=='change'
        prep(0,5)
        prep(1.5,1)
        prep(4,5)
        prep(5,5)
        cmd(57,1,target=1,status=6)
        cmd(57,1,actor=4,status=6)
        cmd(1,target=1,status=5)
        cmd(14,0,status=5)
        cmd(15,status=5)
        cmd(49,target=3,status=5)
        cmd(50,1,status=5)
        cmd(58,1,status=6)
        cmd(58,0,actor=5,status=1)
        cmd(58,1,actor=5)
        assert seat()['ringFault'] and state['prep']['began']==state['tick']
        prep(1)
        advance(200)
        assert 'REC.Blind1' in poses()
        assert seat()['step']=='donning' and abs(seat()['fraction']-.5)<1e-10
        cmd(13,2,1)
        assert seat(2)['step']=='donning' and state['crew']==2
        advance(201)
        assert seat(2)['step']=='gloves'
        cmd(13,1,1)
        assert seat()['step']=='closing'
        advance(100)
        assert seat()['step']=='test'
        for side in 'LR':
            fore=poses()['REC.Fore'+side+'1']
            upper=poses()['REC.Upper'+side+'1']
            assert -.058<fore['r'][2]-upper['r'][2]<-.055
        prep(3)
        advance(500)
        assert 'REC.Blind1' not in poses() and 'REC.Suit1' in poses() and 'REC.Feed1' in poses()
        for side in 'LR':
            fore=poses()['REC.Fore'+side+'1']
            upper=poses()['REC.Upper'+side+'1']
            # G144 analogue. At full reach both elbow pins rise above
            # the shoulder line. The upper arm length stays unchanged.
            assert .073<fore['r'][2]-upper['r'][2]<.075
            assert abs(math.dist(fore['r'],upper['r'])-math.sqrt(.02**2+.259**2+.017**2))<1e-8
        w,x,y,z=poses()['REC.Dial1']['q']
        assert abs(2*math.degrees(math.atan2(y,w))-(-130+260*seat()['pressurePa']/40000))<.001
        assert 0<seat()['pressurePa']<20000 and seat()['step']=='charging'
        predicted=fill_time(0.,seat()['pressurePa'],.00056)
        assert abs(predicted-25.)<.01,predicted
        held=seat().copy()
        cmd(7,target=4)
        advance(200)
        assert held==seat()
        prep(8,5)
        cmd(8,target=4)
        saved=send('save')['save']
        advance(2600)
        failed=state
        assert seat()['step']=='refit' and seat()['outcome']=='leak'
        assert seat()['pressurePa']==0 and not state['prep']['ready']
        assert seat(2)['step']==seat(3)['step']=='portable'
        assert seat(2)['outcome']==seat(3)['outcome']=='pass'
        send('restore '+saved)
        advance(2600)
        assert failed==state
        print(exe.name,'leak, zero pressure, two colleagues ready, exact restore')
        prep(2)
        assert not seat()['ringFault']
        advance(100)
        assert seat()['step']=='test'
        prep(3)
        straight=poses()['REC.ForeR1']['r']
        start_fill=send('save')['save']
        advance(10)
        quarter=poses()['REC.ForeR1']['r']
        advance(10)
        half=poses()['REC.ForeR1']['r']
        assert straight[2]<quarter[2]<half[2]
        prep(8)
        assert poses()['REC.ForeR1']['r']==half
        reversing=send('save')['save']
        advance(10)
        assert poses()['REC.ForeR1']['r']==quarter
        advance(10)
        returned=poses()
        assert returned['REC.ForeR1']['r']==straight
        send('restore '+reversing)
        advance(20)
        assert returned==poses()
        send('restore '+start_fill)
        advance(100)
        p=seat()['pressurePa']
        assert 2900<p<3050,p
        prep(8)
        advance(220)
        assert seat()['step']=='test' and seat()['outcome']=='stopped'
        prep(3)
        result=advance(3000,1)
        assert seat()['step']=='relief' and seat()['outcome']=='pass'
        assert any(e['kind']=='suit-pass' for e in result['events'])
        duration=seat()['fillSeconds']
        assert abs(seat()['pressurePa']-35463.75)<1.e-6
        # Only the measured interval. Allow for two sampled crossings.
        integral=fill_time(10132.5,35463.75,.000020)
        assert abs(duration-integral)<.051,(duration,integral)
        advance(400)
        assert seat()['step']=='fan' and seat()['pressurePa']==0
        prep(4)
        advance(60)
        assert state['prep']['ready'] and seat()['step']=='portable'
        assert not state['boarded']
        print('checked rise',duration,'s vs integral',round(integral,4),'s, three fans ready')
        def trip():
            return state['prep']['trip']
        prep(5)
        assert trip()['stage']=='ride'
        prep(5,5)
        advance(110)
        assert 4<trip()['speed']<=5 and 9<trip()['distance']<19,trip()
        assert trip()['rear'][0]<0 and trip()['rear'][1]<-90
        assert 0<trip()['steer']<.25 and trip()['heading']<0
        before=trip().copy()
        prep(10)
        advance(100)
        stopped=trip().copy()
        assert stopped['hold'] and stopped['brake'] and stopped['speed']==0 and not stopped['door']
        assert abs(stopped['distance']-before['distance']-before['speed']**2/3)<.003
        advance(100)
        assert stopped==trip()
        prep(11)
        road=send('save')['save']
        advance(500)
        end=state
        assert trip()['stage']=='parked' and trip()['door']==1 and not trip()['speed'],trip()
        assert abs(trip()['rear'][0]+26.1)<1.e-8 and abs(trip()['rear'][1]+23.6)<1.e-8
        # Independent quadrature along the photographed approach reconstruction.
        h=math.pi/2/4096
        arc=sum(h*math.hypot(26.1*math.cos(h*(i+.5)),21.6*math.sin(h*(i+.5))) for i in range(4096))
        assert abs(arc+60.9-trip()['distance'])<.001
        send('restore '+road)
        advance(500)
        assert state==end
        prep(5)
        prep(10)
        waiting=trip().copy()
        advance(60)
        assert waiting==trip() and not waiting['brake']
        prep(11)
        heights=[]
        for _ in range(100):
            advance(20)
            heights.append(trip()['feet'][2])
            if trip()['stage']=='deck':
                break
        assert all(a<=b for a,b in zip(heights,heights[1:]))
        site=Path(__file__).resolve().parents[1]/'missions/gaganyaan/ground.json'
        delta=json.loads(site.read_text())['fields']['pedestal_height']['value']
        assert min(heights)==-delta and max(heights)==0 and len(heights)<100,heights
        assert trip()['feet']==state['access']['feet']
        print('held and resumed',round(arc+60.9,3),'m drive, stairs and deck in',len(heights),'s')
        prep(5)
        assert 'prep' not in state and state['access']['suited'] and not state['boarded']
        prep(0,5)
        cmd(14,0)
        advance(125)
        cmd(14,-1)
        assert state['access']['zone']=='lift'
        cmd(15)
        advance(480)
        assert state['access']['feet'][2]==37.53
        send('restore '+original)
        prep(0)
        cmd(11,8,target=3)
        assert all(s['assisted'] for s in state['prep']['crew'])
        advance(2500)
        assert state['prep']['ready']
        prep(5,6)
        cmd(11,1,target=3)
        assert not seat()['assisted']
        send('restore '+original)
        prep(0)
        prep(6)
        advance(50)
        assert state['prep']['delegate']
        prep(7)
        advance(600)
        assert not state['prep']['delegate'] and seat()['step']=='gloves'
        prep(9)
        assert 'prep' not in state and not state['boarded']
        for action in (1,2,3):
            cmd(action,target=1)
        assert state['phase']=='countdown'
        prep(0,5)
        print('handoff, skip to pad and direct countdown passed')
        proc.stdin.close()
        assert proc.wait(timeout=6)==0
        return samples


if __name__=='__main__':
    values=[check(Path(exe)) for exe in sys.argv[1:]]
    assert values
    for v in values[1:]:
        equivalent(values[0],v,{})
        print(len(v),'preparation samples compared')
