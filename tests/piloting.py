"""Fly from ordinary pilot input and test both control laws and staging."""
import argparse
from pathlib import Path
import math
from portable import PILOT, WASM, equivalent, run, commands

LAUNCH = [f'cmd 0 {i} 1 1 {i} 0' for i in range(1, 4)]
HAND = 'cmd 0 4 1 1 12 '
ASSIST = LAUNCH + [HAND + '1']
DIRECT = LAUNCH + [HAND + '2']


def axes(pitch, yaw, roll):
    return pitch + 201 * yaw + 40401 * roll


def flight(exe):
    # Identical prehistory up to a stick deflection. Propulsion, elapsed
    # time and resources stay physically linked on all three runs.
    turn = 'advance 1600 0'
    end = 'advance 2000 0'
    base = run(exe, LAUNCH + [turn, end])[-1]['state']
    neutral = run(exe, ASSIST + [turn, end])[-1]['state']
    for field in ('r', 'v', 'q', 'omega', 'mass', 'altitude', 'thrust'):
        assert base[field] == neutral[field], field
    trials = []
    for sign in (-1, 1):
        line = f'cmd 1600 5 1 1 59 {axes(100*sign, -50*sign, 80*sign)}'
        path = ASSIST + [turn, line, 'advance 1660 0', 'save',
                         'cmd 1660 6 1 1 59 0', end, 'save']
        rows = run(exe, path)
        held, released, final = (rows[i]['state'] for i in (-4, -3, -1))
        assert held['authority'] == 1 and held['pilot']['stick'] == [sign, -.5*sign, .8*sign]
        assert abs(held['pilot']['pitch']-held['pilot']['guide']) <= 6.0001
        assert held['omega'][2] * sign > .02
        assert held['pilot']['actualYaw'] * sign < -.2
        assert (held['pilot']['actualPitch'] - held['pilot']['guide']) * sign < -.2
        assert held['q'] == released['q'] and held['v'] == released['v']
        assert final['pilot']['pitch'] == final['pilot']['guide'] and not final['pilot']['yaw']
        assert final['mass'] == base['mass']
        assert math.dist(final['r'], base['r']) > 10
        resumed = run(exe, ['restore ' + rows[-4]['save']] + path[-3:])
        assert held == resumed[0]['state'] and rows[-1] == resumed[-1]
        trials.append(rows)
    a, b = (r[-1]['state'] for r in trials)
    assert a['altitude'] > base['altitude'] > b['altitude']
    print('Opposite assisted inputs at T+20 s, position split at +40 s',
          round(math.dist(a['r'], b['r']), 2), 'm. Neutral matches automatic.')

    # Direct maintains local pitch instead of riding the pitch programme.
    path = DIRECT + ['advance 1240 0', 'cmd 1240 5 1 1 59 100', 'advance 1340 0',
                     'cmd 1340 6 1 1 59 0', 'advance 1480 0', 'cmd 1480 7 1 1 12 0', end]
    rows = run(exe, path)
    before, clear, coasting = [r['state'] for r in rows[-3:]]
    assert math.isclose(before['pilot']['pitch'], 75., abs_tol=1e-6)
    assert abs(math.degrees(before['elevation'])-75.) < .4
    assert before['q'] == clear['q'] and clear['authority'] == 0
    assert math.dist(coasting['v'], base['v']) > 1.
    trials.append(rows)
    print('Direct pitch holds at', round(math.degrees(before['elevation']), 2),
          'deg. Autopilot recovers via torque.')

    # Delay separation, wait for the core and start the upper engine by hand.
    rows = run(exe, ASSIST + ['cmd 0 5 1 1 60 1', 'advance 3980 0',
               'cmd 3980 6 1 1 60 2', 'advance 7260 0', 'cmd 7260 7 1 1 60 2',
               'advance 7299 0', 'advance 7300 0', 'cmd 7300 8 1 1 60 2', 'advance 7340 0'])
    solid, drop, core, separate, wait, ready, light, fired = [r['state'] for r in rows[-8:]]
    assert solid['pilot']['ready'] == 'boosters' and solid['attached'] & 3 == 3
    assert drop['attached'] & 3 == 0 and drop['mass'] < solid['mass'] and drop['thrust'] > 0
    assert core['pilot']['ready'] == 'core' and core['thrust'] == 0
    assert separate['mass'] < core['mass'] and wait['pilot']['ready'] == 'none'
    assert ready['pilot']['ready'] == 'upper' and ready['thrust'] == 0
    assert light['thrust'] > 0 and fired['mass'] < light['mass']
    assert [r['events'][-1]['kind'] for r in (rows[-7], rows[-5], rows[-2])] == [
        'booster-release', 'core-release', 'upper-start']
    trials.append(rows)
    print('Held both empty stages, released each and lit the upper engine at T+305 s.')

    guard = commands(exe, [(HAND+'1', 5)] + [(c, 0) for c in LAUNCH] + [
        (HAND+'3', 1), (HAND+'.1', 1), ('cmd 0 4 1 2 12 1', 6),
        ('cmd 0 4 2 1 12 1', 6), ('cmd 0 4 1 1 59 10', 5), (HAND+'1', 0),
        ('cmd 0 5 1 1 59 100', 5), ('cmd 0 5 1 1 60 1', 0), ('advance 1380 0', 0),
        ('cmd 1380 6 1 1 60 2', 5), ('cmd 1380 6 1 1 59 4060301', 1),
        ('cmd 1380 6 1 1 59 1.5', 1), ('cmd 1380 6 1 1 59 100', 0),
        ('cmd 1380 7 1 4 7 0', 0), ('cmd 1380 8 1 1 59 -20', 5),
        ('cmd 1380 8 1 4 8 0', 0), ('cmd 1380 9 1 4 11 2', 0),
        ('cmd 1380 10 2 1 12 2', 6)])
    assert guard[-4]['state']['pilot']['stick'] == [0, 0, 0]
    assert guard[-1]['state']['authority'] == 0 and not guard[-1]['state']['pilot']['manualStages']
    print('Pilot, phase, pause, malformed input, role and early stage guards passed.')
    # A vertical rocket exhausts the upper stage without orbital energy.
    # Return to the same early flight and try again on a sibling branch.
    recovery = run(exe, DIRECT + ['advance 178000 0', 'branch 1600 2',
                                   'cmd 1600 5 1 1 12 1', 'advance 178000 0'])
    failed, branch, _, rescued = [r['state'] for r in recovery[-4:]]
    assert failed['phase'] == 'failed' and failed['cause'] == 'upper-depleted'
    assert failed['authority'] == 0 and 'pilot' not in failed
    assert branch['branch'] == 2 and branch['authority'] == 2
    assert rescued['phase'] == 'orbit' and rescued['turns'] >= 1
    print('Vertical flight depleted the upper stage. Rewind and correction reached orbit.')
    return [trials, guard, recovery]


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--native', type=Path, default=PILOT)
    parser.add_argument('--peer', action='store_true')
    args = parser.parse_args()
    native = flight(args.native)
    if args.peer:
        stats = {}
        equivalent(native, flight(WASM), stats)
        print('Native and WebAssembly agree', stats)
