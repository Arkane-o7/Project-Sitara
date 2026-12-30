"""Independent mass, centre, shape, separation and flight checks for different bores."""
import json
import math
from workshop import compare
from airframe import STACK, HOP

NEEDLE='build parts 7 0 0 0 1 6 1 0 0 1 7 100'
SWIFT='build parts 8 0 0 0 2 6 9 2 0 1 9 100 7 1 0 0 1 8 100'
RELAY='build parts 9 0 0 0 2 8 4 1 0 1 12 100 9 1 0 0 1 10 100'
CARGO='build parts 10 2 1 0 2 12 4 1 0 1 17 100 11 1 0 0 1 13 100'
MIXED='build parts 8 0 0 0 2 8 2 1 0 1 11 100 7 1 0 0 1 8 100'

def programme(send):
    def command(line,ok=True):
        result=json.loads(send('shop '+line))
        assert (result['result']==0)==ok,(line,result.get('message'))
        return result
    def s(line,ok=True):
        return command(line,ok)['state']
    def check(a,b):
        assert math.isclose(a,b,rel_tol=1e-10,abs_tol=1e-7),(a,b)
    parts=command('parts')['catalogue']
    assert len(parts['tanks'])==17
    assert len(parts['engines'])==12
    assert len(parts['payloads'])==11
    assert [t['diameter'] for t in parts['tanks']]==[4]*6+[1.2]*3+[2.4]*3+[5.4]*5
    assert [e['limit'] for e in parts['engines']]==[4]*5+[9,1,4,1,4,1,7]
    baseline=s(STACK)
    one=s(NEEDLE)
    check(one['length'],1.9+.86+1.23)
    check(one['mass'],90+86+41+800+112)
    check(one['centre'],((86+41)*.43+912*(.86+1.23/2)+90*(.86+1.23+.95))/one['mass'])
    check(one['inertia'][2],.5*(1039*.6**2+90*.54**2))
    check(one['stages'][0]['tanks'][0]['base'],.86)
    check(one['diameter'],1.2)
    assert one['twr']>1.5
    # Same propellant is insufficient if the tank has the wrong diameter.
    for bad in (NEEDLE.replace('7 100','11 100'),NEEDLE.replace('6 1 0','6 10 0'),
                SWIFT.replace('7 1 0 0','7 2 0 0'),CARGO.replace('17 100','15 100'),
                NEEDLE.replace('7 100','18 100'),NEEDLE.replace('6 1 0','13 1 0')):
        assert s(bad,False)==one
    s('go')
    s('helm 90 90 100 0 0')
    flight=s('step 60')
    assert flight['height']>one['height']+30
    check(flight['mass'],one['mass']-3*8.25)
    fins=s(NEEDLE.replace('0 0 1 7 100','0 4 1 7 100'))
    check(fins['mass']-one['mass'],4*96*.3*.3)
    taper=s(MIXED)
    first=taper['stages'][0]
    length=1.2*.9
    skin=math.pi*(2.4+1.2)*.5*math.hypot(length,.6)
    collar=14*skin+12*(2.4+1.2)
    check(first['adapterMass'],collar)
    check(first['adapterLength'],length)
    check(first['dry'],2*248+265+1180+collar+420*.09)
    check(first['length'],1.67+4.4+length+.65*.3)
    check(taper['stages'][1]['base'],first['length'])
    check(taper['diameter'],2.4)
    # Booster radial offsets use the outer envelope.
    heavy=s(CARGO)
    check(heavy['boosterOffset'],4.62)
    check(heavy['diameter'],5.4)
    assert heavy['mass']>baseline['mass']
    for build in (SWIFT,RELAY,CARGO,MIXED):
        ready=s(build)
        assert ready['twr']>1
        s('go')
        s('helm 90 90 100 0 0')
        next_state=s('step 80')
        assert next_state['phase']=='flying' and next_state['height']>ready['height']
        assert next_state['mass']<ready['mass']
        print(round(ready['diameter'],2),'m,',round(ready['mass'],2),'kg, TWR',round(ready['twr'],3),
              'height gain at 4 s',round(next_state['height']-ready['height'],3))
    # Remove a mixed-diameter lower assembly. Every dry component and the
    # shell stays with its discarded stage, including the adapter.
    ready=s(MIXED)
    s('go')
    s('helm 90 90 100 0 0')
    before=s('step 20')
    after=s('stage')
    assert after['active']==1 and after['diameter']==1.2
    debris=after['debris'][-1]
    check(debris['mass'],first['dry']+before['fuel'][0])
    check(after['mass']+debris['mass'],before['mass'])
    for i in range(3):
        check(after['mass']*after['v'][i]+debris['mass']*debris['v'][i],before['mass']*before['v'][i])
    assert s(STACK)==baseline
    assert s(HOP)['mass']==21290

if __name__=='__main__':
    compare(programme)
