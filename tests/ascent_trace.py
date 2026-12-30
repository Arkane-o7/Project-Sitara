"""The ascent log samples the integrator even when no client is watching."""
import json
import math
from workshop import SCOUT, compare


def exercise(send):
    def act(cmd):
        reply=json.loads(send('shop '+cmd))
        assert not reply['result'], (cmd,reply['message'])
        return reply
    act(SCOUT)
    act('clock 7200')
    s=act('go')['state']
    history=[s]
    for n in (40,40,40,40,1800,800,884,376,640,300,200,1600,5400,1840):
        history.append(act('step '+str(n))['state'])
    data=act('trace')
    assert data['state']==history[-1]
    path=data['trace']
    assert 100<len(path)<320
    assert path==act('trace')['trace']
    assert all(b[0]>a[0] for a,b in zip(path,path[1:]))
    seen={row[0]:row for row in path}
    for frame in history[:5]:
        row=seen[frame['tick']]
        assert row[1:4]==frame['r']
        assert abs(row[4]-frame['speed'])<1.e-7
        assert abs(row[5]-frame['pitch'])<1.e-7 and row[6]==frame['target']
        assert row[7]==frame['load'] and row[8]==frame['pressure']
    act(SCOUT)
    act('clock 7200')
    act('go')
    final=act('step '+str(history[-1]['tick']))['state']
    assert final==history[-1]
    assert path==act('trace')['trace']
    act('step 24000')
    assert len(act('trace')['trace'])<=320
    print(len(path),'integrator samples, first/last ticks',path[0][0],path[-1][0])
    act(SCOUT)
    act('go')
    assert len(act('trace')['trace'])==1
    act('helm 0 90 100 0 0')
    crashed=act('step 9000')['state']
    assert crashed['phase']!='flying'
    report=act('trace')
    assert report['trace'][-1][0]==crashed['tick'] and report['state']==crashed
    print('Failed ascent at',crashed['tick'],'ticks still readable')


if __name__=='__main__':
    compare(exercise)
