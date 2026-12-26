"""Print local build prerequisites without installing software or launching editors."""
import os
import platform
import shutil
import subprocess
import sys
from pathlib import Path


def describe(label, candidates, flag="--version"):
    for command in candidates:
        exe = shutil.which(str(command))
        if not exe:
            continue
        try:
            run = subprocess.run([exe, flag], stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                 encoding="utf-8", errors="replace", timeout=15, check=False)
        except (OSError, subprocess.TimeoutExpired) as err:
            print(f"{label:15} {exe} (version probe failed: {err})")
            return
        lines = run.stdout.strip().splitlines()
        version = lines[0] if lines else "(no version printed)"
        status = "" if not run.returncode else f" (exit {run.returncode})"
        print(f"{label:15} {version}{status}  [{exe}]")
        return
    print(f"{label:15} not detected in search paths")


def editor():
    roots = []
    if os.environ.get("UE_ROOT"):
        roots.append(Path(os.environ["UE_ROOT"]).expanduser())
    bases = [Path("/Users/Shared/Epic Games"), Path("/Applications"),
             Path.home() / "Applications", Path.home() / "Epic Games",
             Path(os.environ.get("ProgramFiles", "C:/Program Files")) / "Epic Games"]
    for base in bases:
        if base.is_dir():
            roots.extend(sorted(base.glob("UE_*")))
    found = [Path(x) for x in [shutil.which("UnrealEditor")] if x]
    for root in roots:
        for subpath in ("Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor",
                        "Win64/UnrealEditor.exe", "Linux/UnrealEditor"):
            path = root / "Engine" / "Binaries" / subpath
            if path.is_file():
                found.append(path)
    if not found:
        print("Unreal Editor   not found in PATH, UE_ROOT or common engine folders")
        print("                If installed elsewhere, set UE_ROOT to the folder containing Engine.")
    for path in dict.fromkeys(found):
        print(f"Unreal Editor   {path} (presence only, build not tested)")


def main():
    print("SITARA | Local tool inventory. Discovery is advisory, not a build test.")
    print(f"Host            {platform.system()} {platform.mac_ver()[0] or platform.release()} {platform.machine()}")
    print(f"Python          {platform.python_version()}  [{sys.executable}]")
    describe("Git", ["git"])
    describe("CMake", ["cmake"])
    describe("Ninja", ["ninja"])
    describe("C++", ["clang++", "g++", "c++"])
    if sys.platform == "win32":
        print(f"MSVC in shell   {shutil.which('cl') or 'not detected in this shell'}")
    if sys.platform == "darwin":
        describe("Xcode", ["xcodebuild"], "-version")
    blender = ["blender", "/Applications/Blender.app/Contents/MacOS/Blender"]
    base = Path(os.environ.get("ProgramFiles", "C:/Program Files")) / "Blender Foundation"
    if base.is_dir():
        blender.extend(sorted(base.glob("Blender */blender.exe"), reverse=True))
    describe("Blender", blender)
    describe("Node", ["node"])
    describe("npm", ["npm"])
    describe("Emscripten", ["emcc"])
    editor()


if __name__ == "__main__":
    main()
