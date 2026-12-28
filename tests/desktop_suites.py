"""Cheap launcher tests. No UE startup, audio, graphics or input devices."""
from argparse import Namespace
from itertools import combinations
from pathlib import Path
import sys

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from desktop import recording_suite
from desktop_ground import steps

counts=dict(files=48,inland=22,escape=44,rescue=45,descent=23,replay=50,title=91,ground=len(steps()))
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
print('Eight isolated recording suites and 28 conflicting selections passed.')
