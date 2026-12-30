"""Pilot with integer pitch commands. No auto steering, staging or cutoff."""
import json
import math
from workshop import SCOUT, compare


def exercise(send):
    def act(command, valid=True):
        answer = json.loads(send('shop '+command))
        assert (answer['result']==0) == valid, (command,answer['message'])
        return answer['state']
    act(SCOUT)
    act('clock 7200')
    assert act('nextcue',False)['phase']=='ready'
    base = act('go')
    assert act('nextcue',False)==base
    assert base['cue']==90 and math.hypot(*base['surface'])<1.e-7
    s = act('helm 90 90 100 0 0')
    assert act('nextcue 1',False)==s
    path = []
    for _ in range(72):
        assert not s['assisted'] and not s['automatic'] and not s['inserted']
        assert abs(math.hypot(*s['surface'])-s['speed']) < 1e-7
        assert -90<=s['cue']<=90
        assert s['phase']=='flying', (s['time'],s['phase'],s['height'])
        if s['period']>0 and s['periapsis']>=150000:
            break
        if s['solids'] and not s['solidFuel'] or not s['solids'] and not s['fuel'][s['active']]:
            if s['solids']:
                assert s['boosterThrust']==0, s['boosterThrust']
            else:
                assert s['thrust']==s['throttle']==0
            path.append('stage')
            s = act(path[-1])
            continue
        if abs(s['target']-s['cue'])>=.5:
            path.append('helm '+str(round(s['cue']))+' 90 100 0 0')
            s = act(path[-1])
        before = s
        s = act('nextcue')
        assert s['target']==before['target'] and s['heading']==90 and s['lever']==100
        assert 0 < s['tick']-before['tick'] <= 1800
        path.append('step '+str(s['tick']-before['tick']))
    assert s['period']>0 and s['periapsis']>=150000 and s['height']>150000, (s['time'],s['height'],s['periapsis'])
    assert path.count('stage')==2 and s['active']==1 and s['thrust']>0
    assert act('nextcue',False)==s
    print('Hand orbit',s['tick'],'pitch',s['pitch'],'periapsis',s['periapsis'],'apoapsis',s['apoapsis'],'load',s['maxLoad'],'commands',len(path))
    coast = act('helm 0 90 0 0 0')
    assert coast['throttle']==coast['thrust']==0
    assert act('step 200')['fuel']==coast['fuel']
    act(SCOUT)
    act('clock 7200')
    act('go')
    act('helm 90 90 100 0 0')
    for line in path:
        other = act(line)
    assert other == s
    print('Ordinary ticks reproduce every decision and the orbit exactly.')


if __name__=='__main__':
    compare(exercise)
