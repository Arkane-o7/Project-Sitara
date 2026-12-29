"""Cheap launcher tests. No UE startup, audio, graphics or input devices."""
from argparse import Namespace
from itertools import combinations
from pathlib import Path
import sys
import os
import hashlib

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from desktop import copy_proof, capture_bytes, recording_suite, room_cache_ready, proof_path, preparation_cache_ready
from tempfile import TemporaryDirectory
from desktop_ground import steps
from desktop_preparation import labels

counts=dict(room=202,preparation=len(labels()),files=48,inland=22,escape=44,rescue=45,reentry=8,descent=23,replay=50,title=91,ground=len(steps()))
assert len(labels())==len(set(labels()))==45
assert recording_suite(Namespace())==('',0)
for label,count in counts.items():
    assert recording_suite(Namespace(**{label+'_test':True}))==(label,count)
    assert (ROOT/f'tests/desktop_{label}.py').is_file()
for a,b in combinations(counts,2):
    try:
        recording_suite(Namespace(**{a+'_test':True,b+'_test':True}))
    except ValueError:
        continue
    raise AssertionError((a,b))
# A ground tour at 1280x720 has raw frames and snapshots in a bounded set.
# Keep the usual allowance on a first launch. Include archive copies and
# catch high-resolution runs that exceed the old flat 8 GB estimate.
n=len(steps())
assert capture_bytes(1280,720,n,False)==8_000_000_000
assert 4_000_000_000<=capture_bytes(1280,720,n,True)<8_000_000_000
assert capture_bytes(1024,576,n,True)<capture_bytes(1280,720,n,True)
assert capture_bytes(7680,4320,n,True)>n*7680*4320*8
assert capture_bytes(7680,4320,n,False)>8_000_000_000
assert capture_bytes(1280,720,0,True)==8_000_000_000
with TemporaryDirectory() as temp:
    base=Path(temp)
    # A repeat may replace its own proof after an older, identical test
    # joined it on disk. An incomplete copy must not damage either path.
    old=base/'old.png'
    current=base/'current.png'
    new=base/'capture.png'
    old.write_bytes(b'previous check')
    os.link(old,current)
    new.write_bytes(b'new check')
    assert current.samefile(old)
    try:
        copy_proof(base/'missing.png',current)
    except FileNotFoundError:
        pass
    else:
        raise AssertionError('Missing proof accepted')
    assert current.samefile(old)
    copy_proof(new,current)
    assert old.read_bytes()==b'previous check' and current.read_bytes()==new.read_bytes()
    assert not current.samefile(old)
    assert sorted(p.name for p in base.iterdir())==['capture.png','current.png','old.png']
    assert proof_path(base,"wx16")==base/"wx16"
    for unsafe in ("../a","..","/bad","a/b","\\item","", "a b"):
        try: proof_path(base,unsafe)
        except ValueError:continue
        raise AssertionError(unsafe)
    assert not room_cache_ready(base,1280,720,False)
    marker="SITARA room complete"
    options="LogInit: Engine Version: 5.9.0\nLogInit: Command Line: -ResX=1280 -ResY=720 -RenderOffScreen -SitaraRoomTest\n"
    (base/"game.log").write_text(options+marker)
    (base/"probe.log").write_text(marker)
    assert not room_cache_ready(base,1280,720,False)
    for i in range(58):
        # The warm-start estimate checks the IHDR of prior proof files.
        (base/f"room-{i:02}.png").write_bytes(bytes.fromhex("89504e470d0a1a0a0000000d4948445200000500000002d0"))
        (base/f"room-{i:02}.json").write_text("{}")
    assert room_cache_ready(base,1280,720,False)
    assert not room_cache_ready(base,1280,720,True)
    assert not room_cache_ready(base,1312,738,False)
    (base/"room-24.png").write_bytes(b"partial")
    assert not room_cache_ready(base,1280,720,False)
    library=base/'native.lib'
    library.write_bytes(b'pilot')
    proof=base/'first'
    proof.mkdir()
    def warm(low=False,n=45):
        return preparation_cache_ready(base,1280,720,low,n,library)
    log=("LogInit: Engine Version: 5.9.0\nLogInit: Command Line: -SitaraPreparationTest "
         "-RenderOffScreen -NoSound -SitaraMute -ResX=1280 -ResY=720\nSITARA archive="+
         hashlib.sha256(library.read_bytes()).hexdigest()+"\n"+"SITARA preparation=\n"*45+
         "SITARA preparation complete\nLogExit: Exiting.\n")
    for name in ('probe.log','game.log'):(proof/name).write_text(log)
    assert not warm()
    for i in range(45):
        (proof/f"preparation-{i:02}.png").write_bytes(bytes.fromhex("89504e470d0a1a0a0000000d4948445200000500000002d0"))
        (proof/f"preparation-{i:02}.json").write_text("{}")
    assert warm() and not warm(True) and not warm(n=46)
    assert not preparation_cache_ready(base,1024,576,False,45,library)
    (proof/'game.log').write_text(log+': Error: stale assets')
    assert not warm()
    (proof/'game.log').write_text(log)
    (proof/'probe.log').write_text(log.replace('complete','failed'))
    assert not warm()
    (proof/'probe.log').write_text(log)
    library.write_bytes(b'new pilot')
    assert not warm()
    library.write_bytes(b'pilot')
    assert warm()
    (proof/'preparation-07.png').write_bytes(b'partial')
    assert not warm()
print(len(counts),'isolated recording suites and',len(counts)*(len(counts)-1)//2,'conflicting selections passed.')
