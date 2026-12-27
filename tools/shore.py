"""Rebuild the Natural Earth and Sentinel coastline or embed the checked-in source pack.

Run with --rebuild for fresh upstream archives or --cached with a warm cache.
Normal offline builds only need --embed FILE.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import struct
from urllib.request import urlopen
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'assets/earth/shore.sit'
SOURCES = {
    'land': ('5.1.1', 'e547d749445eaa0964aba76738090ec88f5e63c4585122170f98c67a7ea922dc'),
    'minor_islands': ('4.1.0', '47c0b3ce26df7b4dbabdbb251023918cb2f5c83462a426288f1f253da7284db2'),
}
SCALE = 10000
MAGIC = b'SIcoast1'
HASH = '1e31c2f12db4e913c2916b7099b02d979b00d07af0f6a5def6d75afbcf85ef48'


def rings(name, download):
    archive = ROOT / 'assets/cache/shore' / (name + '.zip')
    stem = 'ne_10m_' + name
    if download:
        with urlopen('https://naturalearth.s3.amazonaws.com/10m_physical/' + stem + '.zip',
                     timeout=40) as r:
            blob = r.read(8 << 20)
    else:
        blob = archive.read_bytes()
    version, digest = SOURCES[name]
    if hashlib.sha256(blob).hexdigest() != digest:
        raise ValueError('review upstream revision for ' + name)
    if download:
        archive.parent.mkdir(exist_ok=True, parents=True)
        archive.write_bytes(blob)
    with zipfile.ZipFile(archive) as f:
        if f.read(stem + '.VERSION.txt').decode().strip() != version:
            raise ValueError('unexpected version of ' + name)
        shp = f.read(stem + '.shp')
    p = 100
    while p < len(shp):
        _, words = struct.unpack_from('>II', shp, p)
        p += 8
        kind, count, points = struct.unpack_from('<I32xII', shp, p)
        if kind != 5 or 2 * words != 44 + 4 * count + 16 * points:
            raise ValueError('expected polygon records')
        offsets = struct.unpack_from('<%dI' % count, shp, p + 44) + (points,)
        base = p + 44 + 4 * count
        for start, end in zip(offsets, offsets[1:]):
            segment = memoryview(shp)[base + 16 * start:base + 16 * end]
            ring = [(round(x * SCALE), round(y * SCALE))
                    for x, y in struct.iter_unpack('<dd', segment)]
            if len(ring) < 4 or ring[0] != ring[-1]:
                raise ValueError('invalid polygon')
            yield ring
        p += 2 * words


def shar_vertex(east, north, chart):
    # Convert a small patch in grid metres to WGS84 via the tangent plane.
    # The grid angle and local scale use G19 at the second pad in UTM 44N.
    theta = math.radians(chart['gridNorthDeg'])
    c, s = math.cos(theta) / chart['scale'], math.sin(theta) / chart['scale']
    e, n = c * east + s * north, c * north - s * east
    phi = math.radians(13.7199)
    equator, e2 = 6378137., .00669437999014
    v = 1. - e2 * math.sin(phi)**2
    north_radius = equator * (1. - e2) / v**1.5
    east_radius = equator / math.sqrt(v)
    lat = phi + n / north_radius
    lon = 80.2304 + math.degrees(e / (east_radius * math.cos(lat)))
    return round(lon * SCALE), round(math.degrees(lat) * SCALE)


def chart_rings(download):
    chart = json.loads((OUTPUT.parent / 'shar.json').read_text())
    measured = [shar_vertex(x, chart['firstNorth'] + i * chart['spacing'], chart)
                for i, x in enumerate(chart['edge'])]
    # Known segments in the checksum-locked 5.1.1 file. Exclude the fictitious
    # Null Island and replace only the generalised east beach at Sriharikota.
    missing = {'shar', 'null'}
    shapes = set()
    for ring in rings('land', download):
        if ring == [(-48, -44), (-48, 48), (43, 48), (43, -44), (-48, -44)]:
            missing.remove('null')
            continue
        if (802493, 138003) in ring:
            start = ring.index((802493, 138003))
            end = ring.index((802380, 136602))
            if end - start != 5 or len(measured) != 81:
                raise ValueError('unexpected beach extent')
            ring[start:end + 1] = reversed(measured)
            missing.remove('shar')
        shapes.add(tuple(ring))
        yield ring
    if missing:
        raise ValueError('coast edits no longer apply')
    # v5.1.1 already includes 2763 identical quantized v4.1.0 island rings.
    for ring in rings('minor_islands', download):
        if tuple(ring) not in shapes:
            yield ring


def number(out, value):
    value = (value << 1) ^ (value >> 31)
    while value >= 128:
        out.append(128 | (value & 127))
        value >>= 7
    out.append(value)


def pack(download):
    # Contains modified Copernicus Sentinel data 2026. Made with Natural Earth.
    # Preserve orientation (including holes). Duplicate crossing edges in each
    # one-degree meridian strip they touch, never artificially close a chain.
    bands = [bytearray() for _ in range(360)]
    for ring in chart_rings(download):
        last = {}
        chains = []
        x0, y0 = ring[0]
        a = min(359, x0 // SCALE + 180)
        for index, (x, y) in enumerate(ring[1:]):
            b = min(359, x // SCALE + 180)
            for meridian in range(min(a, b), max(a, b) + 1):
                if meridian not in last or last[meridian][0] != index:
                    chain = bytearray()
                    number(chain, x0)
                    number(chain, y0)
                    chains.append((meridian, chain))
                else:
                    chain = last[meridian][1]
                number(chain, x - x0)
                number(chain, y - y0)
                last[meridian] = (index + 1, chain)
            a, x0, y0 = b, x, y
        for meridian, chain in chains:
            band = bands[meridian]
            number(band, len(chain))
            band.extend(chain)
    offsets = [len(MAGIC) + 361 * 4]
    for band in bands:
        offsets.append(offsets[-1] + len(band))
    return MAGIC + struct.pack('<361I', *offsets) + b''.join(bands)


def checked(blob):
    if hashlib.sha256(blob).hexdigest() != HASH:
        raise ValueError('unverified shoreline pack')
    return blob


def embed(path):
    # Short literals keep MSVC's single-string limit and the compiler's AST small.
    blob = checked(OUTPUT.read_bytes())
    if blob[:8] != MAGIC or struct.unpack_from('<I', blob, 8 + 360 * 4)[0] != len(blob):
        raise ValueError('incorrect shoreline header')
    embed_blocks(path, blob)


def embed_blocks(path, blob):
    enc = [r'\%03o' % i for i in range(256)]
    path.parent.mkdir(exist_ok=True, parents=True)
    with path.open('w', encoding='ascii') as f:
        f.write('// Generated by tools/shore.py\nconstexpr char blocks[][4097]={\n')
        for p in range(0, len(blob), 4096):
            f.write('"' + ''.join(map(enc.__getitem__, blob[p:p + 4096])) + '",\n')
        f.write('};\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--rebuild', action='store_true')
    mode.add_argument('--cached', action='store_true')
    mode.add_argument('--embed', type=Path)
    args = parser.parse_args()
    if args.embed:
        embed(args.embed)
    else:
        data = pack(args.rebuild)
        OUTPUT.parent.mkdir(exist_ok=True, parents=True)
        OUTPUT.write_bytes(checked(data))
        print(len(data), hashlib.sha256(data).hexdigest())
