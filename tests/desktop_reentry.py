"""Compare an isolated UE entry with live inputs to an independent native pilot."""
import json
from pathlib import Path
import sys

from mission import connection
from portable import PILOT

TICKS=(5088110,5090047,5092100,5093139,5094850,5096700,5099270,5100336)


def check(folder,out):
    log=(out/'probe.log').read_text(errors='replace')
    assert 'SITARA reentry complete' in log and ': Error:' not in log
    assert not list(folder.glob('*.sitara'))
    points=[]
    with connection(PILOT) as send:
        send('prepare 2')
        send(f'work {TICKS[0]}')
        for i,tick in enumerate(TICKS):
            expected=send('adopt' if i==0 else f'advance {tick} 0')['state']
            view=json.loads((out/f'reentry-{i:02}.json').read_text())
            assert view['state']==expected,(tick,[k for k,v in expected.items() if view['state'][k]!=v])
            assert int(expected['tick'])==tick
            e=expected['entry']
            n=view['vertices']
            assert view['visible']==bool(n)
            if e['heatWm2']<7600 and e['skinK']<=800:
                assert not n
            if view['gas']>0:
                assert e['heatWm2']>7600 and n in (3112,12357)
            if view['skin']>0:
                assert e['skinK']>800
            points.append(view)
            print(i,tick,expected['phase'],round(e['heatWm2']),round(e['skinK']),n)
    start,loss,rise,peak,fall,slow,cool,drop=points
    assert not start['visible']
    assert peak['state']['entry']['peakHeat']==str(TICKS[3])
    assert 0<loss['gas']<rise['gas']<peak['gas'] and loss['skin']==0
    assert peak['gas']>fall['gas']>slow['gas']>cool['gas']==drop['gas']==0
    assert fall['skin']>peak['skin']>cool['skin']>0
    assert cool['vertices'] in (352,792) and drop['cloth']>0
    print(len(points),'entry views match the current native pilot.')


if __name__=='__main__':
    check(Path(sys.argv[1]),Path(sys.argv[2]))
