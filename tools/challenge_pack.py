"""Prepare an isolated static First Signal deployment. Never uploads anything.

Run from the project checkout. Pass a fresh Vite output tree, an unused
destination and, optionally, a verified read-only Drive film URL. Only shipped
assets and the audited static pages enter the archive. Build helper uses stdlib.
"""
import argparse
import csv
import hashlib
import io
import json
import lzma
from pathlib import Path
import re
import shutil
import struct
import zlib

from quiet import defer_heavy_job
from storage import check_space

PAGES = {"flight.html", "hangar.html", "index.html", "history.html", "signal.html", "versions.html"}
DATA = set("""
T_Grove.png T_Mist.png T_Ripples.png T_Weather.png assembly.json credits.csv cut-low.bin cut.bin
effects.mjs effects.wasm fixture.json hall-low.glb hall.glb hall.json landing.sit mars-datum.bin
mars-high.jpg mars-low.bin mars.bin mars.jpg mixer.wasm moon-approach.bin moon-low-approach.bin
moon-low.bin moon-low.jpg moon.bin moon.jpg night-world-low.bin night-world.bin night.bin orbit.csv
pad-low.glb pad.glb peninsula-night.bin peninsula.jpg pilot.mjs pilot.wasm recovery-low.glb
recovery.glb reference.json region.jpg rig.glb section.mjs section.wasm shar-low.bin shar.bin
shar.jpg shore.bin site.json sources.json sriharikota.jpg stands-low.bin stands.bin three-LICENSE.txt
vehicle-low.glb vehicle.glb wasm-notices.txt title-day.jpg title-clouds.jpg title-night.jpg world.200412.3x5400x2700.jpg
""".split())
TERRAIN = {"mars.bin","mars-low.bin","mars-datum.bin","moon.bin","moon-low.bin",
           "moon-approach.bin","moon-low-approach.bin"}
PUBLIC_EDUCATIONAL = {"SKY.day","SKY.night","SKY.cover","SITE.slp","SITE.44PLA","SITE.44PLV",
                      "SITE.44PMV","SITE.terrain","GEO.relief","GEO.elevation","GEO.cover",
                      "GEO.vigour","GEO.canopy","LUNA.color","LUNA.relief","MARS.color",
                      "MARS.high","MARS.relief"}


def independent_vehicle(data):
    """Keep part nodes and pivots. Remove the development-only identifier.

    The exporter gives each primitive independent position and normal data.
    Zero its obsolete buffers too. Never change an accessor used by other paint.
    """
    if data[:8] != b'glTF\x02\0\0\0' or data[16:20] != b'JSON':
        raise ValueError("Expected GLB 2.0")
    start = 20 + int.from_bytes(data[12:16], 'little')
    doc = json.loads(data[20:start])
    binary = bytearray(data[start+8:])
    if data[start+4:start+8] != b'BIN\0' or len(doc['buffers']) != 1:
        raise ValueError('Expected one embedded buffer')
    materials = doc['materials']
    rejected = {i for i,m in enumerate(materials) if m['name'] in ('finish.isro_blue','finish.isro_orange')}
    if len(rejected) != 2:
        raise ValueError('Recheck livery before distribution')
    keep, drop = set(), set()
    new_materials = [m for i,m in enumerate(materials) if i not in rejected]
    new_meshes, index = [], {}
    count = 0
    for i, mesh in enumerate(doc['meshes']):
        pieces = []
        for p in mesh['primitives']:
            ids = {p['indices'], *p['attributes'].values()}
            if p.get('material') in rejected:
                count += 1
                drop.update(ids)
            else:
                keep.update(ids)
                if 'material' in p:
                    p['material'] = new_materials.index(materials[p['material']])
                pieces.append(p)
        if pieces:
            index[i] = len(new_meshes)
            new_meshes.append(dict(mesh,primitives=pieces))
    if count != 4:
        raise ValueError(f'Review changed paint topology ({count})')
    views = lambda ids: {doc['accessors'][i]['bufferView'] for i in ids}
    protected = views(set(range(len(doc['accessors']))) - (drop-keep))
    if any(doc['accessors'][i]['bufferView'] in protected for i in drop-keep):
        raise ValueError('Paint shares storage with live geometry')
    for i in views(drop-keep):
        v = doc['bufferViews'][i]
        at, size = v.get('byteOffset',0), v['byteLength']
        binary[at:at+size] = bytes(size)
    for i in drop-keep:
        a = doc['accessors'][i]
        for bound in ('min','max'):
            if bound in a:
                a[bound] = [0] * len(a[bound])
    for node in doc['nodes']:
        if 'mesh' in node:
            old = node.pop('mesh')
            if old in index:
                node['mesh'] = index[old]
    doc.update(meshes=new_meshes,materials=new_materials)
    header = json.dumps(doc,separators=(',',':')).encode()
    header += b' ' * (-len(header)%4)
    if b'finish.isro_' in header:
        raise ValueError('Development paint was retained')
    return (data[:8]+struct.pack('<II',28+len(header)+len(binary),len(header))+
            b'JSON'+header+data[start:start+8]+binary)


