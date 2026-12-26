"""Assemble only the checked public client inputs, with no network access."""
from pathlib import Path
from earth_data import layers
import shutil
import subprocess
import sys

root=Path(__file__).resolve().parents[1]
public=root/"build/web-data"
public.mkdir(parents=True,exist_ok=True)
def native(name):
    return root/"build/native"/("Release/"+name+".exe" if sys.platform=="win32" else name)
def run(*args):
    subprocess.run(args,cwd=root,check=True)
run(sys.executable,"tests/asset.py","build/assets")
run(sys.executable,"tests/orbit.py",native("orbit"),"--trace",public/"orbit.csv")
run(native("clouds"),public/"clouds.bin")
for path in [*layers(),*(root/"build/assets").glob("*.glb"),root/"build/assets/assembly.json"]:
    shutil.copyfile(path,public/path.name)
shutil.copyfile(root/"assets/credits.csv",public/"credits.csv")
shutil.copyfile(root/"web/node_modules/three/LICENSE",public/"three-LICENSE.txt")
shutil.copyfile(root/"tests/fixtures/circular_orbit.json",public/"fixture.json")
shutil.copyfile(root/"missions/gaganyaan/reference.json",public/"reference.json")
shutil.copyfile(root/"research/sources.json",public/"sources.json")
