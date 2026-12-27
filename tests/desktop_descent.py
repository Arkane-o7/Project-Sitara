"""Live isolated descent proof, checked against the native command program."""
import json
from pathlib import Path
import sys

from mission import connection
from portable import PILOT

TICKS = [239937,240037,240045,240051,240057,240077,240132,241401,241407,241421,241449,241497,241622,241702,242000,245961,246000,246018,246101,246601,246605,246661,246731]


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
            if t<240037:
                assert view['objects']==1 and view['cloth']>0 and not view['lines']
            if 240045<=t<=246000:
                assert view['objects']>=2 and view['cloth'] and view['lines']
            sea=expected['sea']['water']
            assert view['seaVisible']==bool(sea)
            assert view['bags']==sum(b['radius']>0 for b in (sea or {}).get('floats',[]))
            if 246101<=t<=246601:
                assert view['bags']==3
            if t>246601:
                assert view['bags']==6
                assert all((b['fill']==1)==(t==246731) for b in sea['floats'][3:])
            if sea:
                assert abs(view['waterAtOrigin']+sea['clearance'])<.0003,(t,sea['clearance'],view)
            print(i,t,expected['phase'],view['objects'],view['cloth'],view['lines'])
    print(len(TICKS),'live descent viewpoints agree with the native pilot.')


if __name__=='__main__':
    check(Path(sys.argv[1]),Path(sys.argv[2]))
