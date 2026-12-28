"""Measure the overhead load path at sampled native or Wasm states.

The five fixtures in this rehearsal are local estimates. Use the independent
rail alignment and suspended part set, never the selected camera or its clock.
"""
import argparse
from collections import Counter
import json
from math import cos, sin
from pathlib import Path

from yard_scene import ALIGNMENT, BASE, add, near, rot, turn

# Name, suspended parts, height of end pin in spreader above the seated deck.
LIFTS = {
    1: ('HS', ['HS.2'], 26.95),
    2: ('LC', ['LC'], 26.81),
    3: ('CY', ['CY'], 37.74),
    4: ('OM', ['SM','CM'], 42.16),
    5: ('ES', ['ES'], 54.97),
}


def audit(state):
    y=state['yard']
    if y['segment']!=1:
        assert not y.get('hoist'), 'Cables follow a departed stage'
        return
    assert 'hoist' in y, 'The suspended load needs a moving crane'
    step=y['step']
    name,parts,upper=LIFTS[step]
    assert sorted(p['id'] for p in state['parts'] if p.get('suspended'))==sorted(parts)
    fixture='SLING.'+name
    poses={p['id'].removeprefix('HOIST.'):p for p in y['hoist']}
    assert len(y['hoist'])==6
    assert set(poses)=={'BRIDGE','DRUM1','DRUM2','HOOK','FALL',fixture}
    x0,y0,floor,heading=ALIGNMENT.at(0.)
    deck=(x0,y0,floor-BASE)
    near(deck,turn(-state['railYaw'],y['offset']),'station')
    shift=3.92 if name=='HS' else 0.
    rise=y['delta'][2]
    sheave=upper+rise+2.88
    line=88.26+BASE-sheave
    assert sheave-BASE<82 and line>8.26
    def moved(key,v,anchor=(0.,0.,0.)):
        p=poses[key]
        x,y,z=v
        point=turn(heading,(x,y,z*p['stretch']))
        return add(add(turn(heading,anchor),p['offset']),rot(p['rotation'],point))
    def deck_point(x,y,z):
        return turn(heading,(x+shift,y,z))
    for sign in (-1,1):
        # Rail tangency at the neutral wheel contact and signed winding.
        rail=(0.,5.75+sign*18.75,82.17+BASE)
        near(moved('BRIDGE',rail),deck_point(*rail),'runway')
        drum='DRUM1' if sign<0 else 'DRUM2'
        phase=2*(line-8.26)/1.17
        near(moved(drum,(0,-sign*1.17,0)),
             deck_point(0,-sign*1.17*cos(phase),-1.17*sin(phase)),'pay out')
        for u in (-.69,-.23,.23,.69):
            for d in (.54,1.05):
                a=(u,sign*d)
                bottom=moved('FALL',(*a,0.),(0,0,80.+BASE))
                near(bottom,moved('HOOK',(*a,0.),(0,0,80.+BASE)),'lower sheave')
                near(bottom,deck_point(*a,sheave),'drop')
                near(moved('FALL',(*a,8.26),(0,0,80.+BASE)),
                     moved('BRIDGE',(*a,88.26+BASE)),'upper tangent')
    joint=moved('HOOK',(0,0,-1.84),(0,0,80.+BASE))
    near(joint,moved(fixture,(0,0,upper+1.04)),'lifting eye')
    near(joint,deck_point(0,0,rise+upper+1.04),'suspended load')
    assert all(p['stretch']==1 for k,p in poses.items() if k!='FALL')
    return line


def main():
    args=argparse.ArgumentParser()
    args.add_argument('frames',type=Path)
    frames=json.loads(args.parse_args().frames.read_text())
    samples=Counter()
    lengths=[]
    for s in frames.values():
        length=audit(s)
        if length:
            samples[s['yard']['step']]+=1
            lengths.append(length)
    assert set(samples)==set(LIFTS) and min(samples.values())>=2
    print(f'{len(lengths)} lift poses, {len(frames)-len(lengths)} stowed, '
          f'{len(lengths)*16} lines. Range {min(lengths):.3f} to {max(lengths):.3f} m.')


if __name__=='__main__':
    main()
