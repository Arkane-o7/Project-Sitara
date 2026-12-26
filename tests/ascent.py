"""Black-box acceptance of launch, osculating orbit and a real shortfall."""
import csv
from io import StringIO
import math
from pathlib import Path
import subprocess
import sys

exe = sys.argv[1]
output = Path(sys.argv[2]) if len(sys.argv)>2 else None
if output: output.mkdir(exist_ok=True, parents=True)
mu, radius = 398600435507000., 6378136.6


def run(label, *args):
    prefix = ['node'] if exe.endswith('.js') else []
    result = subprocess.run([*prefix, exe, *args], capture_output=True, text=True, check=True)
    if output:
        (output / (label+'.csv')).write_text(result.stdout)
        (output / (label+'.log')).write_text(result.stderr)
    trace = list(csv.DictReader(StringIO(result.stdout)))
    values = [{k: (v if k in ('phase','cause') else float(v)) for k, v in row.items()} for row in trace]
    events = [l.split()[1] for l in result.stderr.splitlines() if l]
    for row in values:
        assert all(math.isfinite(v) for v in row.values() if isinstance(v,float))
        assert min(row[k] for k in ('hs','lc','cy','sm')) >= 0
        assert abs(row['norm']-1) < 1e-8
        assert abs(math.hypot(row['x'],row['y'],row['z'])-radius-row['h']) < 1e-5
    return values,events,result.stdout


def apsides(row):
    r = [row[v] for v in ('x','y','z')]
    v = [row[v] for v in ('vx','vy','vz')]
    norm = math.hypot(*r)
    energy = math.hypot(*v)**2/2 - mu/norm
    a = -mu/(2*energy)
    h2 = sum((r[i]*v[i-1]-r[i-1]*v[i])**2 for i in range(3))
    e = math.sqrt(max(0,1-h2/(mu*a)))
    return a*(1-e)-radius,a*(1+e)-radius


def stable(row):
    lo,hi = apsides(row)
    return lo>=380000 and hi<=420000 and row['thrust']==0


if __name__ == '__main__':
    nominal,events,raw = run('nominal')
    assert nominal[0]['mass'] == 640000 and nominal[0]['h'] < 100
    assert nominal[-1]['phase'] == 'orbit', nominal[-1]
    assert all(events.count(key) == 1 for key in
               ['release','core-start','solid-cutoff','booster-release','escape-release',
                'core-cutoff','core-release','upper-start','upper-cutoff','module-release',
                'service-start','service-cutoff','orbit-certified']), events
    coast = [s for s in nominal if s['phase'] in ('qualifying','orbit')]
    assert len(coast)>5400 and all(stable(s) for s in coast)
    sweep = sum(math.acos(min(1.,sum(a[k]*b[k] for k in ('x','y','z'))/
                   ((a['h']+radius)*(b['h']+radius)))) for a,b in zip(coast,coast[1:]))
    assert math.tau <= sweep <= math.tau+0.000060
    assert 12000 < max(x['q'] for x in nominal) < 85000
    assert 0 < nominal[-1]['sm'] < 1300
    repeat,order,log = run('repeat')
    assert order==events and raw==log
    hold,order,_ = run('held','--hold')
    assert order.count('release') == 1 and hold[-1]['phase']=='orbit'
    assert hold[-1]['t']-hold[-1]['met']==90 and nominal[-1]['t']-nominal[-1]['met']==60
    loss,order,_ = run('loss','--cutoff','550')
    assert loss[-1]['phase']=='failed' and 'orbit-certified' not in order
    assert apsides(loss[-1])[0] < 0 and 'early-cutoff' in order
    high,order,_ = run('high-shortfall','--pitch','12','--cutoff','680')
    assert high[-1]['h']>400000 and high[-1]['cause']=='surface-intersection'
    assert 'orbit-certified' not in order and not stable(high[-1])
    fine, order, _ = run('half', '--step', '2')
    assert events==order and len(fine)==len(nominal)
    dr, dv = 0., 0.
    for a,b in zip(nominal,fine):
        assert a['t']==b['t'] and a['phase']==b['phase']
        dr=max(dr,math.hypot(*(a[k]-b[k] for k in ('x','y','z'))))
        dv=max(dv,math.hypot(*(a[k]-b[k] for k in ('vx','vy','vz'))))
        assert dr < (0.05 if a['met']<816 else 1.) and dv<0.001, (a['t'],dr,dv)
    print(f'Half-step maxima {dr:.4g} m, {dv:.4g} m/s. High cutoff {high[-1]["h"]/1000:.2f} km failed.')
    print(f'Coast extrema {min(apsides(s)[0] for s in coast)/1000:.3f} to {max(apsides(s)[1] for s in coast)/1000:.3f} km')
    assert not stable(dict(x=radius+400001,y=0,z=0,vx=300,vy=6500,vz=0,thrust=0))
    print(f"Orbit verified for {sweep/math.tau:.6f} turns, {len(events)} events, repeat, hold and failure passed.")
