"""Assess five flights from the public pilot interface, including mistakes."""
import argparse
from pathlib import Path

from portable import PILOT, WASM, commands, equivalent, run


def start(n):
    return [f'prepare {n}', 'work 5200000', 'adopt']


count = ['cmd 0 1 1 1 1 0', 'cmd 0 2 1 1 2 0', 'cmd 0 3 1 3 3 0']
hold = count + ['advance 150 0', 'cmd 150 4 1 3 4 0']
gate = ['cmd 0 1 1 5 14 0', 'advance 122 0', 'cmd 122 2 1 5 14 -1',
        'cmd 122 3 1 5 15 0', 'advance 602 0', 'cmd 602 4 1 5 14 180',
        'advance 709 0', 'cmd 709 5 1 5 14 -1', 'cmd 709 6 1 5 14 180',
        'advance 774 0', 'cmd 774 7 1 5 14 -1']
seat = gate + ['cmd 774 8 1 1 16 0', 'advance 854 0', 'cmd 854 9 1 5 15 0']
ignite = start(12) + ['advance 61257 0', 'cmd 61257 5 1 5 61 2']
cut = ignite + ['advance 65793 0', 'cmd 65793 6 1 5 61 3']


def fly(exe, long):
    results = []
    guards = commands(exe, [('career 0',1), ('career 6',1), ('career 1 2',1),
                            ('seek 0',0), ('career 1',6), ('live',0)])
    assert not any('career' in r for r in guards)

    def assess(course, program, steps, status='active', reason='none'):
        tape = program + ['save', f'career {course}', 'save']
        rows = run(exe, tape)
        before, row, after = rows[-3:]
        assert before == after, 'assessment changed the mission'
        assert row['state'] == before['state'] and row['save'] == before['save']
        assert row['events'] == []
        a = row['career']
        assert a['course'] == course and a['total'] == [3,4,4,3,5][course-1]
        assert (a['done'],a['status'],a['reason']) == (steps,status,reason), (a,program)
        assert (a['at'] is None) == (steps == 0)
        if steps:
            assert 0 <= int(a['at']) <= int(row['state']['tick'])
        results.append(row)
        return row

    assess(1, [], 0)
    assess(1, count, 1)
    saved = assess(1, hold, 2)
    late = assess(1, hold + ['advance 209 0','cmd 209 5 1 3 5 0'], 1, 'active', 'short-hold')
    assert late['career']['holdTicks'] == 59
    p = assess(1, ['restore '+saved['save'],'advance 210 0','cmd 210 5 1 3 5 0'], 3, 'passed')
    assert p['career']['holdTicks'] == 60 and p['career']['at'] == '210'
    assess(1, count + ['advance 1200 0'], 1, 'failed', 'launched')
    assess(1, count + ['cmd 0 4 1 3 11 2','cmd 0 5 2 3 6 0'], 1, 'failed', 'scrub')
    assess(2, gate, 0)
    assess(2, count, 0, 'failed', 'assisted')
    assess(2, seat + ['advance 943 0'], 2)  # Crew automation cannot fasten our belt.
    tied = assess(2, seat + ['cmd 854 10 1 1 17 0'], 3)
    assess(2, ['restore '+tied['save'],'cmd 854 11 1 1 16 0','advance 943 0',
               'cmd 943 12 1 1 2 0'], 4, 'passed')
    assess(3, start(8), 0)
    assess(3, start(8)+['cmd 1060 6 1 3 5 0','advance 1200 0'], 0, 'failed', 'launched')
    fired = start(8)+['cmd 1060 6 1 1 48 2']
    assess(3, fired, 1)
    assess(3, fired+['advance 1460 0'], 2)
    landed = fired+['advance 8020 0']
    assert assess(3, landed, 4, 'passed')['state']['phase'] == 'afloat'
    assess(5, landed, 0, 'failed', 'escape')
    assess(4, start(12), 0)
    assess(4, start(1), 0, 'failed', 'auto-start')
    assess(4, ignite, 1)
    assess(4, ignite + ['cmd 61257 6 1 5 61 0','advance 65860 0'], 1, 'failed', 'auto-cut')
    assess(4, ignite + ['advance 61260 0','cmd 61260 6 1 5 61 3'], 2, 'failed', 'insertion-outside-band')
    quiet = assess(4, cut, 2)
    orbit = assess(4, ['restore '+quiet['save'], 'advance 178142 0'], 3, 'passed')
    assert orbit['state']['phase'] == 'orbit'
    assess(5, start(1), 2)
    assess(5, start(6), 2, 'failed', 'early-return')
    if long:
        done = assess(5, start(7), 5, 'passed')
        assert done['career']['at'] == '5146158'
    print(exe.name, len(results), 'career reads, five exercises, retries and rejected paths')
    return results


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--native', type=Path, default=PILOT)
    parser.add_argument('--peer', action='store_true')
    parser.add_argument('--full', action='store_true')
    options = parser.parse_args()
    a = fly(options.native,options.full)
    if options.peer:
        stats = {}
        equivalent(a,fly(WASM,options.full),stats)
        print('Native/Wasm agreement', stats)
