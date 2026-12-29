"""Build or run a local Unreal development client. UE_ROOT is the parent of Engine."""
from pathlib import Path
import argparse
import hashlib
import os
import platform
import re
import plistlib
import tempfile
import shutil
import subprocess
import sys
import time
import uuid
from quiet import defer_heavy_job
from storage import ROOT,check_space
from package_game import ARCHIVE,engine_root,game

PROJECT=ROOT/"desktop/Sitara.uproject"
OUT=ROOT/"artifacts/ue"


def run(*args, **kwargs):
    subprocess.run(args, cwd=ROOT, check=True, **kwargs)


def recording_suite(args):
    # Use one selection to name the UE flag, fresh snapshots and verifier.
    counts={"room":202,"preparation":0,"ground":0,"inland":22,"escape":44,"rescue":45,"reentry":8,"descent":23,
            "title":91,"files":48,"replay":50}
    enabled=[name for name in counts if getattr(args,name+"_test",False)]
    if len(enabled)>1:
        raise ValueError("Select one capture sequence at a time.")
    if not enabled:return "",0
    name=enabled[0]
    if name in ("ground","preparation"):
        script=ROOT/f"desktop/Source/Sitara/Private/{name.capitalize()}Steps.inl"
        counts[name]=sum(line.lstrip().startswith('{TEXT(') for line in script.read_text().splitlines())
        if not counts[name]:raise ValueError(f"{name.capitalize()} test contains no observations")
    return name,counts[name]


def capture_bytes(width, height, count, warm):
    """Bound the finite screenshot set separately from engine startup.

    Two sets (render and review), five bytes per pixel for a full RGBA
    frame including encoder overhead, plus 0.5 MB for each JSON report.
    Previous 720p runs wrote about 100 MB per set. Keep 3 GB for logs,
    save copies and cache growth after a successful same-size run.
    """
    if not count:
        return 8_000_000_000
    frames = 2 * count * (width * height * 5 + 500_000)
    return max(0 if warm else 8_000_000_000, 3_000_000_000 + frames)


def room_cache_ready(out,width,height,low):
    """Prior complete room run under the same editor, resolution and quality."""
    try:
        marker=b'SITARA room complete'
        game=(out/'game.log').read_bytes()
        if marker not in game or b'LogInit: Engine Version: 5.9.' not in game:return False
        command=next(s for s in game.splitlines() if s.startswith(b'LogInit: Command Line:')).split()
        if (b'-SitaraLow' in command)!=low:return False
        if not all(k in command for k in (b'-SitaraRoomTest',b'-RenderOffScreen',
                   f'-ResX={width}'.encode(),f'-ResY={height}'.encode())):return False
        probe=(out/'probe.log').read_bytes()
        if marker not in probe or b': Error:' in probe:return False
        count=len(list(out.glob("room-*.json")))
        if count<58:return False
        header=bytes.fromhex("89504e470d0a1a0a0000000d49484452")+width.to_bytes(4,'big')+height.to_bytes(4,'big')
        for i in range(count):
            if not (out/f"room-{i:02}.json").stat().st_size:return False
            with (out/f"room-{i:02}.png").open("rb") as f:
                if f.read(24)!=header:return False
        return True
    except (OSError,StopIteration):
        return False


def preparation_cache_ready(out,width,height,low,count,archive):
    """Repeat an already completed, bounded preparation tour at the same quality.

    No launch, material cook or repair is inferred from the directory name.
    Require an offscreen game exit, matching pilot and a full set of pairs.
    """
    if count<45 or not out.is_dir() or not archive.is_file():
        return False
    digest=b'SITARA archive='+hashlib.sha256(archive.read_bytes()).hexdigest().encode()
    required=(b'-SitaraPreparationTest',b'-RenderOffScreen',b'-NoSound',b'-SitaraMute',
              f'-ResX={width}'.encode(),f'-ResY={height}'.encode())
    magic=bytes.fromhex('89504e470d0a1a0a0000000d49484452')+width.to_bytes(4,'big')+height.to_bytes(4,'big')
    for folder in [out,*sorted(p for p in out.iterdir() if p.is_dir() and not p.is_symlink())]:
        try:
            game=(folder/'game.log').read_bytes()
            if b'LogInit: Engine Version: 5.9.' not in game or b'LogExit: Exiting.' not in game:continue
            command=next(s for s in game.splitlines() if s.startswith(b'LogInit: Command Line:')).split()
            if (b'-SitaraLow' in command)!=low or not all(k in command for k in required):continue
            if any(b'SITARA preparation complete' not in log or digest not in log or b': Error:' in log or
                   log.count(b'SITARA preparation=')!=count for log in (game,(folder/'probe.log').read_bytes())):continue
            for i in range(count):
                frame=folder/f'preparation-{i:02}'
                if not frame.with_suffix('.json').stat().st_size:break
                with frame.with_suffix('.png').open('rb') as image:
                    if image.read(24)!=magic:break
            else:return True
        except (OSError,StopIteration):
            continue
    return False


