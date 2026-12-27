"""Build and cook the project's local Unreal Development game. No distribution or publishing."""
from pathlib import Path
import argparse
import os
import subprocess
import sys
import tempfile

from quiet import defer_heavy_job
from storage import ROOT,GB,TARGET,check_space,footprint

PROJECT=ROOT/"desktop/Sitara.uproject"
ARCHIVE=ROOT/"artifacts/package/local"


def engine_root():
    base=Path("/Users/Shared") if sys.platform=="darwin" else Path(os.environ.get("ProgramFiles","C:/Program Files"))
    return Path(os.environ.get("UE_ROOT",base/"Epic Games/UE_5.9")).expanduser()


def game(archive=ARCHIVE):
    if sys.platform=="darwin":
        return archive/"Mac/Sitara.app/Contents/MacOS/Sitara"
    return archive/"Windows/Sitara/Binaries/Win64/Sitara.exe"


def verify(archive):
    exe=game(archive)
    if not exe.is_file() or not os.access(exe,os.X_OK):
        raise FileNotFoundError(f"Missing game executable {exe}")
    if sys.platform=="darwin":
        app=exe.parents[2]
        project=app/"Contents/UE/Sitara"
        # The UE 5.9 archive step can succeed with just the uncooked shell.
        # Check the actual payload before trusting a successful exit code.
        required=[project/"Binaries/Mac/libtbb.12.dylib",app/"Contents/Info.plist"]
        platform="Mac"
    else:
        project=archive/"Windows/Sitara"
        required=[]
        platform="Windows"
    paks=project/"Content/Paks"
    required.extend(paks/f"Sitara-{platform}.{ext}" for ext in ("pak","ucas","utoc"))
    missing=[str(file.relative_to(archive)) for file in required if not file.is_file() or not file.stat().st_size]
    if missing:
        raise FileNotFoundError("Incomplete Unreal package. Missing "+", ".join(missing))
    if sys.platform=="darwin":
        subprocess.run(["codesign","--verify","--deep","--strict",app],check=True)
    return exe


def mac_launcher(folder):
    # Keep the memory tracker alive throughout Development runs. Startup
    # otherwise sometimes crashes inside Unreal while clearing its tags.
    launcher=folder/"Mac/Launch SITARA.command"
    with launcher.open("x") as out:
        out.write("""#!/bin/sh
set -eu
cd "$(dirname "$0")"
exec ./Sitara.app/Contents/MacOS/Sitara -game -LLM -windowed -ResX=1280 -ResY=720 -NoScreenMessages -nosplash "$@"
""")
    launcher.chmod(0o755)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",default=ARCHIVE,type=Path,help="local archive folder below artifacts/package")
    parser.add_argument("--verify-only",action="store_true",help="check the local package without building")
    args=parser.parse_args()
    output=args.output.resolve()
    if not output.is_relative_to(ARCHIVE.parent) or output==ARCHIVE.parent:
        parser.error("Select an archive folder under artifacts/package.")
    if sys.platform not in ("darwin","win32"):
        parser.error("Build on macOS or Windows.")
    if args.verify_only:
        print("Verified",verify(output))
        return
    defer_heavy_job()
    if output.exists():
        parser.error("Archive already exists. Choose a fresh --output under artifacts/package to keep the previous game.")
    root=engine_root()
    batch=root/"Engine/Build/BatchFiles"
    mac=sys.platform=="darwin"
    tool=batch/("RunUAT.sh" if mac else "RunUAT.bat")
    if not tool.is_file():
        parser.error("Install Unreal Engine 5.9 or set UE_ROOT.")
    inputs=PROJECT.parent/"Content"
    if not (inputs/"FlightData/rig.strm").is_file() or not (inputs/"SitaraGenerated").is_dir():
        parser.error("Prepare the assets and Unreal materials before cooking.")
    check_space(output,extra=12*GB,report=True)
    if footprint([ROOT,root])+12*GB>TARGET:
        parser.error("A 12 GB build allowance would exceed the footprint target. Review STORAGE.md.")
    config="Mac" if mac else "Win64"
    arch="-architecture=arm64 " if mac else ""
    cmd=(["bash",tool] if mac else [tool])+[
        "-nocompileuat","BuildCookRun","-nocompileeditor","-nop4",f"-project={PROJECT}",
        "-target=Sitara",f"-platform={config}","-clientconfig=Development","-build","-cook",
        "-map=/Engine/Maps/Entry","-stage","-pak","-iostore",
        "-nodebuginfo","-unattended","-noanalytics",f"-ubtargs={arch}-MaxParallelActions=6 -NoUBA"]
    output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="SitaraBuild-",dir=output.parent) as folder:
        staged=Path(folder)/"archive"
        if not mac:
            cmd.extend(["-archive",f"-archivedirectory={staged}"])
        subprocess.run(cmd,check=True,cwd=ROOT)
        if mac:
            # Copy the self-contained game produced by Stage, preserving
            # its code signature, symlinks and sandbox entitlements.
            product=PROJECT.parent/"Saved/StagedBuilds"
            verify(product)
            (staged/"Mac").mkdir(parents=True)
            subprocess.run(["ditto",product/"Mac/Sitara.app",staged/"Mac/Sitara.app"],check=True)
            mac_launcher(staged)
        verify(staged)
        if output.exists():
            raise FileExistsError(output)
        staged.rename(output)
    footprint([output])
    print("Packaged executable",game(output))


if __name__=='__main__':main()
