"""Check the actual web handoff before bundling. Does not generate or fetch assets."""
import argparse
import json
import math
from pathlib import Path
import struct
import subprocess
import sys

from earth_data import NIGHT_CROP, PENINSULA, GLOBAL_NIGHT
from shore import HASH as SHORE_HASH
import terrain
import lunar_maps
import mars_maps
import zlib
from first_cut import encode as cut_patch
from scenario import resolve
from serve_web import digest
from storage import ROOT

DATA = ROOT / "build/web-data"
WASM = {"effects.mjs", "effects.wasm", "mixer.wasm", "pilot.mjs", "pilot.wasm",
        "section.mjs", "section.wasm", "wasm-notices.txt"}
GLBS = {"rig.glb", "pad.glb", "pad-low.glb", "vehicle.glb", "vehicle-low.glb",
        "recovery.glb", "recovery-low.glb", "hall.glb", "hall-low.glb"}
COPIES = {**{k: ROOT/"build/wasm"/k for k in WASM},
          **{k: ROOT/"build/assets"/k for k in GLBS | {"assembly.json", "hall.json"}},
          "landing.sit": ROOT/"assets/moon/landing.sit",
          "shore.bin": ROOT/"assets/earth/shore.sit",
          "credits.csv": ROOT/"assets/credits.csv",
          "fixture.json": ROOT/"tests/fixtures/circular_orbit.json",
          "reference.json": ROOT/"missions/gaganyaan/reference.json",
          "sources.json": ROOT/"research/sources.json",
          "three-LICENSE.txt": ROOT/"web/node_modules/three/LICENSE"}
FILES = set(COPIES) | lunar_maps.FILES | mars_maps.FILES | set("""
T_Mist.png T_Ripples.png T_Weather.png T_Grove.png orbit.csv region.jpg night.bin peninsula.jpg peninsula-night.bin
night-world.bin night-world-low.bin
shar-low.bin shar.bin cut.bin cut-low.bin shar.jpg site.json sriharikota.jpg
stands.bin stands-low.bin title-day.jpg title-clouds.jpg title-night.jpg world.200412.3x5400x2700.jpg
""".split())
MOVING = {"AP2.E", "AP2.A", "AP2.B",
          *("HOIST."+x for x in ("BRIDGE", "DRUM1", "DRUM2", "FALL", "HOOK")),
          *("HOIST.SLING."+x for x in ("LC", "CY", "ES", "HS", "OM"))}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def write_index(site, model, stamps, external=None):
    inputs = {p.relative_to(site).as_posix(): p for p in site.rglob('*') if p.is_file()}
    if external:
        require(set(external)==FILES, "Unexpected external files in the ZIP build.")
        require(not inputs.keys() & external.keys(), "Bundler produced duplicate site inputs.")
        inputs.update(external)
    files = {name: digest(p) for name,p in sorted(inputs.items())}
    changed = [name for name, mark in stamps.items() if files.get(name)!=mark]
    require(not changed, 'Site inputs changed during packaging. Check '+', '.join(changed))
    index = dict(schema=1, model=model, count=len(files), site=files)
    (site.parent/'build-info.json').write_text(json.dumps(index, indent=2)+'\n', encoding='utf8')


def check_data(folder=DATA):
    entries = list(folder.iterdir())
    unexpected = {p.name for p in entries if p.is_symlink() or not p.is_file() or not p.stat().st_size}
    unexpected |= {p.name for p in entries} ^ FILES
    require(not unexpected, "Missing, empty or unexpected web files "+", ".join(sorted(unexpected)))


def part_names(path):
    with path.open('rb') as f:
        magic, version, size, length, kind = struct.unpack('<4s4I', f.read(20))
        require(magic == b'glTF' and version == 2 and size == path.stat().st_size
                and length <= size-20 and kind == 0x4e4f534a, 'Invalid '+path.name)
        nodes = json.loads(f.read(length))["nodes"]
    return {n.get("extras", {}).get("part") for n in nodes if "mesh" in n}


