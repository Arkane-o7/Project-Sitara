"""Audit every 20 Hz pad escape sample and vary one condition at a time.

The measured 2018 PAT and later crew system are different vehicles. Compare
their scale and sequence, never drive the integrator with those points.
"""
import csv
import io
import json
import math
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
CHART = json.loads((ROOT / 'assets/earth/shar.json').read_text())
RADIUS = 6378136.6
SPIN = math.tau / 86164.09054
STEP = .05


def offshore(east, north):
    # Independent, approximate A08 grid interpolation. Within a few km
    # of the pad, retain a 90 m guard for projection and A09 differences.
    turn = math.radians(CHART['gridNorthDeg'])
    c = math.cos(turn) * CHART['scale']
    s = math.sin(turn) * CHART['scale']
    x, y = c*east-s*north, s*east+c*north
    t = (y-CHART['firstNorth']) / CHART['spacing']
    i = math.floor(t)
    assert 0 <= i < len(CHART['edge'])-1
    a, b = CHART['edge'][i:i+2]
    return x - (a+(b-a)*(t-i))


def check(row):
    x, y, z, vx, vy, vz = (row[key] for key in ('x', 'y', 'z', 'vx', 'vy', 'vz'))
    assert abs(math.hypot(x, y, z) - RADIUS - row['h']) < 2e-7
    assert abs(math.hypot(vx+SPIN*y, vy-SPIN*x, vz)-row['ground']) < 1e-6
    assert abs((x*vx+y*vy+z*vz)/(RADIUS+row['h'])-row['radial']) < 1e-6
    assert abs(.5*row['rho']*row['air']**2-row['q']) < 1e-5
    assert 0 <= row['grids'] <= 1 and 0 <= row['angle'] <= 180
    assert 11-1e-6 <= row['reserve'] <= 3950
    if row['phase'] == 'escape':
        assert abs(row['kg']-17550-row['reserve']) < 1e-6
    if row['phase'] == 'reorient':
        assert row['kg'] == 5000 and row['gap'] >= -.001
    if row['age'] >= 23.1:
        assert abs(row['reserve']-11) < 1e-6


def trial(cmd, *args, land=False):
    run = subprocess.run([*cmd, *args], capture_output=True, text=True, check=True, timeout=60)
    rows = []
    for i, values in enumerate(csv.DictReader(io.StringIO(run.stdout))):
        r = {k: v if k in ('phase', 'cause') else float(v) for k, v in values.items()}
        assert abs(r['age'] - i*STEP) < 1e-8
        if i:
            assert r['tick'] == rows[-1]['tick']+1
            assert r['reserve'] <= rows[-1]['reserve']+1.e-7
            assert r['grids'] >= rows[-1]['grids']
        check(r)
        rows.append(r)
    events = [line.split() for line in run.stderr.splitlines() if line and line[0] in '-0123456789']
    def once(name):
        found = [(float(e[0]), float(e[2])) for e in events if e[1] == name]
        assert len(found) == 1, (args, name, found)
        return found[0]
    assert rows[0]['kg'] == 21500 and .99 < rows[0]['g'] < 1.01
    assert rows[10]['grids'] < 1 and rows[11]['grids'] == 1
    assert once('pitch-ignition')[0] == .9 < once('high-tail')[0] < once('low-tail')[0]
    released, q = once('shield-free')
    assert 20 <= released < 30 and 0 < q <= 3000
    clear, gap = once('shroud-clear')
    assert released < clear < released+1 and gap >= 5.36
    cover = once('cover-mortars')[0]
    condition = rows[round(cover/STEP)]
    assert cover >= released+9.26 and condition['radial'] < 0 and condition['angle'] <= 40.5
    assert cover < once('drogue-mortars')[0] < once('pilot-mortars')[0] < once('main-descent')[0]
    assert not any(e[1] in ('ignition', 'plug-free', 'service-release', 'orbit-certified') for e in events)
    last = rows[-1]
    distance = offshore(last['east'], last['north'])
    if land:
        assert last['cause'] == 'land-impact' and last['phase'] == 'failed' and distance < -90
        assert not any(e[1] == 'splashdown' for e in events)
    else:
        assert last['phase'] == 'afloat' and distance > 90 and once('splashdown')[0] == last['age']
    print(f"{' '.join(args) or 'drill'}: T+{last['age']:.2f} {last['phase']}, "
          f"E {last['east']:.3f}, N {last['north']:.3f} m, shoreline {distance:+.1f} m, "
          f"{last['contact']:.4f} m/s, max h {max(r['h'] for r in rows):.2f} m, "
          f"release {q:.2f} Pa, cover {cover:.2f} s at {condition['angle']:.2f} deg")
    return rows


def main(path):
    cmd = (['node'] if path.suffix in ('.js', '.mjs') else [])+[str(path.resolve())]
    assert offshore(5100, -1300) > 3000
    base = trial(cmd)
    assert 2400 < max(r['h'] for r in base) < 3300
    assert 7 < max(r['g'] for r in base[:400]) < 10
    for refine in ('2', '4'):
        fine = trial(cmd, '--step', refine)
        assert len(fine) == len(base) and all(a['phase'] == b['phase'] for a, b in zip(base, fine))
        for key, bound in [('h', .15), ('east', .15), ('north', .15), ('ground', .1)]:
            delta = max(abs(a[key]-b[key]) for a, b in zip(base, fine))
            print(f"refinement {refine} peak difference {key} {delta:.6g}")
            assert delta < bound, (refine, key, delta)
    calm = trial(cmd, '--east', '0', land=True)
    onshore = trial(cmd, '--east', '-3', land=True)
    strong = trial(cmd, '--east', '11')
    assert onshore[-1]['east'] < calm[-1]['east'] < base[-1]['east'] < strong[-1]['east']
    light = trial(cmd, '--density', '.9')
    dense = trial(cmd, '--density', '1.1')
    assert max(r['h'] for r in dense) < max(r['h'] for r in base) < max(r['h'] for r in light)
    delayed = trial(cmd, '--hold', '11', '--remaining', '4.5')
    assert delayed[0]['tick'] == base[0]['tick'] + 270
    assert abs(delayed[-1]['east']-base[-1]['east']) > 1
    for flags in [('--step', '0'), ('--east', 'nan'), ('--remaining', '0.001'), ('--hold', '-1')]:
        assert subprocess.run([*cmd, *flags], timeout=10).returncode == 2


if __name__ == '__main__':
    main(Path(sys.argv[1]))
