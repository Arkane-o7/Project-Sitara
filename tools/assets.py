"""Rebuild and independently verify original glTF packs. Optionally render review plates."""
import argparse
from pathlib import Path
import shutil
import subprocess
import sys
from quiet import defer_heavy_job
from storage import check_space

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("--blender",default=shutil.which("blender") or "/Applications/Blender.app/Contents/MacOS/Blender")
parser.add_argument("--out",type=Path,default=Path("build/assets"))
parser.add_argument("--review",type=Path)
args=parser.parse_args()
defer_heavy_job()
# Allow for temporary copies and review renders, including a separate output volume.
check_space(args.out, extra=250_000_000)
if args.review:
    check_space(args.review, extra=250_000_000)
subprocess.run([args.blender,"--background","--factory-startup","--python-exit-code","1",
                "--python",str(root/"blender/assembly.py"),"--",str(args.out),
                *([str(args.review)] if args.review else [])],check=True)
subprocess.run([args.blender,"--background","--factory-startup","--python-exit-code","1",
                "--python",str(root/"blender/rescue.py"),"--",str(args.out)],check=True)
subprocess.run([args.blender,"--background","--factory-startup","--python-exit-code","1",
                "--python",str(root/"blender/hall.py"),"--",str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/mission_room.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/room_staff.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/launch_boat.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/chest_fit.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/cuff.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/suit_room.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/van_mesh.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/well_mesh.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/asset.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/cabin.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/profile.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/cryogenic.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/mount.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/pad.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/first_mesh.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/bay_fit.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/carrier_fit.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/path_geometry.py"),str(args.out)],check=True)
subprocess.run([sys.executable,str(root/"tests/lift_fit.py"),str(args.out)],check=True)

subprocess.run([args.blender,"--background","--factory-startup","--python-exit-code","1",
                "--python",str(root/"blender/check_upper.py"),"--",str(args.out)],check=True)
subprocess.run([args.blender,"--background","--factory-startup","--python-exit-code","1",
                "--python",str(root/"blender/sweep_cabin.py"),"--",str(args.out)],check=True)
subprocess.run([args.blender,"--background","--factory-startup","--python-exit-code","1",
                "--python",str(root/"blender/sweep_services.py"),"--",str(args.out)],check=True)
subprocess.run([args.blender,"--background","--factory-startup","--python-exit-code","1",
                "--python",str(root/"blender/sweep_escape.py"),"--",str(args.out)],check=True)
subprocess.run([args.blender,"--background","--factory-startup","--python-exit-code","1",
                "--python",str(root/"blender/sweep_grid.py"),"--",str(args.out)],check=True)
