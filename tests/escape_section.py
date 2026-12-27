"""Meridional cut through a corner of the exported folded array at +1 m travel.

python3 tests/escape_section.py OLD_DIR NEW_DIR OUTPUT.svg
Render SVG directly in a browser or with rsvg-convert. No CAD is assumed.
"""
import math
from pathlib import Path
import sys
from profile import vertices


def section(mesh):
    angle = math.radians(22.47)
    c, s = math.cos(angle), math.sin(angle)
    lines = {'SM': [], 'CY': [], 'ES': []}
    for part, layer, triangle in vertices(mesh, triangles=True):
        if part not in lines or (part == 'CY' and layer != 'collar'):
            continue
        if min(v[2] for v in triangle) > 36.8:
            continue
        tri = [(c*x+s*y, c*y-s*x, z) for x,y,z in triangle]
        cut = []
        for i, (a,b,h) in enumerate(tri):
            u,v,w = tri[i-1]
            if (b > 0) == (v > 0):
                continue
            k = b/(b-v)
            cut.append((a+(u-a)*k, h+(w-h)*k))
        if len(cut) == 2 and max(cut[0][0], cut[1][0]) > 1:
            lines[part].append(cut)
    return lines


def plate(old, new, path):
    out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1016 880" width="1016" height="880">',
           '<rect width="1016" height="880" fill="#101820"/>',
           '<g font-family="Helvetica, sans-serif" fill="#e7f1fa">',
           '<text x="34" y="40" font-size="24">Escape fairing · folded solar array</text>',
           '<text x="34" y="70" font-size="16" fill="#b0c4d7">Exported mesh section at 22.47°  /  axial travel 1.00 m  /  dimensions in metres</text>']
    for i, directory in enumerate((old,new)):
        x = 96+492*i
        data = section(directory/'vehicle.glb')
        assert bool(data['CY']) == bool(i)
        label = 'Carrier retains collar' if i else 'Collar rises with shell'
        out.append(f'<text x="{x}" y="123" font-size="21">{label}</text>')
        out.append(f'<clipPath id="p{i}"><rect x="{x}" y="163" width="355" height="602"/></clipPath>')
        for j in range(7):
            z = 34+j*.4
            y = 748-j*91
            out.append(f'<path d="M{x} {y}h355" stroke="#2b3b4b"/>')
            out.append(f'<text x="{x-54}" y="{y+5}" font-size="15" fill="#94acbf">{z:.1f}</text>')
        for j in range(4):
            u = x+j*91
            out.append(f'<path d="M{u} 163V765" stroke="#2b3b4b"/>')
            out.append(f'<text x="{u-10}" y="787" font-size="15" fill="#94acbf">{1.2+.4*j:.1f}</text>')
        for part, colour in [('SM','#82dec4'), ('CY','#a3bbff'), ('ES','#ffb36d')]:
            lines = []
            for a,b in data[part]:
                for op,(r,h) in zip('ML',(a,b)):
                    z = h+(1 if part == 'ES' else 0)
                    lines.append(f'{op}{x+227.5*(r-1.2):.2f} {748-227.5*(z-34):.2f}')
            out.append(f'<path d="{" ".join(lines)}" clip-path="url(#p{i})" '
                       f'fill="none" stroke="{colour}" stroke-width="2"/>')
        if not i:
            out.append(f'<circle cx="{x+192}" cy="476" r="61" stroke="#ff7474" stroke-dasharray="5 4" fill="none"/>')
    for x,colour,label in ((95,'#82dec4','Service module and wings'),
                           (428,'#ffb36d','Moving shell'),(645,'#a3bbff','Retained adapter')):
        out.append(f'<path d="M{x} 838h24" stroke="{colour}" stroke-width="4"/>')
        out.append(f'<text x="{x+34}" y="843" font-size="17">{label}</text>')
    out.append('</g></svg>')
    path.write_text('\n'.join(out)+'\n')


if __name__ == '__main__':
    plate(*map(Path, sys.argv[1:]))
