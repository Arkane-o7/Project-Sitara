"""Verify the actual Unreal inspection inputs, changing caps and unmodified flight."""
import json
import math
import re
import sys
from pathlib import Path
from parity import vector, positions

log=Path(sys.argv[1]).read_text(errors='replace')
assert 'SITARA inspection complete' in log and ': Error:' not in log
records=[]
for line in log.splitlines():
    if 'SITARA inspection=' not in line:
        continue
    head,raw=line.split('snapshot=')
    state=json.loads(raw)
    fields=dict(re.findall(r'(\w+)=([^ ]+)',head.split('SITARA ')[-1]))
    assert int(fields['inspection'])==len(records)
    snapshots={k:vector(v) for k,v in re.findall(r'(HS\.1|CM|ARM)=\(([^)]+)\)',head)}
    for name,where in positions(state):
        assert math.dist(snapshots[name],where)<.0001,(name,snapshots[name],where)
    eye=vector(re.search(r'eye=\(([^)]+)\)',head)[1])
    records.append((fields,state,eye))
    print(len(records)-1,state['tick'],fields['mode'],fields['id'],fields['shown'],fields['caps'],fields['area'])
assert len(records)==42,len(records)
def row(i):
    return records[i][0]
def eq(i,**expect):
    for key,value in expect.items():
        assert row(i)[key]==str(value),(i,key,value,row(i))
# No flight commands, including time controls, may leak out of the inspector.
for _,state,_ in records[:25]:
    assert state==records[0][1] and state['paused']
assert math.dist(records[0][2],records[22][2])<1e-5
eq(0,mode=0)
eq(1,mode=1,shown=7)
eq(2,id='HS.1')
eq(3,mode=2,shown=1,pick='HS.1')
eq(4,mode=3,shown=1)
assert int(row(4)['caps'])>0
for i in (5,6,7,8,9):
    eq(i,mode=3,id='HS.1')
    assert .53<float(row(i)['area'])<.55
assert float(row(6)['plane'])>float(row(5)['plane'])
assert abs(float(row(7)['plane'])+float(row(6)['plane']))<.001
eq(8,layer=1,pick='none')
eq(9,layer=0,pick='HS.1')
eq(10,mode=1,shown=7)
eq(11,mode=4,shown=7)
assert float(row(12)['spread'])>float(row(11)['spread'])>0
assert float(row(12)['gap'])>8
eq(13,mode=1)
assert abs(float(row(13)['gap'])-7.84)<.001
eq(15,id='CM')
eq(16,shown=1)
for i in (17,18,19):
    eq(i,id='CM',shown=1,mode=3)
    assert int(row(i)['caps'])>0
assert row(18)['plane']!=row(19)['plane']
eq(21,mode=5,shown=7)
eq(22,mode=0)
eq(24,id='HS.1')
assert not records[25][1]['paused'] and records[25][1]['tick']>records[0][1]['tick']
assert records[26][1]['phase']=='ascent' and not records[26][1]['attached']&1
eq(26,id='HS.1',shown=1)
eq(27,shown=5)
eq(28,mode=0)
for _,state,_ in records[29:]:
    assert state==records[29][1] and state['paused']
assert math.dist(records[29][2],records[41][2])<1e-5
eq(31,mode=3,shown=5)
eq(32,mode=3,shown=5)
assert int(row(31)['caps'])>0 and float(row(32)['plane'])>float(row(31)['plane'])
eq(36,mode=2,id='LC',shown=1,pick='LC')
for i in (37,38):
    eq(i,mode=3,id='LC',shown=1)
    assert int(row(i)['caps'])>0 and float(row(i)['area'])>0
eq(39,mode=5,id='LC',shown=1)
eq(40,mode=1,id='stack',shown=5)
eq(41,mode=0)
print('PASS section area, camera return, exact paused state, undo, layer, spacing, release and physical anchors')
