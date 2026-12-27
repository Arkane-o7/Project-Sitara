"""Compare Unreal recovery actor transforms and order results with the native pilot."""
import json
import math
from pathlib import Path
import sys

from portable import PILOT
from recovery_scene import TICKS, check, daytime


def inertial(p,q):
    w,x,y,z=q
    a,b,c=p
    tx,ty,tz=2*(y*c-z*b),2*(z*a-x*c),2*(x*b-y*a)
    return [a+w*tx+y*tz-z*ty,b+w*ty+z*tx-x*tz,c+w*tz+x*ty-y*tx]


def compare(folder,out):
    log=(out/'probe.log').read_text(errors='replace')
    assert 'SITARA rescue complete' in log and ': Error:' not in log
    assert not list(folder.glob('*.sitara'))
    for i,s in enumerate(daytime(PILOT)):
        check(s)
        tick=TICKS[i]
        v=json.loads((out/f'rescue-{i:02}.json').read_text())
        assert v['state']==s,(tick,[k for k,x in s.items() if v['state'].get(k)!=x])
        shot=s['recovery']['view']
        actors=v['actors']
        assert sorted(actors)==sorted(p['id'] for p in shot['poses'])
        for pose in shot['poses']:
            delta=inertial(actors[pose['id']],s['site'])
            expected=[a-b for a,b in zip(pose['r'],s['r'])]
            assert math.dist(delta,expected)<.0001,(pose['id'],tick,delta,expected)
        assert v['following']==bool(shot['shot']) and v['seaVisible']
        distance=math.hypot(*actors.get('REC.Boat',[0,0,0]))
        boat_view=v['following'] and shot['shot']['subject']=='boat'
        if boat_view and distance>100:
            assert abs(distance-v['shift'])<.0001 and abs(v['waterAtOrigin']+s['recovery']['boat']['motion']['heave'])<.005
        elif not boat_view or distance<40:
            assert v['shift']==0
            assert abs(v['waterAtOrigin']+s['sea']['water']['clearance'])<.0003
        if tick in [246590,248500]:
            assert v['lines']>700
        if shot['lines']:
            assert v['lines']>=len(shot['lines'])*32
        print(tick,s['phase'],sorted(actors),v['lines'],v['objects'])
    assert s['phase']=='recovered' and i+1==len(TICKS)
    print(len(TICKS),'recovery views and actor positions agree with the native pilot.')


if __name__=='__main__':
    compare(Path(sys.argv[1]),Path(sys.argv[2]))
