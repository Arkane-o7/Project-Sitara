"""Inspect snapshots from actual UE controller and station display dispatch."""
from pathlib import Path
import json
import sys
import re

path=Path(sys.argv[1])
log=path.read_text(errors='replace')
assert 'SITARA desk complete' in log and ': Error:' not in log
proof=re.findall(r'SITARA desk=(\d+) frame=(\d+) seat=(\d) scrub=(\d) channel=(\d) cursor=(\d+) frozen=([\d-]+) feedback=(.*)',log)
assert [int(p[0]) for p in proof]==list(range(19))
snap=[json.loads((path.parent/f'desk-{i:02}.json').read_text()) for i in range(19)]
r=[s['range'] for s in snap]
assert r[0]['answered']==31 and not r[0]['approved']&1 and not r[0]['cleared']
assert snap[1]['phase']=='pad' and r[1]['active'] and 'five' in proof[1][7]
assert r[2]['cleared'] and r[2]['approved']==31 and not proof[2][7]
assert snap[3]['role']==3 and r[3]['veto'] and not r[3]['canReview']
assert 'new vehicle' in proof[3][7] and not r[3]['approved']
assert not r[4]['veto'] and not r[4]['cleared'] and 'five' in proof[4][7]
assert r[5]['cleared'] and r[5]['round']==3
assert snap[6]['paused'] and snap[6]['role']==2 and 'Resume' in proof[6][7]
assert proof[6][5]=='1' and proof[6][6]==proof[7][6] and int(proof[6][6])<int(snap[6]['tick'])
assert not snap[7]['paused'] and snap[8]['role']==1 and proof[8][2]=='1'
assert 'director' in proof[8][7] and proof[9][3]=='1' and proof[10][3]=='0'
assert all(s['hold'] and s['met']==snap[3]['met'] and s['arm']==snap[3]['arm']
           and s['releaseTick'] is None for s in snap[3:11])
assert 0<snap[3]['arm']<1 and snap[10]['padWind']!=snap[3]['padWind']
assert not snap[11]['hold'] and snap[11]['arm']>snap[3]['arm']
assert proof[12][4]=='3' and snap[12]['met']<0<snap[13]['met']
assert r[13]['packet']['firing']==3 and r[14]['packet']['altitude']>r[13]['packet']['altitude']
assert r[14]['fresh'] and len(r[14]['plot'])==121
assert not r[15]['fresh'] and not r[15]['contact'] and r[15]['plot']
assert r[15]['plot'][-1][0]==int(r[15]['packet']['tick'])<int(snap[15]['tick'])-30
assert not r[16]['fresh'] and not r[16]['contact'] and not r[16]['plot']
assert r[16]['packet']==r[15]['packet']
for s in snap[17:]:
    assert s['branch']==77 and s['phase']=='scrub' and not s['hold'] and not s['polled']
    assert s['releaseTick'] is None and s['cause']=='count-scrubbed' and s['rate']==0
    assert not s['range']['cleared']
assert snap[17]['tick']==snap[18]['tick'] and snap[17]['role']==2 and snap[18]['role']==1
assert snap[9]['branch']!=77 and snap[17]['arm']==snap[9]['arm']
for i,s in enumerate(snap[:15]):
    packet=r[i]['packet']
    assert 5<=int(s['tick'])-int(packet['tick'])<15
    assert int(packet['received'])-int(packet['tick'])==5
    if s['role']!=1:
        assert r[i]['plot'][-1][0]==int(packet['tick'])
        assert all(b[0]-a[0]==10 for a,b in zip(r[i]['plot'],r[i]['plot'][1:]))
events=[event for line in re.findall(r'SITARA events=(.+)',log) for event in json.loads(line)]
def at(kind):
    hits=[int(row['tick']) for row in events if row['kind']==kind]
    assert len(hits)==1,(kind,hits)
    return hits[0]
assert at('count-scrubbed')==int(snap[17]['tick'])
assert at('paused')==at('resumed')
assert at('hold')==at('vehicle-no-go')==int(r[9]['heldSince'])
assert at('resume')-at('hold')==600
assert at('release')==at('count-start')+1200+600==int(snap[14]['releaseTick'])
print('Desk and crew proof passed. Held at',at('hold'),'for 600 ticks. Paused at',at('paused'),
      'and released vehicle at',at('release'),'once. Last packet',r[15]['packet']['tick'])
