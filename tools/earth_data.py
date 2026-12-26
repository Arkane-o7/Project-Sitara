"""Fetch and verify two public data layers once. See research/earth.md."""
from pathlib import Path
import hashlib
import subprocess
from storage import check_space

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/"
SOURCES = {
    "bmng/bmng-base/december/world.200412.3x5400x2700.jpg":
        "3d38a8ecaceb1cdb51ced7f831e9ac18d261950049616feff6892efcae0dcc26",
    "imagerecords/144000/144897/BlackMarble_2016_01deg_gray.jpg":
        "4d2158f59123dadf0696a1cf8909c45018a1de8d0daab40da04122a5aa7f27c6",
}


def layers(cache=ROOT/"assets/cache"):
    cache.mkdir(parents=True,exist_ok=True)
    for path,expected in SOURCES.items():
        output = cache/Path(path).name
        target = output if output.is_file() else output.with_suffix(".partial")
        if target != output:
            check_space(target.parent, extra=50_000_000)
            subprocess.run(["curl","-fsSL","--proto","=https","--retry","3",
                            BASE+path,"-o",str(target)],check=True)
        if hashlib.sha256(target.read_bytes()).hexdigest() != expected:
            raise ValueError(f"Unexpected data for {target.name}. Check the source before reusing it.")
        if target != output:
            target.replace(output)
        yield output


if __name__ == "__main__":
    for layer in layers():
        print("Verified",layer.name)
