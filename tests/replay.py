"""Exercise the player protocol, including walled-off replay and a fork."""
from pathlib import Path
from portable import run, equivalent
import sys


def check(engine):
    commands = ['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 1 3 0',
                'advance 400 0','cmd 400 4 1 3 4 0','advance 1000 0',
                'cmd 1000 5 1 4 7 0','cmd 1000 6 1 4 8 0','cmd 1000 7 1 3 5 0',
                'advance 1814 0','cmd 1814 8 1 4 9 10','advance 4550 0','forecast 1',
                'advance 178600 0','save','seek 670','seek 4550','forecast 1','seek 1000',
                'seek 178600','live','save','seek 1814','branch 1814 2','cmd 1814 9 5 2 10 550',
                'advance 178600 0','save']
    rows=run(engine,commands)
    assert rows[15]['state']['hold'] and rows[15]['replayEnd']=='178600'
    assert rows[16]['state']==rows[11]['state']
    assert rows[17]['forecast']==rows[12]['forecast']
    assert rows[18]['state']==rows[8]['state']
    assert rows[19]['state']==rows[20]['state']==rows[14]['state']
    assert rows[19]['events']==rows[20]['events']
    assert rows[14]['save']==rows[21]['save']
    assert 'replayEnd' not in rows[20] and 'replayEnd' not in rows[23]
    assert rows[22]['state']==rows[10]['state']
    assert rows[23]['state']['branch']==2 and rows[25]['state']['phase']=='failed'
    assert rows[25]['state']['intersects'] and rows[25]['state']['cause']=='surface-intersection'
    for i in (14,26):
        loaded=run(engine,['restore '+rows[i]['save'],'seek 1813','seek 1814','live'])
        assert loaded[1]['state']['sequence']==7 and loaded[2]['state']['sequence']==(8 if i==14 else 9)
        assert loaded[3]['state']==rows[i]['state']==loaded[0]['state']
        assert loaded[3]['events']==loaded[0]['events']
    print(engine, 'live, seek, exact same-tick changes, original and failed branch restored')
    return rows


if __name__=='__main__':
    reference=check(Path(sys.argv[1]))
    for build in sys.argv[2:]:
        stats={}
        equivalent(reference,check(Path(build)),stats)
        print('Cross-build maximum vector errors', stats)