def proof_path(out,label):
    if not re.fullmatch('[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}',label):
        raise ValueError('Choose a short alphanumeric proof label, with optional underscores or hyphens.')
    return out/label


def copy_proof(source, destination):
    """Replace a single capture, even if an earlier run shares its inode."""
    # Write on the same volume first. A missing source or interrupted copy
    # must not truncate an existing proof, including any historical aliases.
    with tempfile.TemporaryDirectory(dir=destination.parent, prefix='.capture-') as staging:
        item=Path(staging)/destination.name
        shutil.copyfile(source,item)
        item.replace(destination)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--packaged",action="store_true",help="run the archived development game without the editor")
    parser.add_argument("--archive",type=Path,default=ARCHIVE,help="package root for --packaged")
    parser.add_argument("--proof-label",help="store a fresh offscreen suite in a separate subfolder")
    parser.add_argument("--build",action="store_true",help="build SitaraEditor and exit")
    parser.add_argument("--materials",action="store_true",help="create or update local Unreal assets from source")
    parser.add_argument("--probe",action="store_true",help="capture actual game frames and compare the solver")
    parser.add_argument("--mute",action="store_true",help="start the game muted, retaining captions")
    parser.add_argument("--sound",action="store_true",help="exercise the Unreal audio callback without speaker output")
    parser.add_argument("--control",action="store_true",help="exercise the SHAR poll, hold and launch desks")
    parser.add_argument("--pad",action="store_true",help="skip the opening and start at the launch exterior")
    parser.add_argument("--steady",action="store_true",help="disable automatic motion on the title")
    parser.add_argument("--size",default="1280x720",help="window size, e.g. 1920x1080")
    parser.add_argument("--camera-test",action="store_true",help="measure tracking on both sides of every release")
    parser.add_argument("--directed",action="store_true",help="use the optional camera director")
    parser.add_argument("--offscreen",action="store_true",help="render unattended tests without a desktop window or display present")
    parser.add_argument("--demo",choices=("visit","manual","hold","arc","watch","systems","radio","attitude","return"),help="run a controller demonstration in isolation")
    parser.add_argument("--cadence",type=int,choices=(30,60,144),help="fixed input clock in Hz, independent of measured frame time")
    parser.add_argument("--measure",type=int,choices=(1,2,3),help="time a demonstration without requesting screenshots")
    parser.add_argument("--inland-test",action="store_true",help="escape inland, retry at hold and open the saved impact")
    parser.add_argument("--preparation-test",action="store_true",help="test suit-up, pressure loss, transfer and deck handover")
    parser.add_argument("--room-test",action="store_true",help="check the physical launch room and SHAR receiver")
    parser.add_argument("--ground-test",action="store_true",help="exercise assembly, rollout, refilling, replay and boarding")
    parser.add_argument("--escape-test",action="store_true",help="exercise a held pad escape and all three recoveries")
    parser.add_argument("--rescue-test",action="store_true",help="exercise the live boat, tow and well handoff")
    parser.add_argument("--reentry-test",action="store_true",help="trace shield heating and cooling on the third night")
    parser.add_argument("--descent-test",action="store_true",help="check fabric geometry on a live daylight return")
    parser.add_argument("--title-test",action="store_true",help="exercise title navigation, inspecting and resuming")
    parser.add_argument("--replay-test",action="store_true",help="review the ascent, inspect at separation and fly a different outcome")
    parser.add_argument("--files-test",action="store_true",help="check recording, restart and restore in an isolated test library")
    parser.add_argument("--map-test",action="store_true",help="check the orbit map, a complete coast, restore and high cutoff")
    parser.add_argument("--track",action="store_true",help="exercise stage-mounted flight views and target loss")
    parser.add_argument("--launch",action="store_true",help="capture the live pad, exhaust and ascent sequence")
    parser.add_argument("--survey",action="store_true",help="capture site and orbital lighting comparisons")
    parser.add_argument("--keys",action="store_true",help="exercise the Unreal player controller")
    parser.add_argument("--low",action="store_true",help="use the lower detail exports")
    parser.add_argument("--rig",action="store_true",help="show the scale rig at startup")
    parser.add_argument("--walk",action="store_true",help="start on the launch deck")
    parser.add_argument("--route",action="store_true",help="exercise the walk and ride with controller events")
    parser.add_argument("--cabin",action="store_true",help="exercise manual entry, seat and window views")
    parser.add_argument("--study",action="store_true",help="open at the live vehicle inspector")
    parser.add_argument("--inspect",action="store_true",help="exercise inspection, undo, release and restoration")
    args=parser.parse_args()
    try:
        suite,count=recording_suite(args)
    except ValueError as exc:
        parser.error(str(exc))
    defer_heavy_job()
    try:
        width,height=map(int,args.size.lower().split('x'))
    except ValueError:
        parser.error("Use a size like 1280x720.")
    if width<640 or height<360 or width>7680 or height>4320:
        parser.error("Choose a window within 640x360 to 7680x4320.")
    mac=sys.platform=="darwin"
    if not mac and sys.platform!="win32":
        parser.error("Use a Mac or Windows Unreal installation.")
    engine=engine_root()/"Engine"
    batch=engine/"Build/BatchFiles"
    name="Mac" if mac else "Win64"
    editor=engine/"Binaries"/name/("UnrealEditor.app/Contents/MacOS/UnrealEditor" if mac else "UnrealEditor.exe")
    out=OUT/(("route-low" if args.low else "route") if args.route else "keys" if args.keys else "low" if args.low else "high")
    if args.cabin:
        out=OUT/("cabin-low" if args.low else "cabin")
    if args.survey:
        out=OUT/("survey-low" if args.low else "survey")
    if args.inspect:
        out=OUT/("inspect-low" if args.low else "inspect")
    if args.control:
        out=OUT/("control-low" if args.low else "control")
    if args.camera_test:
        plan="directed" if args.directed else "manual"
        out=OUT/(plan+("-low" if args.low else ""))
    if suite:
        custom=args.size!="1280x720" and suite not in ("files","replay")
        out=OUT/(suite+("-low" if args.low else "")+("-"+args.size if custom else ""))
    if args.map_test:
        out=OUT/("orbit-low" if args.low else "orbit")
    if args.track:
        out=OUT/("track-low" if args.low else "track")
    if args.launch:
        out=OUT/("launch-low" if args.low else "launch")
    if args.sound:
        out=OUT/("sound-low" if args.low else "sound")
    if (args.measure or args.cadence) and not args.demo:
        parser.error("Select a --demo for cadence or measurement.")
    sequences=(args.probe,args.camera_test,bool(suite),
               args.sound,args.launch,args.track,args.route,args.cabin,args.survey,
               args.keys,args.control,args.inspect,args.map_test)
    if sum(map(bool,sequences))>1:
        parser.error("Select one capture sequence. --probe is the flight test and runs separately.")
    if args.offscreen and not (args.demo or any(sequences)):
        parser.error("Select --demo or a capture sequence such as --probe, --route, --cabin or --escape-test.")
    if args.demo:
        if any((args.pad,args.walk,args.rig,args.study,args.directed,args.camera_test,args.probe,args.keys,
                suite,args.inspect,args.route,args.cabin,args.control,args.track,
                args.map_test,args.sound,args.survey,args.launch,args.build,args.materials)):
            parser.error("Run each demonstration separately from other tests.")
        cadence=args.cadence or (60 if args.demo in ('manual','hold','watch') else 30)
        mode_name="run"+str(args.measure) if args.measure else "proof"
        out=OUT/f"{args.demo}-{cadence}-{'low' if args.low else 'high'}-{args.size}-{mode_name}"
    if args.packaged:
        if args.build or args.materials:parser.error("Build and prepare assets before choosing --packaged.")
        archive=args.archive.resolve()
        executable=game(archive)
        if not executable.is_file():parser.error("First run python3 tools/package_game.py")
        command=[executable]
        out=ROOT/"artifacts/package/checks"/archive.name/out.name
    else:
        command=[editor,PROJECT]
    if args.offscreen:
        out=out.parent/"offscreen"/out.name
    previous=out
    if args.proof_label is not None:
        if not suite or not args.offscreen or args.materials or args.build:
            parser.error("--proof-label requires an offscreen recording suite.")
        try:out=proof_path(previous,args.proof_label)
        except ValueError as exc:parser.error(str(exc))
        if out.exists():parser.error("Choose a fresh proof label. Existing captures are preserved.")
    if not args.packaged and not editor.is_file():
        parser.error("Install UE 5.9 or set UE_ROOT to the directory containing Engine.")
    if args.build:
        check_space(PROJECT.parent,extra=4_000_000_000)
        if mac:
            script=("bash",batch/"Mac/Build.sh")
            arch=["-architecture="+("arm64" if platform.machine()=="arm64" else "x86_64")]
        else:
            script=(batch/"Build.bat",)
            arch=[]
        run(*script,"SitaraEditor",name,"Development","-Project="+str(PROJECT),
            "-NoHotReload","-NoEngineChanges",*arch,"-MaxParallelActions=6","-NoUBA")
        return
    if not args.packaged and not os.access(editor,os.X_OK):
        parser.error("UnrealEditor is present but not executable. Wait for the installation to finish.")
    if not args.packaged and not (PROJECT.parent/"Content/FlightData/rig.strm").is_file():
        parser.error("Prepare the game assets with python3 tools/desktop_data.py first.")
    warm=False
    if args.offscreen and not args.materials and not args.build and not args.packaged:
        if suite=='ground' and (previous/'game.log').is_file():
            warm=b'SITARA ground complete' in (previous/'game.log').read_bytes()
        if suite=='room':
            warm=room_cache_ready(previous,width,height,args.low)
        if suite=='preparation' and args.mute:
            archive=ROOT/'build/native'/('libsitara.a' if mac else 'Release/sitara.lib')
            warm=preparation_cache_ready(previous,width,height,args.low,count,archive)
    check_space(out,extra=capture_bytes(width,height,count,warm))
    out.mkdir(exist_ok=args.proof_label is None,parents=True)
    if args.materials:
        recipe=ROOT/"tools/ue_materials.py"
        if not (ROOT/"build/ue-maps/T_Day.png").is_file():
            parser.error("Run python3 tools/desktop_data.py before building materials.")
        run(editor,PROJECT,"-run=pythonscript","-script="+str(recipe),"-unattended","-NoSound",
            "-nop4","-AllowCommandletRendering","-NoLiveCoding","-stdout","-FullStdOutLogOutput",
            *(["-RenderOffScreen","-MetalOffscreenOnly"] if mac else []),
            "-abslog="+str(OUT/"materials.log"))
        return
    flags=["-game","-windowed",f"-ResX={width}",f"-ResY={height}","-NoLiveCoding","-NoScreenMessages","-nosplash"]
    if args.demo:
        # Request the actual reference grid. UE may otherwise resize windows
        # to the desktop work area and scale the primary to a pixel budget.
        # The view callback checks both resolutions regardless of request.
        flags.extend(["-ForceRes","-ini:Engine:[SystemSettings]:r.ScreenPercentage=100,"
                      "[SystemSettings]:r.SecondaryScreenPercentage.GameViewport=100"])
        if mac:
            flags[-1]+=",[/Script/Engine.UserInterfaceSettings]:bAllowHighDPIInGameMode=True"
    if args.offscreen:
        flags.append("-RenderOffScreen")
        if mac:flags.append("-MetalOffscreenOnly")
    if mac and args.packaged:
        # On 5.9 Development the launch thread can tear down tracking tags
        # while macOS is allocating. Leave the tracker alive and include
        # its overhead when reporting performance from this launcher.
        flags.append("-LLM")
    if args.low:
        flags.append("-SitaraLow")
    if args.pad:
        flags.append("-SitaraPad")
    if args.directed and not args.camera_test:
        flags.append("-SitaraDirected")
    if args.steady:
        flags.append("-SitaraSteady")
    if args.rig:
        flags.append("-SitaraRig")
    if args.walk:
        flags.append("-SitaraWalk")
    if args.study:
        flags.append("-SitaraStudy")
    if (args.mute or args.demo) and not args.sound:
        flags.append("-SitaraMute")
    if not args.demo and not any(sequences):
        run(*command,*flags)
        return
    if args.packaged:
        # Proofs use isolated settings and recordings. The normal game uses
        # its platform directory, even when run directly from the app bundle.
        base=out
        if mac:
            # The signed app runs under Apple's application sandbox. A command
            # line path outside its own container cannot receive captures.
            with (executable.parents[1]/"Info.plist").open("rb") as handle:
                identifier=plistlib.load(handle)["CFBundleIdentifier"]
            if not identifier or "/" in identifier or identifier in (".",".."):
                raise ValueError("Invalid packaged application identifier")
            base=Path.home()/"Library/Containers"/identifier/"Data/Library/Caches"
            base.mkdir(exist_ok=True,parents=True)
        proof=tempfile.TemporaryDirectory(prefix="SitaraProof-",dir=base)
        sandbox=Path(proof.name)
        flags.append("-UserDir="+str(sandbox))
        captures=sandbox/"Saved/Screenshots"
    else:
        captures=PROJECT.parent/"Saved/Screenshots"
    captures.mkdir(exist_ok=True,parents=True)
    logfile=out/"probe.log"
    start=time.time()-1
    with logfile.open("w") as f:
        mode="-SitaraCabinTest" if args.cabin else "-SitaraSurvey" if args.survey else "-SitaraWalkTest" if args.route else "-SitaraKeys" if args.keys else "-SitaraProbe"
        if args.demo:
            identity=uuid.uuid4().hex
            recordings=captures/identity
            run(sys.executable,"tests/demonstration.py","prepare",recordings,args.demo)
            mode="-SitaraFilesTest="+identity
            flags.append("-SitaraDemo="+str(cadence))
            if args.measure:
                flags.append("-SitaraMeasure")
        if args.camera_test:
            script=captures/"camera-plan.txt"
            run(sys.executable,"tests/director.py","prepare",script,plan)
            shots=sum(line.endswith(' 1') for line in script.read_text().splitlines())
            mode="-SitaraCameraTest"
        if suite and suite!="files":
            identity=uuid.uuid4().hex
            recordings=captures/identity
            recordings.mkdir(parents=True)
            mode="-SitaraFilesTest="+identity
            flags.append("-Sitara"+suite.capitalize()+"Test")
        if args.files_test:
            identity=uuid.uuid4().hex
            recordings=captures/identity
            run(sys.executable,"tests/desktop_files.py","prepare",recordings)
            mode="-SitaraFilesTest="+identity
        if args.map_test:
            mode="-SitaraMapTest"
        if args.track:
            mode="-SitaraTrackTest"
        if args.control:
            mode="-SitaraControlTest"
        if args.launch:
            mode="-SitaraLaunchTest"
        if args.inspect:
            mode="-SitaraInspectTest"
        if args.sound:
            mode="-SitaraSoundTest"
        run(*command,*flags,"-unattended","-AudioMixer" if args.sound or args.demo else "-NoSound",mode,"-stdout","-FullStdOutLogOutput",
            "-abslog="+str((sandbox if args.packaged else out)/"game.log"),stdout=f,stderr=subprocess.STDOUT)
    if args.packaged and (sandbox/"game.log").is_file():
        copy_proof(sandbox/"game.log",out/"game.log")
    native=ROOT/"build/native"/("libsitara.a" if mac else "Release/sitara.lib")
    fingerprint=hashlib.sha256(native.read_bytes()).hexdigest()
    if 'SITARA archive='+fingerprint not in logfile.read_text(errors="replace"):
        raise ValueError("Game failed to report the current native library. Check "+str(logfile))
    if args.demo:
        # Check the freshly created capture set. A previous proof in the
        # destination must never satisfy a missing screenshot or recording.
        copy_proof(logfile,recordings/"probe.log")
        try:
            run(sys.executable,"tests/demonstration.py","check",recordings,args.demo,str(cadence),
                args.size,"measure" if args.measure else "proof")
        finally:
            for file in recordings.iterdir():
                if file.is_file() and file.name!="probe.log":
                    copy_proof(file,out/file.name)
        print("Inspect the controller flight in",out)
        return
    if args.sound:
        raw=captures/"listener.f32"
        if raw.stat().st_mtime<start:
            raise ValueError("Missing audio recording")
        copy_proof(raw,out/raw.name)
        run(sys.executable,"tests/desktop_audio.py",logfile)
    elif args.camera_test:
        run(sys.executable,"tests/director.py","check",out,plan)
    elif suite:
        for i in range(count):
            raw=captures/f"{suite}-{i:02}.json"
            if raw.stat().st_mtime<start:
                raise ValueError("Stale file test snapshot")
            copy_proof(raw,out/raw.name)
    elif args.map_test:
        for i in range(24):
            raw=captures/f"orbit-{i:02}.json"
            if raw.stat().st_mtime<start:
                raise ValueError("Stale map snapshot")
            copy_proof(raw,out/raw.name)
    elif args.track:
        run(sys.executable,"tests/tracking.py",logfile)
    elif args.control:
        for i in range(19):
            raw=captures/f"desk-{i:02}.json"
            if raw.stat().st_mtime<start:
                raise ValueError("Stale desk snapshot")
            copy_proof(raw,out/raw.name)
        run(sys.executable,"tests/desktop_control.py",logfile)
    elif args.launch:
        run(sys.executable,"tests/launch.py",logfile)
    elif args.inspect:
        run(sys.executable,"tests/desktop_inspect.py",logfile)
    elif args.survey:
        log=logfile.read_text(errors="replace")
        if 'SITARA PIF lamp linear 4.0000 2.6615 1.4256' not in log:
            parser.error('Missing warm gallery lamp in the loaded material')
        if 'SITARA survey complete' not in log or ': Error:' in log or log.count('SITARA survey=')!=31:
            raise ValueError("Survey failed. Check "+str(logfile))
    else:
        run(sys.executable,"tests/desktop_cabin.py" if args.cabin else "tests/desktop_route.py" if args.route else "tests/desktop_input.py" if args.keys else "tests/parity.py",logfile)
    if args.probe:
        run(sys.executable,"tests/desktop_mesh.py",logfile)
    prefix,frames=next((name,order) for enabled,name,order in (
        (args.camera_test,"camera",range(shots if args.camera_test else 0)),
        (bool(suite),suite,range(count)),
        (args.map_test,"orbit",range(24)),(args.track,"track",range(31)),(args.control,"desk",range(19)),(args.sound,"sound",range(6)),(args.launch,"launch",range(20)),(args.inspect,"inspect",range(42)),(args.cabin,"cabin",range(18)),(args.survey,"survey",range(31)),
        (args.route,"route",range(8)),(args.keys,"input",[0,5,7,29]),(True,"sitara",range(16))) if enabled)
    for i in frames:
        name=prefix+f"-{i:02}.png"
        source=captures/name
        if source.stat().st_mtime<start or source.stat().st_size<1000:
            raise ValueError("Stale or invalid capture "+name)
        copy_proof(source,out/name)
    if suite:
        # Preserve the new screenshots for diagnosis even on a failed comparison.
        run(sys.executable,f"tests/desktop_{suite}.py",recordings,out)
    if args.title_test:
        run(sys.executable,"tests/dawn.py",out/"title-00.png")
        run(sys.executable,"tests/deck_log.py",out)
    if args.map_test:
        run(sys.executable,"tests/desktop_map.py",out)
    if args.survey:
        run(sys.executable,"tests/survey.py",out)
    if args.probe:
        run(sys.executable,"tests/desktop_sky.py",out)
    print("Inspect the game captures in",out)


if __name__=="__main__":
    main()
