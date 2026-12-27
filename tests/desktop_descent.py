"""Live isolated descent proof, checked against the native command program."""
import json
from pathlib import Path
import sys

from mission import connection
from portable import PILOT

TICKS = [239935,240035,240043,240049,240055,240075,240130,241399,241405,241419,241447,241495,241620,241700,242000,245960,245999,246017,246100,246600,246604,246660,246730]


def check(folder, out):
    log=(out/'probe.log').read_text(errors='replace')
    assert 'SITARA descent complete' in log and ': Error:' not in log
    assert not list(folder.glob('*.sitara'))
    with connection(PILOT) as send:
        send('prepare 5')
        send(f'work {TICKS[0]}')
        for i,t in enumerate(TICKS):
            if i==20:
                cmd=f"cmd {expected['tick']} {expected['sequence']+1} 1 1 36 2"
                send(cmd)
            expected=send('adopt' if not i else f'advance {t} 0')['state']
            view=json.loads((out/f'descent-{i:02}.json').read_text())
            assert view['state']==expected,(t,[k for k,v in expected.items() if view['state'][k]!=v])
            assert int(expected['tick'])==t and view['objects']>=0
            if t<240035:
                assert view['objects']==1 and view['cloth']>0 and not view['lines']
            if 240043<=t<=245999:
                assert view['objects']>=2 and view['cloth'] and view['lines']
            sea=expected['sea']['water']
            assert view['seaVisible']==bool(sea)
            assert view['bags']==sum(b['radius']>0 for b in (sea or {}).get('floats',[]))
            if 246100<=t<=246600:
                assert view['bags']==3
            if t>246600:
                assert view['bags']==6
                assert all((b['fill']==1)==(t==246730) for b in sea['floats'][3:])
            if sea:
                assert abs(view['waterAtOrigin']+sea['clearance'])<.0003,(t,sea['clearance'],view)
            print(i,t,expected['phase'],view['objects'],view['cloth'],view['lines'])
    print(len(TICKS),'live descent viewpoints agree with the native pilot.')


if __name__=='__main__':
    check(Path(sys.argv[1]),Path(sys.argv[2]))
