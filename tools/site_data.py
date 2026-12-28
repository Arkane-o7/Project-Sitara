"""Fetch only the selected pinned Sentinel-2 blocks used by the local site recipe."""
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path
import argparse
import hashlib
import subprocess
from storage import check_space

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/44/P/"
SCENES = {
    "20260519": ("MA/2026/5/S2B_44PMA_20260519_0_L2A", [
        ("region", 537891, 2254755, "ad7757eba67bfefc4d6d051951a1ee3a87ed2f90ee2b85c3b2152224d00ff3ed"),
        (77, 232964006, 2231998, "b8cb448621511ff3f4cae036240e6f801c7802cc8e7750df0b45389ba83ae67e"),
        (88, 256160842, 2044222, "6721c107c96b09143bb58b76be8cf5a3d13bd49e63db5fd9d0ea607170aaba46"),
        (78, 235196004, 2264539, "31a2c32a6268d0d79ba263da399e4f43835f875bfe59add022f20c4f32d2e0bf"),
        (79, 237460543, 1938340, "ad44ee68c1f13e5ca06fc26d292a836757959fac9b7262678aacad493f3d38ea"),
        (89, 258205064, 2263235, "5baf3c5fa0bdd1a2e5d3404546bd1182b607fdf89b0aec3fe6a0e08c3360871e"),
        (90, 260468299, 1948918, "8c0f62539bb1430bf9cae18731d6b334283958607935fe47c4d4a74de2e54cd7"),
    ]),
    "44PLA": ("LA/2026/5/S2B_44PLA_20260519_0_L2A", [
        ("region",722797,2772917,"0a5d92f151fd944120ed11c7fb0c1f80ff59426c1e1241e396ae33f5442a7224"),
    ]),
    "44PLV": ("LV/2026/5/S2B_44PLV_20260519_0_L2A", [
        ("region",936309,3716768,"28e97ce7d039a9c07c10125a5dceb22999d6711e167a6024a2069f2f1f2ab7af"),
    ]),
    "44PMV": ("MV/2026/5/S2B_44PMV_20260519_0_L2A", [
        ("region",637711,2543952,"0a0a62ffdd348929b396e689202592bcd50127e9d54b1b5b32e13b711d6d6f75"),
    ]),
    "20251215": ("MA/2025/12/S2C_44PMA_20251215_0_L2A", [
        (78, 140787826, 2069255, "3b1f4ee600dc732bd35cc1408b1faac3aa4351d388e7bf31f278d1b7f00d71ce"),
        (79, 142857081, 1783934, "779524a5ac38febf63773c1358dd9904bc1308177e316958043bb352b48d49c4"),
        (89, 157966525, 1961946, "39c54dbafb06cbd4209d618d75aa76fcfc1865479cacf287ff17af35ccfbfff0"),
        (90, 159928471, 1767153, "e13652c4616251af562ecbecd407638febfdd47b069cffe98b1a4c81df23e7dd"),
    ]),
}


def fetch_block(request, *, cache, scenes=SCENES):
    date, (number, start, length, expected) = request
    output = cache / f"{date}-{number}.raw"
    target = output if output.is_file() else output.with_suffix(".partial")
    if target != output:
        url = BASE + scenes[date][0] + "/TCI.tif"
        subprocess.run(["curl", "-fsSL", "--proto", "=https", "--max-time", "800",
                        "--retry", "2", "--max-filesize", str(length), "--range",
                        f"{start}-{start+length-1}", url, "-o", str(target)], check=True)
    if target.stat().st_size != length or hashlib.sha256(target.read_bytes()).hexdigest() != expected:
        raise ValueError(f"Unexpected {target.name}. Review the scene before using it.")
    if target != output:
        target.replace(output)


def prepare(folder, compare=False, cache=ROOT/"research/local/site"):
    check_space(folder, extra=50_000_000)
    check_space(cache, extra=40_000_000)
    folder.mkdir(exist_ok=True, parents=True)
    cache.mkdir(exist_ok=True, parents=True)

    jobs = [(date, block) for date, (_, blocks) in SCENES.items()
            if date != "20251215" or compare for block in blocks]
    with ThreadPoolExecutor(max_workers=3) as workers:
        list(workers.map(partial(fetch_block,cache=cache), jobs))
    subprocess.run(["node", ROOT/"tools/site_raster.mjs", cache, folder,
                    "compare" if compare else "prepare"], check=True)
    from terrain import generate
    generate(folder)
    from first_cut import build as cut_trench
    cut_trench(folder)
    from stands import build
    from grove_atlas import bake
    build(folder,compare)
    bake(folder)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compare", action="store_true", help="also check December 2025")
    parser.add_argument("--output", type=Path, default=ROOT/"build/web-data")
    args = parser.parse_args()
    from quiet import defer_heavy_job
    defer_heavy_job()
    prepare(args.output, args.compare)
