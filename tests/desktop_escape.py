"""Compare the actual UE title, double confirmation and recovery with the pilot."""
import json
import re
from pathlib import Path
import sys

from mission import connection
from portable import PILOT

TIMES = [0, 0, 0, 1060, 1060, 1060, 1060, 1060, 1065, 1071, 1081, 1104, 1143, 1300, 1460, 1469, 1502, 1570,
         1675, 1716, 2060, 4798, 4894, 4895, 5374, 14503, 15152, 83510, 83725,
         86963, 87323, 92068, 92174, 92214, 92714, 93214, 93714, 93714]+[93714]*6
# Response times come from tests/abort.py. The pilot rechecks whether
# every operation is legal at its specified time.
ORDERS = {
    6: [(1, 1, 48, 2)], 7: [(1, 4, 9, 1000)], 23: [(1, 4, 11, 7)],
    24: [(7, 6, 41, 1)], 25: [(7, 6, 41, 5)], 26: [(7, 6, 41, 6)],
    27: [(7, 6, 46, 1)], 28: [(7, 6, 46, 2)], 29: [(7, 6, 46, 4), (7, 6, 46, 5)],
    30: [(7, 6, 46, 6)], 31: [(7, 6, 47, 1)], 32: [(7, 6, 47, 2)],
    33: [(7, 6, 47, 4)], 34: [(7, 6, 47, 3)], 35: [(7, 6, 47, 5)]
}


def effects(root):
    text=(root/'probe.log').read_text(errors='replace')
    lights={int(t):(int(live),int(spill)) for t,live,spill in
            re.findall(r'SITARA escapedJets=(\d+) live=(\d+) lights=(\d+)',text)}
    rows={int(t):(int(n),list(map(int,bins.split(','))),float(cd)) for t,n,bins,cd in
          re.findall(r'SITARA effects=(\d+) cards=(\d+) bins=([0-9,]+) light=([.0-9]+)',text)}
    peaks=0
    for tick,expected in [(1065,8),(1071,8),(1081,9),(1104,8),(1143,4),(1300,0),
                          (1460,0),(1469,4),(1502,4),(1570,0),(1675,0)]:
        assert lights[tick]==(expected,4 if expected else 0), (tick,lights[tick])
        total,bins,lamp=rows[tick]
        mist,water,steam,wake,flame,halo,boosters=bins
        assert total==sum(bins) and water+steam+boosters+lamp==0,(tick,rows[tick])
        assert (flame>0)==(halo>0)==(expected>0),(tick,rows[tick])
        if tick==1300:
            assert wake>0
        peaks=max(peaks,total)
    print('13 moving escape outlets, retained wake and cold carrier passed. Peak cards sampled',peaks)


def check(root):
    effects(root)
    rows = [json.loads((root/f'escape-{i:02d}.json').read_text()) for i in range(len(TIMES))]
    assert rows[2]['title'] and rows[2]['choice'] == 7 and not rows[3]['title']
    assert rows[4]['instruments'] and rows[5]['confirm'] == 48 and rows[5]['state']['hold']
    assert not rows[6]['state']['hold'] and rows[6]['state']['phase'] == 'escape'
    assert rows[7]['instruments'] and not rows[8]['instruments']
    assert rows[17]['instruments'] and rows[22]['instruments']
    assert rows[36]['instruments'] and rows[37]['menu']
    assert not rows[38]['menu'] and rows[39]['replay'] and not rows[40]['replay']
    assert rows[41]['menu'] and not rows[42]['menu'] and rows[43]['menu']
    assert all(r['instruments'] for r in rows[36:])
    with connection(PILOT) as send:
        send('prepare 8')
        send('work 1060')
        result = send('adopt')
        events = result['events'].copy()
        for i in range(3, len(rows)):
            desired = TIMES[i]
            if int(result['state']['tick']) != desired:
                result = send(f'advance {desired} 0')
                events.extend(result['events'])
            for who, target, action, value in ORDERS.get(i, ()):
                seq = result['state']['sequence']+1
                result = send(f'cmd {desired} {seq} {who} {target} {action} {value}')
                events.extend(result['events'])
            s = rows[i]['state']
            assert int(s['tick']) == desired, (i, s['tick'], desired)
            assert rows[i]['events'] == events, (i, events[-2:], rows[i]['events'][-2:])
            for key, v in result['state'].items():
                assert s[key] == v, (i, key, str(s[key])[:95], str(v)[:95])
            assert s == result['state']
            assert len(rows[i]['grids'])==12
            panels=s['escape']['panels']
            for index,measured in enumerate(rows[i]['grids']):
                assert measured['id']==f"grid{index//3}{'abc'[index%3]}"
                pose=panels[index] if panels else dict(offset=[0.,0.,0.],rotation=[1.,0.,0.,0.])
                expected=pose['offset']+pose['rotation']
                assert max(abs(a-b) for a,b in zip(measured['pose'],expected)) < 1.e-6,(i,index,measured,expected)
                if 3<=i<=15:
                    assert measured['visible'], (i,index,'hidden grid')
        assert s['phase'] == 'recovered' and s['recovery']['egress']['received'] == 7
        assert s['sequence'] == 21 and len(events) == 119
    print('Escape choice, double confirmation, 41 states, 119 events, all three transfers, replay and report controls passed.')


if __name__ == '__main__':
    check(Path(sys.argv[2]))
