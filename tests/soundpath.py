"""Compare delayed source samples to the real flight at their birth tick."""
from pathlib import Path
import math
import sys
from portable import run

exe = Path(sys.argv[1])
start = ['cmd 0 1 1 1 1 0', 'cmd 0 2 1 1 2 0', 'cmd 0 3 1 1 3 0']
held = start + ['advance 800 0','cmd 800 4 1 1 4 0','advance 1200 0']
pre = run(exe, held)[-1]['state']
assert pre['hold'] and not pre['soundPath']
resume = held + ['cmd 1200 5 1 1 5 0']
epoch = 1200 + round(20 * pre['countdown'])
ticks = list(range(0, 441, 5)) + [443,444]
rows = run(exe, resume + [f'advance {epoch+t} 0' for t in ticks] + [
    'save', f'advance {epoch+500} 0', f'branch {epoch+444} 7'])
latest = rows[-3]['state']
history = latest['soundPath']
assert history == rows[-1]['state']['soundPath'] == run(exe,['restore '+rows[-3]['save']])[0]['state']['soundPath']
assert 80*6 <= len(history) <= 83*6
states = {t:row['state'] for t,row in zip(ticks, rows[len(resume):])}
assert states[0]['soundPath'][:4] == [0,0,0,0]
assert states[0]['soundPath'][4] > 0 and states[0]['soundPath'][5] > 0
assert history[0] > 0 and history[-6] == 444
for i in range(0,len(history),6):
    age, x, y, z, thrust, flow = history[i:i+6]
    f = states[age]
    assert abs(f['thrust']-thrust) <= .501
    assert abs(sum(p['flow'] for p in f['parts'])-flow*.001) <= .000501
    # The magnitude of the displacement is independent of the frame rotation.
    w,a,b,c=f['q']
    up=(2*(a*c+b*w), 2*(b*c-a*w), 1-2*(a*a+b*b))
    radius = math.dist(f['origin'], [r-u*f['com'][2] for r,u in zip(f['r'],up)])
    assert abs(radius-math.hypot(x,y,z)*.01) < .01
assert not run(exe, start+['advance 11000 0'])[-1]['state']['soundPath']
print('Bounded sound history matched launch, hold, branch, save, vacuum and', len(history)//6, 'live samples')
