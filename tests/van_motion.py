"""Verify final-approach transforms on the unmodified operator route."""
from math import atan2,cos,dist,hypot,isclose,sin
from pathlib import Path
import sys
from portable import run,equivalent
from recovery_scene import relative
from suit_motion import local


def check(pilot):
    drive=['cmd 0 1 1 5 57 0','cmd 0 2 1 5 57 6','advance 2500 0','cmd 2500 3 1 5 57 5']
    commands=drive+[f'advance {k} 0' for k in range(2501,3071,5)]
    states=[x['state']['prep'] for x in run(pilot,commands)[len(drive)-1:]]
    n=0
    speeds=[]
    for prep in states:
        trip=prep['trip']
        if (speeds and trip['speed']<speeds[-1]) or trip['stage']=='parked':
            assert trip['brake']
        if not speeds or trip['speed']>speeds[-1]:assert not trip['brake']
        speeds.append(trip['speed'])
        parts={p['id']:p for p in prep['rig']}
        assert 'REC.Van' in parts,'No vehicle rig during final approach'
        assert len(parts)==len(prep['rig'])==42
        van=parts['REC.Van']
        assert van['r']==trip['rear']
        a,b=trip['heading'],trip['curvature']
        assert dist(van['q'],(cos(-a/2),0,0,sin(-a/2)))<1e-9
        for i,key in enumerate(('LR','RR','LF','RF')):
            wheel=parts['REC.Wheel'+key]
            side=1 if i%2 else -1
            anchor=(side*.797,3.488 if i>=2 else 0.,.345)
            assert dist(relative(wheel['r'],van),anchor)<1e-8
            w,x,y,z=local(wheel,van)
            steer=atan2(2*(w*z+x*y),1-2*(y*y+z*z))
            desired=atan2(3.488*b,1-side*.797*b) if i>=2 else 0.
            assert abs(steer+desired)<1e-8
            spin=atan2(2*(w*x+y*z),1-2*(x*x+y*y))
            assert abs(sin((spin+trip['wheels'][i])*.5))<1e-8
        x,y,z=relative(parts['REC.Slide']['r'],van)
        assert -.10801<=x<=.0001 and -1.02001<=y<=.0001 and abs(z)<1e-8
        if 0<trip['door']<1:
            n+=1
            assert trip['speed']==0. and x<0 and (abs(y)<1.e-6 or x<-.105)
        if trip['door']==1:assert dist([x,y,z],[-.108,-1.02,0])<1e-8
        if trip['door']==0:assert hypot(x,y)<1e-8
        for i,hip in enumerate([(-.46,.52,.935),(.46,.52,.935),(.46,1.66,.935)],1):
            pose=parts['REC.Suit'+str(i)]
            assert dist(relative(pose['r'],van),hip)<1.e-7
            for side in 'LR':
                leg,boot=[parts['REC.'+group+side+str(i)] for group in ('Thigh','Boot')]
                assert dist(relative(leg['r'],pose),(.093 if side=='L' else -.093,0.,0.))<1e-7
                assert dist(relative(boot['r'],leg),(0.,-.412,0.))<1e-7
                hand,arm=[parts['REC.'+group+side+str(i)] for group in ('Fore','Upper')]
                assert isclose(dist(hand['r'],arm['r']),hypot(.020,.259,.017),abs_tol=1.e-7)
    assert n>=7 and states[-1]['trip']['door']==1.
    wheels=states[-1]['trip']['wheels']
    assert (wheels[0]-wheels[1])*.345>2.50
    assert abs((wheels[0]+wheels[1])*.345/2-trip['length'])<1.e-7
    print(pilot.name,len(states),'poses',n,'door positions, wheel centres, spin, Ackermann steer and all occupants')
    return states


if __name__=='__main__':
    results=[check(Path(p)) for p in sys.argv[1:]]
    for other in results[1:]:equivalent(results[0],other,{})
