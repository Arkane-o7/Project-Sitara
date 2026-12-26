"""Rebuild and independently verify original glTF packs. Optionally render review plates."""
import argparse
from pathlib import Path
import shutil
import subprocess
import sys

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("--blender",default=shutil.which("blender") or "/Applications/Blender.app/Contents/MacOS/Blender")
parser.add_argument("--out",type=Path,default=Path("build/assets"))
parser.add_argument("--review",type=Path)
args=parser.parse_args()
subprocess.run([args.blender,"--background","--factory-startup","--python-exit-code","1",
                "--python",str(root/"blender/assembly.py"),"--",str(args.out),
                *([str(args.review)] if args.review else [])],check=True)
subprocess.run([sys.executable,str(root/"tests/asset.py"),str(args.out)],check=True)
