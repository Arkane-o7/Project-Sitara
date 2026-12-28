"""Audit both rollout lines, the truck pivots and independent pad-local asset datums."""
import argparse
from pathlib import Path
import math
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from yard_path import ALIGNMENT as path, absolute, BASE, PAIR


def follow(exe):
    program = ['node',exe] if exe.suffix == '.js' else [exe]
    lines = subprocess.check_output([*program, '--samples'], text=True).splitlines()
    worst, play, contact, spin = 0., 0., 0., 0.
    previous = {}
    assert len(lines) > 4000
    for line in lines:
        distance, e, n, h, yaw, *angles = map(float, line.split())
        tx, ty, tz, angle = path.at(distance)
        ae, an = absolute(tx, ty)
        worst = max(worst, math.dist((e, n, h), (ae, an, tz-BASE)), abs(yaw-angle-path.install))
        assert len(angles) == 24
        for i in range(4):
            fore, lateral, rise, turn, roll, grade = angles[6*i:6*i+6]
            assert 0<=grade<.003
            end = 7. if i & 2 else -7.
            side = PAIR*.5 if i & 1 else -PAIR*.5
            assert abs(end-fore)<1e-6 and abs(turn)<.012
            play = max(play, abs(side-lateral))
            a = math.cos(angle)
            b = math.sin(angle)
            x, y = tx+fore*a-lateral*b, ty+fore*b+lateral*a
            if i in previous:
                px, py, last = previous[i]
                spin = max(spin, abs(math.hypot(x-px,y-py)-abs(roll-last)*.5))
            previous[i] = x, y, roll
            for axle in (-2.875, -.985, .985, 2.875):
                # Centre of each axle, transformed through the actual bogie.
                u = x+axle*math.cos(angle+turn)
                v = y+axle*math.sin(angle+turn)
                # Find the nearest point of the curved line in this neighbourhood.
                d = fore+axle
                for _ in range(4):
                    rx, ry, rh, ra = path.wheel(distance, d)
                    dx = u-rx
                    dy = v-ry
                    d += dx*math.cos(ra)+dy*math.sin(ra)
                lateral_error = -dx*math.sin(ra)+dy*math.cos(ra)-side
                assert abs(rh-tz-rise)<.009
                assert abs(rh-tz-rise-axle*grade)<.00018
                contact=max(contact,abs(lateral_error))
    assert worst < 2e-7 and play < .044 and contact < .009 and spin < .001
    print(f'{len(lines)} stations, transform {worst:.2g} m, '
          f'pivot travel {1000*play:.2f} mm, rail offset {1000*contact:.2f} mm, '
          f'rolling distance error {1000*spin:.3f} mm per sample.')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('exe',type=Path)
    follow(parser.parse_args().exe)
