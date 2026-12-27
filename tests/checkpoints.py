"""Exercise the same recovery records the two live clients publish."""
from pathlib import Path
import sys
from portable import run, commands

exe=Path(sys.argv[1])
pad=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 1 3 0']
steps=pad+['advance 599 0','advance 605 0','advance 1300 0']
normal=run(exe,steps+['save'])
backed=run(exe,['protect '+line for line in steps]+['save'])
points=[]
for row,reference in zip(backed,normal):
    points.append(row.pop('checkpoints',[]))
    assert row==reference
assert [len(a) for a in points]==[1,1,2,0,1,2,0],points
ready,count=points[2]
assert (ready['phase'],ready['before'],ready['tick'])==('pad','countdown','0')
assert count['phase']=='countdown' and count['before'] is None
assert points[4][0]['tick']=='605'
held,burning=points[5]
assert (held['phase'],held['before'],held['tick'])==('countdown','ascent','1199')
assert burning['tick']=='1300' and burning['record']==normal[-1]['save']
for i,group in enumerate(points):
    for point in group:
        original=pad[:2] if point is ready else steps[:i+1]
        if point is held:original=steps[:i]+['advance 1199 0']
        expected=run(exe,original+['save'])
        restored=run(exe,['restore '+point['record'],'save'])
        assert restored[-1]==expected[-1]
        assert restored[0]['events']==[e for row in expected for e in row['events']]
        assert point['branch']==restored[0]['state']['branch']
        assert point['run']==restored[0]['state']['run']
# Scheduled commands and paused clocks are part of the recovery stream.
future=run(exe,pad+['protect cmd 220 4 1 1 4 0','advance 500 0'])
assert future[-1]['state']['hold']
again=run(exe,['restore '+future[-2]['checkpoints'][0]['record'],'advance 500 0'])
assert future[-1]==again[-1]
stopped=run(exe,pad+['protect cmd 0 4 1 4 7 0','protect advance 1000 0'])
paused=stopped[-2]['checkpoints'][0]
assert stopped[-1]['checkpoints']==[]
assert run(exe,['restore '+paused['record']])[0]['state']['paused']
# Interrupted and malformed attempts keep the existing live run.
bad=held['record'][:-1]
commands(exe,[('restore '+bad,7),('protect cmd 0 1 1 1 3 0',5),('protect reset',1)])
director=pad+['cmd 0 4 1 3 11 2']
saved,scrub=run(exe,director+['save','protect cmd 0 5 2 3 6 0'])[-2:]
retry=scrub['checkpoints'][0]
assert retry['before']=='scrub' and retry['record']==saved['save']
resume=run(exe,['restore '+retry['record'],'advance 1300 0'])
assert resume[-1]['state']==run(exe,director+['advance 1300 0'])[-1]['state']
print('Immediate and timed boundaries, periodic, pending, pause, scrub and damaged restore passed.')
