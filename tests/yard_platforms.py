"""East fold and opposing west pivots in actual pilot frames."""
from math import cos,sin,pi
from pathlib import Path
import json
import sys
from yard_scene import ALIGNMENT, rot, turn, near


def opening(y):
    if y['step']==2:u=min(1.,4*y['fraction'])
    elif y['step']==3:u=max(0.,1.-3*y['fraction'])
    else:return 0.
    return u*u*u*(10.+u*(6*u-15.))


def verify(frames):
    working=0
    values=set()
    for s in frames.values():
        y=s['yard']
        if y['step'] not in (2,3):
            assert 'platforms' not in y
            continue
        assert 'platforms' in y,'No moving decks on second work level'
        poses={p['id']:p['rotation'] for p in y['platforms']}
        assert len(poses)==len(y['platforms'])==3
        a=opening(y)*pi/2
        q=ALIGNMENT.hall
        # Positive elevation when folded. The long western trusses park
        # parallel to the railway, one towards each end of the building.
        # Their tips swing east (negative local Y) towards the stack.
        near(rot(poses['AP2.E'],(0,0,1)),turn(q,(0,sin(a),cos(a))),'fold')
        for key,sign in (('AP2.A',-1),('AP2.B',1)):
            near(rot(poses[key],turn(q,(sign,0,0))),turn(q,(sign*cos(a),-sin(a),0)),key)
        values.add(round(a,6))
        working+=1
    assert len(values)>=5
    print(working,'moving-level frames,',len(values),'distinct angles, all three pivots')


if __name__=='__main__':
    verify(json.loads(Path(sys.argv[1]).read_text()))
