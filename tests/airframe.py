"""Fly individual parts. Check conservation using a separate mass ledger."""
import json
import math
from workshop import compare, SCOUT

# build parts <payload> <strap count> <strap family> <delay> <stage count>
# Bottom up. Each stage is engine, count, separator above, fins, tank count,
# then one type, fill percentage pair per tank in physical order.
HOP = 'build parts 0 0 0 0 1 1 1 0 0 1 3 75'
STACK = 'build parts 0 2 1 0 2 1 2 1 0 2 2 100 2 100 4 1 0 0 1 4 100'

def programme(send):
    def ask(line, ok=True):
        r=json.loads(send('shop '+line))
        assert (r['result']==0)==ok,(line,r.get('message'))
        return r
    def s(line,ok=True):
        return ask(line,ok)['state']
    def close(x,y):
        assert math.isclose(x,y,abs_tol=1.e-7,rel_tol=1.e-10),(x,y)
    catalog=ask('parts')['catalogue']
    assert [k['capacity'] for k in catalog['tanks']]==[110000,55000,22000,32000,16000,8000,
        800,2000,8000,4000,14000,36000,32000,80000,158000,102000,300000]
    assert len(catalog['engines'])==12 and len(catalog['boosters'])==3
    ref=s(SCOUT)
    one=s(HOP)
    assert one['twr']>1 and one['solids']==0
    assert one['fuel']==[16500]
    assert one['mass']==1600+16500+2010+400+780
    close(one['length'],6.8+4.95+2.61)
    close(one['deltaV'],1692000*194/110000*math.log(one['mass']/(one['mass']-16500)))
    assert one['stages'][0]['tanks'][0]['fuel']==16500
    # Connections are authoritative in C++ even when sent outside the UI.
    for tail in ('1 1 0 0 1 4 75', '4 1 0 0 1 1 75','1 0 0 0 1 3 75',
                 '1 1 0 0 0','6 1 0 0 1 3 75','2 1 0 0 1 0 100',
                 '1 1 0 0 1 3 -1','1 1 0 0 2 3 70 3 101','1 1 0 0 1 3 20 extra',
                 '1 1 2 0 1 3 75', '1 1 0 3 1 3 75', '1 1 0 0 1 3'):
        assert s('build parts 0 0 0 0 1 '+tail,False)==one
    for bad in (STACK.replace('1 2 1 0','1 2 0 0'),HOP.replace('0 0 0 0','0 2 0 0'),
                STACK.replace('0 2 1 0','0 2 3 56'),STACK.replace('0 2 1 0','0 2 4 0')):
        assert s(bad,False)==one
    s('go')
    s('helm 90 90 100 0 0')
    up=s('step 60')
    close(up['fuel'][0],16500-3*110000/388)
    close(up['mass'],one['mass']-3*110000/388)
    assert up['height']>one['height']
    s('helm 90 90 0 0 0')
    end=s('step 4000')
    assert end['phase']=='impact'
    short=s('build parts 0 0 0 0 1 2 1 0 0 1 3 75')
    assert short['twr']<one['twr'] and short['mass']<one['mass']
    s('go')
    assert s('step 60')['height']<up['height']
    # Separating a full tank must carry its fuel and angular velocity away.
    ready=s(STACK)
    assert ready['fuel']==ref['fuel']
    assert ready['mass']==ref['mass']+2*4110-7640+420
    assert ready['stages'][0]['capacity']==110000
    close(ready['stages'][0]['length'],2*10.96+2.61+.65)
    s('go')
    s('helm 90 90 100 0 0')
    dual=s('step 100')
    tanks=dual['stages'][0]['tanks']
    assert tanks[0]['fuel']<55000 and tanks[1]['fuel']==55000
    close(sum(t['fuel'] for t in tanks),dual['fuel'][0])
    cut=s('helm 90 90 0 0 0')
    burnt=s('step 2600')
    assert burnt['solids']==2 and not burnt['solidFuel'] and burnt['phase']=='flying'
    s('stage')
    split=s('stage')
    assert split['active']==1 and len(split['debris'])==3
    close(split['mass']+sum(d['mass'] for d in split['debris']),burnt['mass'])
    for i in range(3):
        close(split['mass']*split['v'][i]+sum(d['mass']*d['v'][i] for d in split['debris']),
              burnt['mass']*burnt['v'][i])
    a=ask('review 100')
    assert a['preview']==cut and a['state']==split
    assert ask('review 100 before')['preview']==dual
    assert s('branch 100 before')==dual
    # Alternative order affects inertia and centre without adding propellant.
    top=STACK.replace('2 100 2 100','2 100 3 50')
    t=s(top)
    u=s(top.replace('2 100 3 50','3 50 2 100'))
    close(t['mass'],u['mass'])
    assert abs(t['centre']-u['centre'])>.1
    for model,duration,kg in ((2,80,40000),(3,50,12200)):
        twin=STACK.replace('0 2 1 0',f'0 2 {model} -1').replace('1 2 1 0 2 2 100 2 100','1 2 1 0 1 3 70')
        v=s(twin.replace('1 2 1 0 1 3 70','1 1 1 0 1 3 70'))
        assert v['solidCapacity']==kg and v['ignition']['prompt']<duration*20
        assert v['twr']>1
        s('go')
        s('helm 90 90 100 0 0')
        mid=s('step '+str(duration*10))
        close(mid['solidFuel'],kg/2)
        s('ignite')
        last=s('step '+str(duration*10))
        assert not last['solidFuel'] and last['thrust']>0
        close(last['fuel'][0],15400-duration/2*110000/388)
        # A pair drains the same tank twice as fast. Compare duration
        # against booster burnout at both 70% and 60% fill.
        s(twin)
        s('go')
        s('helm 90 90 100 0 0')
        s('step '+str(duration*10))
        s('ignite')
        empty=s('step '+str(duration*10))
        assert not empty['solidFuel']
        close(empty['fuel'][0], max(0,15400-duration*110000/388))
        assert bool(empty['fuel'][0])==bool(empty['thrust'])
        s(twin.replace('1 3 70','1 3 60'))
        s('go')
        s('helm 90 90 100 0 0')
        s('step '+str(duration*10))
        s('ignite')
        early=s('step '+str(duration*10))
        assert early['phase']=='flying' and not early['solidFuel'] and not early['thrust'] and not early['fuel'][0]
    fins=s(HOP.replace('1 1 0 0 1 3','1 1 0 4 1 3'))
    assert fins['mass']==one['mass']+4*96 and fins['centre']<one['centre']
    assert fins['parts'] and fins['strap']==0
    # Same propellant, different mass and moment under a crosswind.
    result=[]
    for craft in (HOP,HOP.replace('1 1 0 0 1 3','1 1 0 4 1 3')):
        s(craft)
        s('go')
        s('helm 90 90 65 0 0')
        s('step 160')
        s('helm 80 90 65 0 0')
        result.append(s('step 60'))
    clean,winged=result
    assert clean['fuel']==winged['fuel'] and winged['height']<clean['height']
    assert abs(clean['pitch']-winged['pitch'])>.001
    s(STACK)
    s('go')
    orbit=s('step 17000')
    assert orbit['inserted'] and orbit['periapsis']>150000
    s(STACK)
    s('depart 1')
    assert s('step 17000')==orbit
    s(HOP)
    s('depart 2')
    assert s('step 60')['mass']==up['mass']
    assert s('select 1')['tick']==17060
    print('Custom parts',one['mass'],'kg, two-tank orbital stack',orbit['mass'],'kg at T+850 s, periapsis',orbit['periapsis'])

if __name__=='__main__':
    compare(programme)
