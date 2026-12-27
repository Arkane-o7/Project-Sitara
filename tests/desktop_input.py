"""Validate input after player controller dispatch, independently of the UE harness."""
from pathlib import Path
import json
import sys
import re

log=Path(sys.argv[1]).read_text(errors='replace')
assert 'SITARA key proof complete' in log and 'LogEnhancedInput: Error:' not in log
trace=re.findall(r'SITARA key=(\d+) view=(\d+) snapshot=(.+)',log)
assert [int(i) for i,_,_ in trace]==list(range(32))
assert [int(v) for _,v,_ in trace[:17]]==[0,0,0,0,0,1,1,2,2,2,0,3,4,5,0,6,0]
f=[json.loads(row) for _,_,row in trace]
assert f[0]['boarded'] and not f[0]['checked']
assert f[1]['checked'] and f[1]['phase']=='pad'
assert f[2]['phase']=='countdown' and not f[2]['hold']
assert f[3]['hold'] and f[3]['met']==f[8]['met']
assert f[4]['rate']==10 and f[4]['requested']==1000
assert f[6]['paused'] and f[6]['rate']==0 and f[6]==f[7]
assert not f[8]['paused'] and f[8]['world']>f[7]['world']
assert not f[9]['hold'] and f[10]['met']>f[8]['met']
assert all(int(f[i]['tick'])>=int(f[i-1]['tick']) for i in range(11,17))
rows=re.findall(r'SITARA mix=(\d+) mute=(\d) menu=(\d) row=(\d) caption=(\d) gain=([\d.]+) quiet=(\d) mono=(\d)',log)
assert [int(row[0]) for row in rows]==list(range(17,32)),rows
levels={int(i):[float(x) for x in values] for i,*values in rows}
assert levels[17][0]==1 and levels[18][0]==0
assert levels[19][1:3]==[1,0] and levels[20][4]==.69 and levels[21][4]==.74
assert levels[22][2]==7 and levels[23][3]==0 and levels[24][3]==1
assert levels[25][2]==6 and levels[26][6]==1 and levels[27][2]==5 and levels[28][5]==1
assert f[29]['paused'] and f[29]==f[30] and not f[31]['paused'] and not levels[30][1]
print('32 controller inputs passed. Seven views, hold, clock, pause, sound sliders, quiet, mono, captions and return.')
