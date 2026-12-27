"""Live isolated descent proof, checked against the native command program."""
import json
from pathlib import Path
import sys

from mission import connection
from portable import PILOT

TICKS = [239935,240035,240043,240049,240055,240075,240130,241399,241405,241419,241447,241495,241620,241700,242000,245960,245999,246017,246100,246600]


def check(folder, out):
    log=(out/'probe.log').read_text(errors='replace')
    assert 'SITARA descent complete' in log and ': Error:' not in log
    assert not list(folder.glob('*.sitara'))
    with connection(PILOT) as send:
        send('prepare 5')
        send(f'work {TICKS[0]}')
        for i,t in enumerate(TICKS):
            expected=send('adopt' if not i else f'advance {t} 0')['state']
            view=json.loads((out/f'descent-{i:02}.json').read_text())
            assert view['state']==expected,(t,[k for k,v in expected.items() if view['state'][k]!=v])
            assert int(expected['tick'])==t and view['objects']>=0
            if t<240035:
                assert view['objects']==1 and view['cloth']>0 and not view['lines']
            if 240043<=t<=245999:
                assert view['objects']>=2 and view['cloth'] and view['lines']
            print(i,t,expected['phase'],view['objects'],view['cloth'],view['lines'])
    print('20 live descent viewpoints agree with the native pilot.')


if __name__=='__main__':
    check(Path(sys.argv[1]),Path(sys.argv[2]))
