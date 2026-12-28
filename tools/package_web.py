"""Make an offline browser rehearsal from prepared web data. Keep earlier builds intact."""
import argparse
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED

from package_game import engine_root
from quiet import defer_heavy_job
from storage import ROOT, GB, TARGET, check_space, footprint

OUTPUT = ROOT / "artifacts/package"
DATA = ROOT / "build/web-data"
FILES = set("""
T_Mist.png T_Ripples.png T_Weather.png assembly.json credits.csv effects.mjs effects.wasm
fixture.json mixer.wasm orbit.csv pad-low.glb pad.glb pilot.mjs pilot.wasm recovery-low.glb
recovery.glb reference.json region.jpg rig.glb section.mjs section.wasm shar-low.bin shar.bin
shar.jpg site.json sources.json sriharikota.jpg three-LICENSE.txt vehicle-low.glb vehicle.glb
wasm-notices.txt world.200412.3x5400x2700.jpg
""".split())
# The pad update adds both levels of the stand buffer and its texture together.
if (ROOT / "web/src/grove.ts").is_file():
    FILES.update({"T_Grove.png", "stands.bin", "stands-low.bin"})

MAC = """#!/bin/sh
set -eu
cd "$(dirname "$0")"
exec python3 serve_web.py "$@"
"""
WINDOWS = """@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
    python serve_web.py %*
) else (
    py -3 serve_web.py %*
)
if errorlevel 1 pause
"""
GUIDE = """SITARA  /  Gaganyaan crewed rehearsal

Extract this entire folder. Keep the site folder beside the launcher.
Use Python 3.9 or newer and a browser with WebGL 2. Chrome is the tested browser.
No internet connection, Unreal installation or Node.js is needed to play.

Mac       Double-click Start Sitara.command
Windows   Run Start Sitara.cmd
Linux     Run python3 serve_web.py in this folder

Keep the terminal open while playing. Press Ctrl+C there when finished.
If the browser does not open, visit http://127.0.0.1:4179/flight.html
For slower computers choose Start Sitara Low or open
http://127.0.0.1:4179/flight.html?quality=low&backend=gl
Opening an HTML file directly will prevent the simulator from loading.

Choose Begin mission and follow the on-screen instructions. Explore vehicle
opens the engineering lab. Return with the browser's Back button.

For the assembly hall, choose Prepare launch. Check a load, then start
the lift. C changes the view, H holds or resumes and D delegates the work.
Choose the rollout or loading entry to start later in the rehearsal.

For a shorter flight, use Choose phase on the opening screen. Try descent
to see the parachutes or the pad exercise to rehearse an escape.
During flight, Space pauses the clock. N opens the return or recovery
controls when available. Use F8 for replay and F6 for the flight log.

Use the same browser profile and address to keep local checkpoints. Clearing
site data deletes them. Saves from the development preview use a different port.
To keep a copy, press Escape and choose Flight files, then Download current
flight. Open Recordings on Earth to choose a .sitara file. Use the same model
version to resume a flight. Other versions stay available for download.

This rehearsal includes approximations and unfinished features. See the
credits, sources and license notices in site. Keep this build local.
"""


def check_data():
    entries = list(DATA.iterdir())
    unexpected = {p.name for p in entries if p.is_symlink() or not p.is_file() or not p.stat().st_size}
    unexpected |= {p.name for p in entries} ^ FILES
    if unexpected:
        raise SystemExit("Check missing, empty or unexpected web data files before packaging: "
                         + ", ".join(sorted(unexpected)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("name", help="new folder name under artifacts/package")
    name = parser.parse_args().name
    if not name or Path(name).name != name or name.startswith(".") or name.endswith(".zip"):
        parser.error("Choose a simple folder name.")
    output = OUTPUT / name
    archive = OUTPUT / (name + ".zip")
    if output.exists() or archive.exists():
        parser.error("Choose a fresh build name to preserve previous packages.")
    defer_heavy_job()
    check_data()
    allowance = max(500_000_000, 3 * sum(p.stat().st_size for p in DATA.iterdir()))
    check_space(OUTPUT, extra=allowance, report=True)
    engine = engine_root()
    if footprint([ROOT] + ([engine] if engine.is_dir() else [])) + allowance > TARGET:
        parser.error(f"Packaging would exceed {TARGET // GB} GB. See STORAGE.md.")
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=OUTPUT) as temp:
        bundle = Path(temp) / name
        site = bundle / "site"
        npm = "npm.cmd" if sys.platform == "win32" else "npm"
        subprocess.run([npm, "run", "build", "--", "--outDir", site], cwd=ROOT / "web", check=True)
        if {p.name for p in site.iterdir()} != FILES | {"index.html", "flight.html", "assets"}:
            parser.error("Unexpected site contents. Review prepared web data and bundler output.")
        shutil.copyfile(ROOT / "tools/serve_web.py", bundle / "serve_web.py")
        for label, flag in [("Start Sitara", ""), ("Start Sitara Low", " --low")]:
            script = bundle / (label + ".command")
            script.write_bytes(MAC.replace("serve_web.py", "serve_web.py" + flag).encode())
            script.chmod(0o755)
            windows = WINDOWS.replace("serve_web.py", "serve_web.py" + flag)
            (bundle / (label + ".cmd")).write_bytes(windows.replace("\n", "\r\n").encode())
        (bundle / "Start here.txt").write_text(GUIDE, encoding="utf8")
        packed = Path(temp) / archive.name
        with ZipFile(packed, "x", ZIP_DEFLATED) as z:
            for path in sorted(bundle.rglob("*")):
                if path.is_file():
                    z.write(path, path.relative_to(temp))
        with ZipFile(packed) as z:
            bad = z.testzip()
            if bad:
                parser.error(f"Archive verification failed for {bad}")
        bundle.rename(output)
        packed.rename(archive)
    print("Browser folder", output)
    print("ZIP", archive, archive.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
