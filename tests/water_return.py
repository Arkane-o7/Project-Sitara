"""A short off-target sea flight. Do not use as the nominal three-day return."""
import argparse
import math
from pathlib import Path
from portable import PILOT, run, equivalent
from return_profile import launch, geometry

# Keep the original v5 absolute ignition. The v6 lock occurs two ticks later.
BURN = 193041
LOW = 245980
open_water = launch[:-2] + [f'advance {BURN} 0', f'cmd {BURN} 6 1 1 29 2']


def check(exe):
    rows = run(exe, open_water + [f'advance {LOW} 0', f'seek {BURN}', 'live'])
    burn, end, past, live = [row['state'] for row in rows[-4:]]
    assert burn == past and end == live
    assert burn['phase'] == 'deboost' and burn['home']['start'] == str(BURN)
    assert end['phase'] == 'descent' and 5 < end['altitude'] < 12 and end['rig']['open'] == 3
    assert end['home']['plan'] == burn['home']['plan']
    plan = end['home']['plan']['nominalLanding']
    assert plan['surface'] == 'ocean' and not plan['nearShore']
    _, lat, lon = geometry(end)
    assert abs(lat - 5.0232) < .01 and abs(lon - 56.3702) < .01
    delta = math.hypot(lat - plan['latitude'], (lon - plan['longitude']) * math.cos(math.radians(lat)))
    error = 6378136.6 * math.radians(delta)
    time = (LOW - BURN) * .05 - plan['afterBurn']
    assert error < 3000 and abs(time) < 8 and abs(plan['down'] + end['vertical']) < .35
    print(f'{lat:.6f}° N, {lon:.6f}° E at {end["altitude"]:.2f} m. '
          f'Difference from nominal surface estimate {error:.2f} m, {time:+.2f} s.')
    return rows


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--native', type=Path, default=PILOT)
    parser.add_argument('--wasm', type=Path)
    args = parser.parse_args()
    native = check(args.native)
    if args.wasm:
        equivalent(native, check(args.wasm), {})
