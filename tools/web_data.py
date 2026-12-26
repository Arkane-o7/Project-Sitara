"""Assemble checked client inputs, fetching missing Earth layers if necessary."""
from pathlib import Path
from earth_data import layers
from site_data import prepare
from storage import check_space
import shutil
import subprocess
import sys

root=Path(__file__).resolve().parents[1]
public=root/"build/web-data"
# Allow room for the staged assets, trace, Earth layers and metadata.
asset_bytes = sum(path.stat().st_size for path in (root/"build/assets").glob("*.glb"))
check_space(public, extra=asset_bytes + 100_000_000)
public.mkdir(parents=True,exist_ok=True)
def native(name):
    return root/"build/native"/("Release/"+name+".exe" if sys.platform=="win32" else name)
def run(*args):
    subprocess.run(args,cwd=root,check=True)
run(sys.executable,"tests/asset.py","build/assets")
run(sys.executable,"tests/orbit.py",native("orbit"),"--trace",public/"orbit.csv")
run(native("clouds"),public/"clouds.bin")
prepare(public)
for path in [*layers(),*(root/"build/assets").glob("*.glb"),root/"build/assets/assembly.json"]:
    shutil.copyfile(path,public/path.name)
shutil.copyfile(root/"assets/credits.csv",public/"credits.csv")
shutil.copyfile(root/"web/node_modules/three/LICENSE",public/"three-LICENSE.txt")
shutil.copyfile(root/"tests/fixtures/circular_orbit.json",public/"fixture.json")
shutil.copyfile(root/"missions/gaganyaan/reference.json",public/"reference.json")
shutil.copyfile(root/"research/sources.json",public/"sources.json")
