"""Independent limb and screenshot checks for the browser orbit view."""
import itertools
import json
import math
import subprocess
import sys
from pathlib import Path


def image(path):
    ppm = subprocess.check_output(['magick', path, '-depth', '8', 'ppm:-'])
    header, size, peak, data = ppm.split(b'\n', 3)
    w, h = map(int, size.split())
    assert header == b'P6' and peak == b'255' and len(data) == w*h*3
    return w, h, data


def check_pixels(path, shot):
    v = shot['view']
    w, h, pixels = image(path)
    radius = shot['radius']
    samples = v['plan']['path']
    x, y, z = samples[1:4]
    # Follow centres at vehicle longitude and 13 degrees above the subpoint.
    lon = math.atan2(y, x)
    lat = math.atan2(z, math.hypot(x, y)) + math.radians(13)
    assert math.dist(v['axis'], (math.cos(lat)*math.cos(lon),
                                 math.cos(lat)*math.sin(lon), math.sin(lat))) < 1e-6
    eye = 3.4

    def matches(u, v, colour):
        for j in range(v-3, v+4):
            for i in range(u-3, u+4):
                start = 3*(j*w+i)
                if all(abs(a-b) < 6 for a, b in zip(pixels[start:start+3], colour)):
                    return True
        return False

    for ground, colour in ((False, (255,177,93)), (True, (111,237,242))):
        hits = visible = behind = leaks = 0
        for k in range(4 if ground else 1, len(samples), 7):
            a, b, c = samples[k:k+3]
            r = math.hypot(a,b,c)/radius
            dl = math.atan2(b,a)-lon+(shot['rotation'] if ground else 0)
            phi = math.atan2(c,math.hypot(a,b))
            depth = r*(math.sin(phi)*math.sin(lat)+math.cos(phi)*math.cos(dl)*math.cos(lat))
            scale = math.sqrt(eye*eye-1)*v['radius']/(eye-depth)
            u = round(v['cx']+scale*r*math.cos(phi)*math.sin(dl))
            t = round(v['cy']-scale*r*(math.sin(phi)*math.cos(lat)-math.cos(phi)*math.cos(dl)*math.sin(lat)))
            if not (4 <= u < w-4 and 4 <= t < h-4):
                continue
            # The visible angular span is the sum of the two tangent angles.
            angle = math.acos(min(1,max(-1,depth/r)))
            if angle < math.acos(1/eye)+math.acos(min(1,1/r)):
                visible += 1
                hits += matches(u,t,colour)
            elif depth < -.15:
                behind += 1
                leaks += matches(u,t,colour)
        print(path.stem, 'ground' if ground else 'coast', f'{hits}/{visible}', 'far', f'{leaks}/{behind}')
        assert visible >= 45 and hits >= .78*visible and behind > 40 and leaks < .14*behind


def check(root):
    for tag in ('gpu','gl','touch'):
        data = json.loads((root/(tag+'.json')).read_text())
        for shot in data:
            labels = shot['view']['labels']
            for a,b in itertools.combinations(labels,2):
                assert (a['x']+a['width'] <= b['x'] or b['x']+b['width'] <= a['x']
                        or abs(a['y']-b['y']) >= 23), (tag,shot['name'],a,b)
            if shot['name'] in ('transfer','coast','certified','restored'):
                assert any(l['name']=='Orbital module' for l in labels)
                check_pixels(root/f"{tag}-{shot['name']}.png",shot)


if __name__ == '__main__':
    check(Path(sys.argv[1]))
