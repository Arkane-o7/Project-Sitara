"""Estimate SLP rail heading from two pinned Sentinel-2 TCI scenes.

The independent image product is held out of the first fit. The result
constrains the direction of the *corridor*. Individual rails at 10 m GSD
and positions inside the building are unresolved.
"""
import hashlib
import json
import math
from pathlib import Path
from statistics import median
import zlib

from site_data import SCENES, ROOT


def band(date, cache):
    # The straight VAB approach lies within block 89 in both products.
    # 1024 x 1024 RGB, Deflate with horizontal predictor, column 1, row 8.
    block = (cache / (date+'-89.raw')).read_bytes()
    digest = next(item[-1] for item in SCENES[date][1] if item[0] == 89)
    if hashlib.sha256(block).hexdigest() != digest:
        raise ValueError('Unexpected Sentinel-2 block')
    pixels = bytearray(zlib.decompress(block))
    if len(pixels) != 1024*1024*3:
        raise ValueError('Bad TCI size')
    for y in range(0, len(pixels), 3072):
        for i in range(y+3, y+3072):
            pixels[i] = (pixels[i]+pixels[i-3]) & 255

    def sample(x, y):
        ix, iy = math.floor(x), math.floor(y)
        if not (0 <= ix < 1023 and 0 <= iy < 1023):
            raise ValueError('Outside the pinned image')
        index = (iy*1024+ix)*3
        value = 0.
        for j, fy in enumerate((1-y+iy, y-iy)):
            for k, fx in enumerate((1-x+ix, x-ix)):
                at = index+j*3072+k*3
                value += fy*fx*sum(pixels[at:at+3])/3
        return value
    return sample


def fit(date, cache, grid_north):
    # EPSG:32644 position of G19, as in site_raster.mjs. Sample at
    # pixel centres. t increases SW along a nominal diagonal, n toward NW.
    x0 = (416788.3875092016-410200)/10-.5
    y0 = (1518100-1516881.5438172778)/10-.5
    light = band(date, cache)
    centres = []
    for t in range(14, 92):
        if 47 <= t <= 52 or 82 <= t <= 85:
            continue  # junctions and apron
        stripe = [light(x0-(t+n)/math.sqrt(2), y0+(t-n)/math.sqrt(2))
                  for n in range(-4, 4)]
        # Locate a local ridge, fitting a parabola to the three closest
        # samples. Reject flat profiles, saturated areas and weak returns.
        peaks = []
        for i in range(1, len(stripe)-1):
            a, b, c = stripe[i-1:i+2]
            curve = 2*b-a-c
            if b >= max(a,c) and curve > 12 and b < 254:
                peaks.append((b, i-4+(c-a)/(2*curve)))
        if peaks:
            centres.append((t, max(peaks)[1]))
    if len(centres) < 40:
        raise ValueError('Insufficient support')
    # Median slope over baselines exceeding 300 m. Return cross-track
    # displacement separately. G19 stays the common origin for both pads.
    slope = median((v-u)/(j-i) for i,u in centres for j,v in centres if j-i >= 30)
    intercept = median(n-t*slope for t,n in centres)
    residual = median(abs(n-t*slope-intercept) for t,n in centres)
    yaw = 45-math.degrees(math.atan(slope))-grid_north
    return dict(date=date, samples=len(centres), yaw_deg=round(yaw,3),
                offset_m=round(intercept*10,1), median_residual_m=round(residual*10,1))


def review():
    chart = json.loads((ROOT/'assets/earth/shar.json').read_text())
    pack = json.loads((ROOT/'missions/gaganyaan/environment.json').read_text())
    yaw = pack['fields']['rail_yaw']['value']
    for date in ('20260519', '20251215'):
        row = fit(date, ROOT/'research/local/site', chart['gridNorthDeg'])
        print(json.dumps(row))
        if abs(row['yaw_deg']-yaw) > 1 or row['median_residual_m'] > 10:
            raise ValueError('Review corridor registration')


if __name__ == '__main__':
    review()
