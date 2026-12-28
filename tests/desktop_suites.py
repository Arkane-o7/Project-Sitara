"""Cheap launcher tests. No UE startup, audio, graphics or input devices."""
from argparse import Namespace
from itertools import combinations
from pathlib import Path
import sys

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from desktop import capture_bytes, recording_suite
from desktop_ground import steps

counts=dict(room=58,files=48,inland=22,escape=44,rescue=45,descent=23,replay=50,title=91,ground=len(steps()))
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
print(len(counts),'isolated recording suites and',len(counts)*(len(counts)-1)//2,'conflicting selections passed.')
