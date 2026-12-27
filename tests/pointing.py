"""Exercise powered pointing, a real day edge, exposure, interruption and archive restore."""
import math
import sys
from pathlib import Path
import json
import subprocess
from portable import pilot_args

exe=Path(sys.argv[1])
proc=subprocess.Popen(pilot_args(exe),stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
events=[]
current={}

def call(line,expected=0):
    global current
    proc.stdin.write(line+'\n')
    proc.stdin.flush()
    row=json.loads(proc.stdout.readline())
    assert row['result']==expected,(line[:48],row['message'])
    current=row['state']
    if not expected:
        events.extend(row['events'])
    return row


def act(key,value=0,role=1,target=1,expected=0):
    old=current
    call(f"cmd {current['tick']} {current['sequence']+1} {role} {target} {key} {value}",expected)
    if expected:
        assert old==current
    return current


def step(tick,stop=0):
    return call(f'advance {tick} {stop}')['state']


def dot(a,b):
    return sum(x*y for x,y in zip(a,b))


def sight(s):
    # Independent ray and Earth-fixed coordinates from only the body pose
    # and inertial state. This uses rotation matrix column 1 explicitly.
    w,x,y,z=s['q']
    ray=[w*w+x*x-y*y-z*z,2*(x*y+w*z),2*(x*z-w*y)]
    r=s['r']
    radius=s['radius']
    depth=-dot(ray,r)
    closest=[a+depth*b for a,b in zip(r,ray)]
    span=radius*radius-dot(closest,closest)
    got=s['steering']['sight']
    if span<0 or depth<=0:
        assert not got['hit'] and got['longitude'] is None and got['sunDeg'] is None
        return
    assert got['hit']
    distance=depth-math.sqrt(span)
    point=[a+distance*b for a,b in zip(r,ray)]
    assert abs(distance-got['distance'])<1.e-5
    lat=math.atan2(point[2],math.hypot(*point[:2]))
    lon=math.atan2(point[1],point[0])-s['rotation']
    elevation=math.pi/2-math.acos(dot(point,s['sun'])/radius)
    assert abs(math.remainder(math.degrees(lon)-got['longitude'],360))<1.e-7
    assert abs(math.degrees(lat)-got['latitude'])<1.e-7
    assert abs(math.degrees(elevation)-got['sunDeg'])<1.e-7


try:
    call('read')
    assert not current['steering']['active']
    act(26,4,expected=5)
    act(28,1,5,3,5)
    act(1)
    act(2)
    act(3,target=3)
    act(9,1000,target=4)
    start=step(176438)
    assert start['phase']=='orbit' and start['steering']['mode']=='drift'
    sight(start)
    act(26,6,expected=1)
    act(26,1.5,expected=1)
    act(27,1.5,expected=1)
    act(27,-4,expected=1)
    act(26,4,role=2,expected=6)
    act(26,4,target=3,expected=6)
    act(27,1,expected=5)
    act(28,1,expected=6)
    act(7,target=4)
    act(26,4,expected=5)
    act(8,target=4)
    assert act(26,4)['rate']==10
    assert step(180000,2)['rate']==1
    assert current['steering']['lockTick']==current['tick']
    night=step(179838)
    sight(night)
    assert night['steering']['sight']['steady'] and not night['steering']['sight']['daylight']
    assert night['sunlit']
    act(21,32)
    assert step(180238)['steering']['exposure']==0
    act(21,-32)
    day=step(248438)
    sight(day)
    assert day['steering']['sight']['daylight']
    act(21,32)
    interrupted=step(248637)
    assert interrupted['rate']==1 and interrupted['steering']['observed'] is None
    assert interrupted['steering']['exposure']==9.95
    assert not act(21,-32)['steering']['exposure']
    act(21,32)
    halfway=step(248737)
    save=call('save')['save']
    final=step(248837)
    a=final['steering']
    sight(final)
    assert a['fix']==a['sight'] and a['observed']==final['tick']
    assert math.isclose(start['mass']-final['mass'],a['spentKg'],abs_tol=1.e-7)
    assert events[-1]['kind']=='earth-observed'
    assert call('restore '+save)['state']==halfway
    assert step(248837)==final
    assert call('seek 248636')['state']['steering']['observed'] is None
    assert call('live')['state']==final
    stopped=act(21,-32)['steering']
    assert stopped['fix']==a['fix'] and stopped['exposure']==stopped['observationHold']
    assert act(26,1)['steering']['mode']=='hold'
    act(27,0,expected=1)
    assert math.isclose(act(27,3)['steering']['errorDeg'],5,abs_tol=1.e-6)
    moving=step(248860)
    assert moving['steering']['spentKg']>a['spentKg']
    act(21,-64)
    assert current['steering']['mode']=='drift'
    act(26,5,expected=5)
    assert step(249000)['mass']==moving['mass']
    act(21,64)
    act(28,1,5,3)
    assert current['steering']['tidal']
    act(26,5)
    retro=step(253000)
    assert retro['steering']['locked'] and retro['steering']['errorDeg']<.5
    assert retro['steering']['fix']==a['fix']
    print('Orbit control, denied commands, independent sight, exposure, interrupted restore and trim passed')
finally:
    proc.stdin.close()
    assert proc.wait(timeout=10)==0
