"""Independent raw longitude intersections and held-out A09 beach check."""
import argparse
from bisect import bisect_right
import hashlib
import math
from pathlib import Path
import random
from statistics import median
import struct
import subprocess
import sys
from zipfile import ZipFile
import zlib

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import site_data


def sample(binary, points):
    text = ''.join(f'{lat:.10f} {lon:.10f}\n' for lat, lon in points)
    rows = subprocess.check_output([binary, '--survey'], input=text, text=True).splitlines()
    assert len(rows) == len(points)
    return [tuple(map(int, line.split())) for line in rows]


def global_check(binary):
    # Independent eastward ray in original double precision. The main kernel
    # casts north and walks quantized delta runs on the opposite axis.
    rng = random.Random(1957)
    rows = [deg + rng.uniform(.02, .98) for deg in range(-90, 90)]
    layers = []
    for part in ('land', 'minor_islands'):
        crossings = [[] for _ in rows]
        layers.append(crossings)
        with ZipFile(ROOT / 'assets/cache/shore' / (part + '.zip')) as source:
            data = source.read('ne_10m_' + part + '.shp')
        at = 100
        while at < len(data):
            words, = struct.unpack_from('>I', data, at + 4)
            n, k = struct.unpack_from('<II', data, at + 44)
            cuts = struct.unpack_from('<%dI' % n, data, at + 52) + (k,)
            start = at + 52 + 4 * n
            for lo, hi in zip(cuts, cuts[1:]):
                path = struct.iter_unpack('<dd', data[start + lo * 16:start + hi * 16])
                x0, y0 = next(path)
                for x, y in path:
                    if y != y0:
                        i = bisect_right(rows, min(y0, y))
                        while i < len(rows) and rows[i] < max(y0, y):
                            crossings[i].append(x0 + (x - x0) * (rows[i] - y0) / (y - y0))
                            i += 1
                    x0, y0 = x, y
            at += 8 + words * 2
    points, expected = [], []
    for y, *lines in zip(rows, *layers):
        for xs in lines:
            xs.sort()
            assert len(xs) % 2 == 0
        for x in [-179.999, 179.999, rng.randrange(-179, 180)] + [rng.uniform(-180, 180) for _ in range(24)]:
            # Exclude both deliberate edits from the raw archive comparison.
            if abs(y) < .01 and abs(x) < .01 or 13.5 < y < 14 and 80 < x < 80.5:
                continue
            points.append((y, x))
            expected.append(1 if any(bisect_right(xs, x) % 2 for xs in lines) else 2)
    matches = sample(binary, points)
    errors = [(p, a, b) for p, a, (b, _) in zip(points, expected, matches) if a != b]
    print(f'Unmodified chart, {len(points)} probes, {len(errors)} mismatches')
    assert not errors, errors[:8]


def observed(cache, date):
    # Decode only the western 1024-pixel strips containing the outer surf.
    checks = {n: sha for n, _, _, sha in site_data.SCENES[date][1]}
    blocks = []
    for index in (78, 89):
        packed = (cache / f'{date}-{index}.raw').read_bytes()
        assert hashlib.sha256(packed).hexdigest() == checks[index]
        blocks.append(zlib.decompress(packed))
    result = []
    for north in range(-9000, 11001, 250):
        edges = []
        for line in range(round(1145.845618 - north / 10) - 5, round(1145.845618 - north / 10) + 6):
            if line >= 2048:
                continue
            at = line % 1024 * 3072
            row = bytearray(blocks[line // 1024][at:at + 3072])
            for i in range(3, len(row)):
                row[i] = (row[i] + row[i - 3]) & 255
            end = next(x for x in range(1000, 650, -1)
                       if row[x * 3] > 170 and row[x * 3 + 1] > 155
                       and row[x * 3] >= row[x * 3 + 2] - 18)
            edges.append(round((end + 1 - 658.838751) * 10))
        result.append((north, median(edges)))
    return result


def shar_check(binary, cache):
    may, dec = [observed(cache, date) for date in ('20260519', '20251215')]
    # Independent linearization about the launch pad. The SLP-to-FLP baseline
    # fixes the local sign of grid convergence (+502 m grid, +498 m true east).
    def point(north, east):
        lat = 13.7199 + (north + .003186 * east) / 110602.
        lon = 80.2304 + (east - .003186 * north) / (111305. * math.cos(math.radians(lat)))
        return lat, lon
    points = [point(n, e + d) for n, e in dec for d in range(-90, 91, 2)]
    response = sample(binary, points)
    gap, model = [], []
    for i, ((n, beach), (n2, authored)) in enumerate(zip(dec, may)):
        assert n == n2
        strip = response[91 * i:91 * (i + 1)]
        assert strip[0] == (1, 1) and strip[-1] == (2, 1) and strip == sorted(strip), (n, strip)
        location = -91 + 2 * strip.index((2, 1)) + beach
        gap.append(abs(location - beach))
        model.append(abs(location - authored))
    print(f'{len(gap)} launch coast lines in metres. May median {median(model)}, max {max(model)}. '
          f'December median {median(gap)}, max {max(gap)}')
    assert max(model) <= 12 and max(gap) <= 72


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('executable', type=Path)
    parser.add_argument('--site', type=Path, default=ROOT / 'research/local/site')
    args = parser.parse_args()
    global_check(args.executable.resolve())
    shar_check(args.executable.resolve(), args.site)
