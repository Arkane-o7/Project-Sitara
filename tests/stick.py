"""Exercise body-relative steering, stabilization and replay in both pilots."""
import json
import math
from workshop import compare
from airframe import HOP, STACK

def programme(send):
    def ask(command,ok=True):
        reply=json.loads(send('shop '+command))
        assert (reply['result']==0)==ok,(command,reply.get('message'))
        return reply
    def run(command,ok=True):
        return ask(command,ok)['state']
    def launch(stack=HOP):
        run(stack)
        run('go')
    def fly(p=0,y=0,r=0,hold=1,l=100,auto=0,slew=0,jets=1):
        return run(f'stick {p} {y} {r} {hold} {l} {auto} {slew} {jets}')
    def step(n):return run('step '+str(n))
    def angle(a,b):
        dot=abs(sum(x*y for x,y in zip(a['q'],b['q'])))
        return math.degrees(2*math.acos(min(1,dot)))
    launch()
    ready=fly()
    assert ready['stick']['mode']==1 and not ready['assisted'] and not ready['automatic']
    for bad in ('101 0 0 1 100 0 0','0 -101 0 1 40 1 0','0 0 101 1 0 0 -1',
                '0 0 0 10 0 0 0','0 0 0 1 101 0 0','0 0 0 1 55 2 0',
                '0 0 0 1 0 0 -2','-1 0 0 0 0 1 1 junk','0 0 0 1 98 0'):
        assert run('stick '+bad+' 1',False)==ready
    for bad in ('stick 0 0 0 1 80 1 0 2','stick 0 0 0 1 100 0 0','roll 1','nextcue'):
        assert run(bad,False)==ready
    for axis,heading in [((100,0),90),((-100,0),270),((0,100),180),((0,-100),0)]:
        launch()
        fly(*axis)
        turning=step(20)
        assert abs((turning['yaw']-heading+180)%360-180)<.5,(axis,turning['yaw'])
        assert 76<turning['pitch']<88
        release=fly()
        stop=step(85)
        assert angle(release,stop)<.15,(angle(release,stop),stop['rates'])
        assert max(map(abs,stop['rates']))<.15
        review=ask('review 20')
        assert review['preview']==release and review['state']==stop
        assert ask('review 20 before')['preview']==turning
        assert run('branch 20 before')==turning
        fly(hold=0)
        drift=step(50)
        assert angle(turning,drift)>12
    launch()
    fly(r=100)
    roll=step(65)
    assert roll['roll']>15
    fly()
    leveled=step(90)
    assert abs(leveled['roll'])<.25
    fly(100)
    sideways=step(18)
    assert abs(sideways['yaw']-90)>45,sideways['yaw']
    # A fuel-limited drift after releasing the stick persists regardless
    # of how the client groups the actual time steps.
    def sequence(group):
        launch()
        fly(p=20,y=-16,r=40,hold=0)
        step(10)
        fly(hold=0,l=90,slew=-1)
        for n in group:
            s=step(n)
        return s
    rolled=sequence([10,10,30])
    assert rolled==sequence([50]) and rolled['lever']==0
    assert rolled['roll']>2 and rolled['stick']['torque']==[0,0,0]
    # The lever ramps on the flight clock, with flow integrated once per tick.
    launch()
    fly(l=60,slew=-1,jets=0)
    half=step(10)
    assert half['lever']==40
    assert abs(half['fuel'][0]-(16500-.49*.5*110000/388))<1e-7
    fly(l=40,slew=1,jets=0)
    high=step(40)
    assert high['lever']==100
    off=fly(l=0,jets=0)
    coast=step(5)
    assert coast['fuel']==off['fuel'] and not coast['thrust']
    # A single fixed-axis motor has no differential roll capability.
    # With no jets, asking for roll cannot spend fuel or spin it up.
    launch()
    fly(l=0,r=100,jets=0)
    free=step(1)
    assert abs(free['roll'])<.01 and not free['stick']['flow']
    launch()
    fly(l=0,r=100)
    jet=step(1)
    assert jet['roll']>.5 and jet['stick']['flow']>0
    assert abs(free['fuel'][0]-jet['fuel'][0]-.05*jet['stick']['flow'])<1e-8
    # Translation has no jet force. The lighter tanks change drag acceleration
    # by about 3.5 nm/s over the first tick. Any net thrust of even 0.01 N
    # would exceed this bound by more than a factor of two.
    assert jet['r']==free['r'] and math.dist(jet['v'],free['v'])<1e-8
    assert math.isclose(sum(map(abs,jet['stick']['torque'])),1.8*2000*jet['stick']['flow'])
    launch(STACK)
    fly(y=100)
    heavy=step(1)
    launch()
    fly(y=100)
    light=step(1)
    assert 0<abs(heavy['rates'][1])<abs(light['rates'][1])
    launch(STACK)
    fly(l=0)
    solid=step(40)
    assert solid['boosterThrust'] and not solid['thrust']
    assert run('stage',False)==solid
    guided=run('helm 90 90 100 1 1')
    assert 'stick' not in guided and guided['assisted']
    parked=step(17000)
    assert parked['inserted']
    remaining=parked['fuel'][-1]
    for mode in [2,3,4,5,6,7,8,9]:
        fly(hold=mode,l=0)
        aligned=step(1400)
        assert 0<remaining-aligned['fuel'][-1]<280
        remaining=aligned['fuel'][-1]
        assert aligned['stick']['error']<1.2,(mode,aligned['stick']['error'])
    print('After roll',sideways['yaw'],'deg, yaw rates',heavy['rates'][1],light['rates'][1], 'deg/s')
if __name__=='__main__':
    compare(programme)
