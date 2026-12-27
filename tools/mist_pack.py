"""Produce identical linear mask channels for Three.js and Unreal."""
from pathlib import Path
import sys
import subprocess


def pack(out, tool="mist", name="T_Mist"):
    native=Path(__file__).resolve().parents[1]/'build/native'
    exe=native/(f'Release/{tool}.exe' if sys.platform=='win32' else tool)
    raw=out/(tool+'.rgb')
    if not raw.exists() or raw.stat().st_mtime<exe.stat().st_mtime or raw.stat().st_size!=512*512*3:
        subprocess.run([exe,raw],check=True)
    if raw.stat().st_size!=512*512*3:
        raise ValueError(f'Missing {tool} channels')
    target=out/(name+'.png')
    subprocess.run(['magick','-size','512x512','-depth','8','rgb:'+str(raw),
                    '-set','colorspace','sRGB','-strip','PNG24:'+str(target)],check=True)
    raw.unlink()
