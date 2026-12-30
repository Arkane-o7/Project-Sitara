"""Assemble checked client inputs, fetching missing Earth layers if necessary."""
from pathlib import Path
from earth_data import layers,weather,title_layers,regional_lights,peninsula,world_lights
from site_data import prepare
import lunar_maps
import mars_maps
from quiet import defer_heavy_job
from storage import check_space
from mist_pack import pack as mist
import argparse
import shutil
import subprocess
import sys

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--bridge-only',action='store_true',
                    help='omit the flight WASM when testing the loopback server only')
args=parser.parse_args()
defer_heavy_job()
public=root/"build/web-data"
# Allow room for the staged assets, trace, Earth layers and metadata.
asset_bytes = sum(path.stat().st_size for path in (root/"build/assets").glob("*.glb"))
check_space(public, extra=asset_bytes + 200_000_000)
public.mkdir(parents=True,exist_ok=True)
for name in ("pilot.mjs","pilot.wasm","section.mjs","section.wasm","effects.mjs","effects.wasm","mixer.wasm","wasm-notices.txt"):
    src=root/"build/wasm"/name
    if args.bridge_only and name.startswith('pilot.'):
        (public/name).unlink(missing_ok=True)
    elif not src.is_file():
        parser.error("Compile the browser module as described in README.md before building web data.")
    else:
        shutil.copyfile(src,public/name)
def native(name):
    return root/"build/native"/("Release/"+name+".exe" if sys.platform=="win32" else name)
def run(*args):
    subprocess.run(args,cwd=root,check=True)
run(sys.executable,"tests/asset.py","build/assets")
run(sys.executable,"tests/first_mesh.py","build/assets")
run(sys.executable,"tests/mission_room.py","build/assets")
run(sys.executable,"tests/launch_boat.py","build/assets")
run(sys.executable,"tests/chest_fit.py","build/assets")
run(sys.executable,"tests/suit_room.py","build/assets")
run(sys.executable,"tests/well_mesh.py","build/assets")
run(sys.executable,"tests/orbit.py",native("orbit"),"--trace",public/"orbit.csv")
run(native("clouds"),public/"clouds.bin")
mist(public)
mist(public,"ripples","T_Ripples")
prepare(public)
day,night,cover=layers()
weather(public,night,cover)
title_layers(public,day,night,cover)
regional_lights(public)
peninsula(public)
world_lights(public)
lunar_maps.prepare(public)
mars_maps.prepare(public)
# The non-colour pack replaces both intermediate files in the served build.
(public/"clouds.bin").unlink()
(public/night.name).unlink(missing_ok=True)
for path in [day,*(root/"build/assets").glob("*.glb"),root/"build/assets/assembly.json",root/"build/assets/hall.json"]:
    shutil.copyfile(path,public/path.name)
shutil.copyfile(root/"assets/moon/landing.sit",public/"landing.sit")
shutil.copyfile(root/"assets/earth/shore.sit",public/"shore.bin")
shutil.copyfile(root/"assets/credits.csv",public/"credits.csv")
shutil.copyfile(root/"web/node_modules/three/LICENSE",public/"three-LICENSE.txt")
shutil.copyfile(root/"tests/fixtures/circular_orbit.json",public/"fixture.json")
shutil.copyfile(root/"missions/gaganyaan/reference.json",public/"reference.json")
shutil.copyfile(root/"research/sources.json",public/"sources.json")