def public_credits(data):
    reader = csv.DictReader(io.StringIO(data.decode('utf8')))
    buf = io.StringIO()
    writer = csv.DictWriter(buf,reader.fieldnames,lineterminator='\n')
    writer.writeheader()
    for row in reader:
        if row['asset_id'] in ('LV.mark','SKY.places'):
            continue
        if row['asset_id'] in PUBLIC_EDUCATIONAL:
            row['allowed_targets'] = 'Educational SITARA browser preview with credits'
        elif row['allowed_targets'] not in ('Web','Browser','Desktop and browser','All'):
            raise ValueError('Check distribution rights for '+row['asset_id'])
        writer.writerow(row)
    return buf.getvalue().encode()


def delta(data):
    """A second mixed difference on integer heights, modulo 65536."""
    import numpy as np
    width,height = struct.unpack('<HH',data[4:8])
    plain = zlib.decompress(data[8:])
    a = np.frombuffer(plain,dtype='<u2').reshape(height,width)
    d = a.copy()
    d[:,1:] -= a[:,:-1]
    d[1:,:] -= d[:-1,:].copy()
    signed = d.view('<i2')
    packed = ((signed<<1) ^ (signed>>15)).view('<u2')
    return data[:8]+packed.astype('u1').tobytes()+(packed>>8).astype('u1').tobytes(),plain

def prepare(source,destination,film=None):
    defer_heavy_job()
    check_space(destination,100_000_000)
    if film and not re.fullmatch(r'https://drive\.google\.com/file/d/[A-Za-z0-9_-]+/view(?:\?usp=[a-z_]+)?',film):
        raise ValueError('Supply the verified Drive viewer URL')
    items = {}
    for path in sorted(source.rglob('*')):
        name = path.relative_to(source).as_posix()
        if path.is_symlink():
            raise ValueError('Source must not contain links')
        if path.is_dir():
            if name != 'assets':
                raise ValueError('Unexpected directory '+name)
            continue
        if re.fullmatch(r'assets/parts-[a-zA-Z0-9_-]+\.webp',name):
            art = Path(__file__).resolve().parents[1]/'web/src/workshop/parts.webp'
            if path.read_bytes()!=art.read_bytes():
                raise ValueError('Unexpected catalogue image')
        elif name not in PAGES|DATA and not re.fullmatch(r'assets/[a-zA-Z0-9_.-]+-[a-zA-Z0-9_-]+\.(css|js|svg)',name):
            raise ValueError('Unexpected site file '+name)
        items[name] = path
    if (PAGES|DATA) - items.keys():
        raise ValueError('Missing inputs '+str((PAGES|DATA)-items.keys()))
    destination.mkdir(parents=True,exist_ok=False)
    manifest = []
    with (destination/'flight.pack').open('xb') as file:
        # Keep the shared address and the direct game link identical.
        public = {**items,'index.html':items['flight.html'],'explore.html':items['index.html']}
        for name,path in sorted(public.items()):
            defer_heavy_job()
            content = path.read_bytes()
            if any(t in content for t in (b'/Users/',b'file:///',b'BEGIN PRIVATE KEY',b'@gmail.com',b'sourceMappingURL')):
                raise ValueError('Review local data in '+name)
            if name in ('index.html','flight.html'):
                if content.count(b'id="explore" href="/"')!=1:
                    raise ValueError('Check the vehicle study link')
                content = content.replace(b'id="explore" href="/"',b'id="explore" href="/explore.html"')
            if name in ('vehicle.glb','vehicle-low.glb'):
                content = independent_vehicle(content)
            if name=='credits.csv':
                content = public_credits(content)
            if name=='versions.html' and film:
                at = b'<a href="/signal.html?backend=gl'
                if content.count(at)!=1:
                    raise ValueError('Missing log placement')
                link = f'<a href="{film}" target="_blank" rel="noreferrer">Watch the film ↗</a>\n      '
                content = content.replace(at,link.encode()+at)
            if name in TERRAIN:
                content,plain = delta(content)
                reference = content[:8]+plain
            else:
                reference = content
            packed = lzma.compress(content,preset=4) if path.suffix not in ('.jpg','.png','.webp') else content
            raw = len(content)<=len(packed)
            out = content if raw else packed
            manifest.append(dict(name=name,bytes=len(out),xz=not raw,grid=name in TERRAIN,
                                 sha=hashlib.sha256(reference).hexdigest()))
            file.write(out)
    (destination/'files.json').write_text(json.dumps(manifest,separators=(',',':')))
    shutil.copyfile(Path(__file__).with_name('challenge_unpack.py'),destination/'unpack.py')
    config = {'framework':None,'buildCommand':'python3 unpack.py','outputDirectory':'dist',
              'headers':[{'source':'/assets/(.*)','headers':[
                  {'key':'Cache-Control','value':'public, max-age=31536000, immutable'}]}]}
    (destination/'vercel.json').write_text(json.dumps(config,indent=2)+'\n')
    size = sum(p.stat().st_size for p in destination.iterdir())
    if size>=100_000_000:
        raise ValueError('Archive too large for this deployment')
    print(len(manifest),'files,',size,'bytes. Local package only.')


if __name__=='__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source',type=Path)
    cli.add_argument('destination',type=Path)
    cli.add_argument('--film')
    prepare(**vars(cli.parse_args()))