def check_models(folder, stamps):
    assembly = json.loads((folder/"assembly.json").read_text())
    recovery = json.loads((ROOT/"build/assets/recovery.json").read_text())
    hall = json.loads((folder/"hall.json").read_text())
    room = next((p for p in hall["parts"] if p["id"] == "MCC.Hall"),None)
    require(room and sum(k.startswith("Station") for k in room["sockets"]) == 38,
            "Missing mission control stations")
    files = {**assembly["files"], **recovery["files"], **hall["files"]}
    require(set(files) == GLBS, 'Assembly, recovery and mission control exports must be complete')
    for name, mark in files.items():
        require(mark == stamps[name], 'Manifest mismatch in '+name)
    parts = {p['id'] for p in assembly['parts']}
    required = MOVING | {"ARM", "GATE", "LIFT", "CARRIER", "MOUNT", "T0", "VAB", "SVAB"}
    required.update({'FLP.PIF', 'FLP.Rail', 'FLP.Mast1', 'FLP.Mast2', 'FLP.Mast3', 'FLP.Wires',
                     'FLP.MST', 'FLP.Spur', 'FLP.Fixed', 'FLP.Mobile', 'FLP.Trench', 'FLP.Light'})
    tower=next((part for part in assembly["parts"] if part['id']=='FLP.MST'),None)
    require(tower and 'Park' in tower['sockets'], 'Missing parked tower station')
    lights=next((part for part in assembly['parts'] if part['id']=='FLP.Light'),None)
    require(lights and {'Aim','Bank1','Bank2','Bank3'}<=lights['sockets'].keys(),
            'Missing First Pad work-light sockets')
    first = next((part for part in assembly["parts"] if part['id']=='FLP.Rail'), None)
    require(first and all(prefix+mark in first['sockets'] for prefix in ('P9','P10','C60','M2','M1','M14','U38','U23','U24','N25','N19')
                          for mark in ('Eye','Look','Up','Edge')), 'Refresh the First Pad cameras')
    required.update(f'FLP.D{k}{side}' for k in range(1, 9) for side in 'LR')
    missing = required - parts
    require(not missing, 'Missing assembly pivots '+', '.join(sorted(missing)))
    suit_parts = {'REC.Fitting', 'REC.Van','REC.Slide','REC.WheelLR','REC.WheelRR',
                  'REC.WheelLF','REC.WheelRF'} | {f'REC.{key}{i}' for i in (1,2,3)
        for key in ('Liner', 'Rig', 'Blind', 'Dial', 'Feed', 'Head', 'Suit', 'BootL', 'BootR',
                    'ThighL', 'ThighR', 'KneeL', 'KneeR', 'ForeL', 'ForeR', 'UpperL', 'UpperR')}
    for suffix in ('', '-low'):
        require(suit_parts <= part_names(folder/('recovery'+suffix+'.glb')),
                'Refresh the van, fitting room and suit rigs '+suffix)
        installed = part_names(folder/("pad"+suffix+".glb")) | part_names(folder/("vehicle"+suffix+".glb"))
        missing = required - installed
        require(not missing, 'Missing '+(suffix or 'High')+' geometry '+', '.join(sorted(missing)))
    print(len(parts), 'parts and both detail levels agree with the two export manifests.')


def stands(path):
    raw = path.read_bytes()
    require(len(raw)>=16, 'Missing canopy header in '+path.name)
    tag, version, count, step = struct.unpack_from('<4sIII', raw)
    require(tag == b'SFOR' and version == 1 and 0 < count <= 24000 and
            step == 28 and len(raw) == 16+count*step, 'Invalid canopy layout in '+path.name)
    trees = {}
    for x, y, z, width, height, yaw, _, _, _, kind in struct.iter_unpack('<6f4B', memoryview(raw)[16:]):
        require(x*x+y*y+z*z < 16e6 and 1 < width < 30 and 1 < height < 32 and
                0 <= yaw < 6.284 and kind < 4, 'Invalid canopy location or shape in '+path.name)
        trees[x,y] = (height,kind)
    require(len(trees) == count, 'Duplicate stand location in '+path.name)
    return trees


def check_site(folder):
    coast = json.loads((folder/"site.json").read_text())
    require(coast['crs']==32644 and coast['spacing']==250 and len(coast['edge'])==81,
            'Incompatible Sriharikota registration')
    for name in ('shar.bin','shar-low.bin'):
        path = folder/name
        with path.open('rb') as f:
            header = f.read(16)
            require(len(header)==16, 'Missing terrain header in '+name)
            tag, version, nx, ny = struct.unpack('<4sIII', header)
        require(tag == b'SDEM' and version == 1 and min(nx,ny)>1 and
                path.stat().st_size==16+nx*ny*20, 'Invalid terrain grid in '+name)
    with (folder/'T_Grove.png').open('rb') as image:
        header = image.read(24)
    require(len(header)==24 and header.startswith(b'\x89PNG\r\n\x1a\n') and struct.unpack_from('>II',header,16)==(1024,512),
            'Missing or mis-sized canopy atlas')
    high, low = (stands(folder/name) for name in ('stands.bin','stands-low.bin'))
    require(low.keys() < high.keys() and all(high[k]==v for k,v in low.items()),
            'The Low canopy centres, heights and variants must agree with High')
    return len(high),len(low)


def check_registration(folder):
    # A matching header alone can admit an earlier grade or a shifted image.
    coast = json.loads((folder/'site.json').read_text())
    reference = json.loads((ROOT/'assets/earth/shar.json').read_text())
    x0, y0 = 416788.3875092016, 1516881.5438172778  # G19, EPSG:32644
    reference.update(origin=[x0,y0], pixel=[(x0-410200)/10,(1528340-y0)/10])
    require(coast == reference, 'Refresh the G19 / A08 Sriharikota registration')
    theta = math.radians(-coast['gridNorthDeg'])
    c, s = math.cos(theta)/coast['scale'], math.sin(theta)/coast['scale']
    u0, v0 = coast['pixel']
    for low, name in enumerate(('shar.bin', 'shar-low.bin')):
        rows, common, east = terrain.layout(coast, low)
        with (folder/name).open('rb') as stream:
            expected = struct.pack('<4sIII', b'SDEM', 1, len(common)+east+2, len(rows))
            require(stream.read(16) == expected, 'Refresh the terrain grid in '+name)
            grid=[terrain.columns(coast,n,common,east) for n in rows]
            def registered(i,j):
                e,n=grid[i][1][j],rows[i]
                stream.seek(16+20*(i*len(grid[i][1])+j))
                x,y,z,u,v=struct.unpack('<5f',stream.read(20))
                ex,ey=c*e-s*n,s*e+c*n
                ez=7-14-(ex*ex+ey*ey)/(2*terrain.R)
                return (math.hypot(x-ex,y-ey)<.002 and abs(z-ez)<.002 and
                        abs(2048*u-1024-u0-e/10)<.001 and abs(2048*v-v0+n/10)<.001)

            for i, n in enumerate(rows):
                if abs(n-terrain.FLP_N)>terrain.HALF:
                    continue
                _, cols = grid[i]
                for offset in (-terrain.HALF, 0, terrain.HALF):
                    e = terrain.FLP_E + offset
                    require(registered(i,cols.index(e)),
                            'Check First Pad position, grade and texture coordinates in '+name)
            for i,j in sorted(terrain.grade_contacts(rows,grid)):
                require(registered(i,j), 'Refresh the First Pad transfer grade in '+name)


def check_cut(folder):
    coast=json.loads((folder/'site.json').read_bytes())
    for tier in ('','-low'):
        grid=(folder/f'shar{tier}.bin').read_bytes()
        require((folder/f'cut{tier}.bin').read_bytes()==cut_patch(grid,coast),
                'Refresh First Pad terrain cut '+tier)


def changed_copies(stamps):
    return {key for key,path in COPIES.items() if not path.is_file() or digest(path)!=stamps[key]}


def validate(folder=DATA):
    check_data(folder)
    stamps = {key:digest(folder/key) for key in sorted(FILES)}
    model = resolve(ROOT/'missions/gaganyaan')[-1]
    errors = []
    if stamps['shore.bin']!=SHORE_HASH:
        errors.append('The return map needs the same shoreline as the pilot')
    if stamps['night.bin']!=NIGHT_CROP:
        errors.append('Rebuild the regional night lights with tools/web_data.py')
    for name,expected in (PENINSULA|GLOBAL_NIGHT).items():
        if stamps[name]!=expected:
            errors.append(f'Rebuild {name} with tools/web_data.py')
    wrong = changed_copies(stamps)
    if wrong:
        errors.append("Re-run tools/web_data.py to refresh "+", ".join(sorted(wrong)))
    try:
        check_models(folder, stamps)
        lunar_maps.check(folder)
        mars_maps.check(folder)
    except (OSError, ValueError, KeyError, struct.error, zlib.error) as exc:
        errors.append(str(exc))
    try:
        high, low = check_site(folder)
        check_registration(folder)
        check_cut(folder)
        print('Registered terrain and grove atlas with', high, 'High and', low, 'Low stands.', flush=True)
    except (OSError, ValueError, KeyError, struct.error) as exc:
        errors.append(str(exc))
    if not wrong.intersection(WASM):
        pilot = ROOT/'build/native'/('Release/pilot.exe' if sys.platform=='win32' else 'pilot')
        if subprocess.run(['node',ROOT/'web/test/bundle.mjs',folder,pilot,model],cwd=ROOT).returncode:
            errors.append('Rebuild and stage the browser and native modules together.')
    if errors:
        raise ValueError('\n'.join(errors))
    return model, stamps


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    try:
        revision, files = validate()
    except (OSError, ValueError) as error:
        parser.exit(1, str(error)+'\n')
    print('Checked', len(files), 'prepared files for', revision)
