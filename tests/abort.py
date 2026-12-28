"""Start an actual count, command pad escape, return three crew and replay."""
import argparse
import json
from pathlib import Path
import subprocess

from mission import Flight, RESCUE, connection, recover, resume
from phase_starts import load
from portable import equivalent, pilot_args
from return_desk import check

READY = ['cmd 0 1 5 3 48 1', 'cmd 0 2 1 1 1 0', 'cmd 0 3 1 1 2 0', 'cmd 0 4 1 3 3 0']
HOLD = [*READY, 'advance 1060 0', 'cmd 1060 5 1 3 4 0']
FIRE = 'cmd 1060 6 1 1 48 2'
CRITICAL = ('pad-abort', 'escape-ignition', 'escape-liftoff', 'service-clear',
            'grids-open', 'pitch-ignition', 'high-tail', 'low-tail', 'escape-release',
            'shield-free', 'shroud-clear', 'cover-mortars', 'drogue-mortars',
            'pilot-mortars', 'main-descent', 'splashdown')


def probes(exe, cases):
    output = subprocess.check_output(pilot_args(exe), timeout=60, text=True,
                                     input=''.join(line+'\n' for line, code in cases))
    answers = list(map(json.loads, output.splitlines()))
    assert len(answers) == len(cases)
    for row, (line, code) in zip(answers, cases):
        assert row['result'] == code, (line[:54], code, row['message'])
        if code:
            assert not row['events'], (line, row['events'])
    return answers


def guards(exe):
    start = [('cmd 0 1 1 1 48 2', 5), ('cmd 0 1 1 3 48 1', 6), ('cmd 0 1 5 1 48 1', 6),
             ('cmd 0 1 5 3 48 1', 0), ('cmd 0 2 5 3 48 1', 5), ('cmd 0 2 5 3 48 0', 0)]
    assert probes(exe, start)[-1]['state']['windSetting'] == 3
    trial = [(c, 0) for c in READY] + [
        ('advance 1059 0', 0), ('cmd 1059 5 1 1 48 2', 5), ('advance 1060 0', 0),
        ('cmd 1060 5 5 3 48 0', 5), ('cmd 1060 5 2 3 48 2', 6), ('cmd 1060 5 1 3 48 2', 6),
        ('cmd 1060 5 1 1 48 2.5', 1), ('cmd 1060 5 1 4 11 2', 0),
        ('cmd 1060 6 2 3 48 2', 0), ('cmd 1060 7 2 3 48 2', 5), ('forecast 1', 0)]
    outcome = probes(exe, trial)
    assert outcome[-1]['forecast']['status'] == 'restrained'
    assert outcome[-1]['state']['phase'] == 'escape'
    assert outcome[-1]['state']['sequence'] == 6
    # Commands scheduled before ignition are rechecked at actual execution.
    result = probes(exe, [(c, 0) for c in READY]+[
        ('cmd 1200 5 1 1 48 2', 0), ('advance 1200 0', 0)])[-1]
    assert result['state']['phase'] == 'ascent'
    assert result['events'][-1]['kind'] == 'command-rejected'
    initial = probes(exe, [(c, 0) for c in HOLD] + [
        ('cmd 1060 6 1 4 7 0', 0), ('cmd 1060 7 1 1 48 2', 5),
        ('cmd 1060 7 1 4 8 0', 0), ('cmd 1060 8 1 1 48 2', 0),
        ('cmd 1060 9 1 4 11 7', 0), ('advance 1090 0', 0)])
    assert not initial[-5]['state']['escape']['available']
    assert initial[-1]['state']['returnDesk']['title'] == 'On station'
    assert initial[-1]['state']['recovery']['best'] is None
    print('Early, duplicate, unauthorized, paused and late commands rejected. Director and ship roles passed.')


def alt(exe):
    # Same pad and identical decision tick. The ordinary onshore case
    # should reach land. Restoring just before the command allows a launch.
    nominal = ['cmd 0 1 1 1 1 0', 'cmd 0 2 1 1 2 0', 'cmd 0 3 1 3 3 0',
               'advance 1060 0', 'cmd 1060 4 1 3 4 0']
    # No prior hold. Record a hold at the decision tick in the new
    # branch. Invalid commands and IDs must leave the recording intact.
    without = [(c, 0) for c in nominal[:-1]] + [
        ('revisit 2', 1), ('cmd 1060 4 1 1 48 2', 0), ('advance 9020 0', 0),
        ('revisit 0', 1), ('revisit 1', 1), ('revisit 2', 0), ('revisit 3', 1)]
    scheduled = [(c, 0) for c in nominal[:3]] + [
        ('cmd 1060 4 1 1 48 2', 0), ('advance 9020 0', 0), ('revisit 2', 1)]
    queued = probes(exe, scheduled)[-1]['state']
    assert queued['cause']=='land-impact' and not queued['escape']['canRevisit']
    answers = probes(exe, without)
    assert answers[-5]['state']['cause'] == 'land-impact'
    assert answers[-5]['state'] == answers[-4]['state'] == answers[-3]['state']
    assert answers[-1]['state'] == answers[-2]['state']
    with connection(exe) as send:
        for cmd in nominal:
            send(cmd)
        original = send('read')['state']
        assert original['hold'] and not original['escape']['canRevisit']
        assert answers[-2]['state'] == dict(original, branch=2)
        earlier = send('save')['save']
        send('cmd 1060 5 1 1 48 2')
        row = send('advance 9020 0')
        s = row['state']
        assert s['phase'] == 'failed' and s['cause'] == 'land-impact', (s['phase'], s['cause'])
        assert s['recovery']['first'] is None and s['rate'] == 0
        failed = send('save')['save']
        assert send('restore '+failed)['state'] == s
        assert s['escape']['canRevisit'] and s['terrain']['surface']=='land'
        assert send('seek '+s['tick'])['state']==s
        assert send('live')['state']==s
        decision = send('revisit 3')
        assert decision['state'] == dict(original, branch=3)
        assert decision['events'][-1]['kind'] == 'hold'
        assert all(e['kind']!='escape-ignition' for e in decision['events'])
        copy = send('save')['save']
        assert send('restore '+copy)['state'] == decision['state']
        send('cmd 1060 5 1 3 5 0')
        released=send('advance 1200 0')['state']
        assert released['phase']=='ascent' and released['firing']==3 and released['branch']==3
        assert send('restore '+failed)['state']==s
        assert send('restore '+earlier)['state']['hold']
        send('cmd 1060 5 1 3 5 0')
        normal = send('advance 1200 0')['state']
        assert normal['phase'] == 'ascent' and normal['attached'] == 127 and normal['firing'] == 3
        print('Inland impact at', s['met'], 's. Reload before fire and ordinary booster ignition passed.')
        return s


def rehearse(exe, out):
    guards(exe)
    inland = alt(exe)
    with connection(exe) as send:
        live = send('read')['state']
        # The three earlier ground phases follow the eight flight entries.
        [card] = [c for c in send('starts')['starts'] if c['id'] == 8]
        assert card['id'] == 8 and card['ticks'] == -140 and card['practice'] and card['role'] == 1
        assert all(0 < len(card[k]) <= 52 for k in ('name', 'prior', 'condition', 'next'))
        start = load(send, 8, live)
        protected = send('protect '+FIRE)
        before, after = protected['checkpoints']
        assert before['phase'] == 'countdown' and after['phase'] == 'escape'
        assert before['tick'] == after['tick'] == '1060'
        assert send('restore '+before['record'])['state'] == start['state']
        assert send('restore '+after['record'])['state'] == protected['state']
    with connection(exe) as send:
        f = Flight(send, out)
        for cmd in HOLD:
            if cmd.startswith('advance'):
                f.at(1060)
            else:
                f.send(cmd)
        assert start['state'] == f.state and start['events'] == f.events
        assert f.state['met'] == -7 and f.state['hold'] and not f.state['habitat']['external']
        assert f.state['habitat']['service'] and f.state['escape']['available']
        # Two actions at the same tick. Save the choice before escape,
        # while ordinary seek to this tick includes the escape command.
        record = send('save')['save']
        f.frames['hold'] = f.state
        if out:
            out.mkdir(exist_ok=True, parents=True)
            (out/'hold.sitara').write_text(record)
        desk = f.state['returnDesk']
        assert len(desk['meters']) == 6 and all(m['unit'] for m in desk['meters'])
        fire = desk['options'][0]
        assert fire['action'] == 48 and fire['enabled'] and fire['confirm'] and fire['value'] == 2
        s = f.send(FIRE)
        assert s == protected['state'] and s['rate'] == 1 and s['met'] == 0
        assert s['attached'] == 96 and not s['hold'] and s['mass'] == 21500
        assert not s['habitat']['service'] and s['habitat']['reserve'] and not s['habitat']['external']
        assert s['recovery']['first'] is None and s['recovery']['estimate'] is None
        f.command(9, 1000, 4)
        for name, tick in [('fins', 1065), ('pitch', 1081), ('split', 1460), ('clear', 1469), ('cover', 1675)]:
            f.at(tick)
            check(f.state)
            for part in f.state['parts'][:5]:
                assert part['restrained'] and not part['flow'] and not part['jetFlow']
            assert f.state['plug'] == 0 and f.state['rate'] == 1
            f.capture(name)
        # Escape roars start above the service module. At split the
        # jettison source leaves with the tower, never the crew module.
        path = f.frames['fins']['soundPath']
        assert path[::6] == [0, 1, 5] and 3959 < path[3] < 4635
        assert path[4] == path[5] == 0 and path[10] > 1.e6 and path[-1] > 800000
        released = f.frames['clear']['parts'][-1]
        sound = f.frames['clear']['soundPath']
        assert sound[-2:] == [round(released['jettisonN']), round(1000*released['flow'])]
        assert sound[-3] > 100*f.frames['clear']['altitude']
        assert f.frames['cover']['soundPath'][-2:] == [0, 0]
        fins = f.frames['fins']['escape']
        assert 0 < fins['grids'] < 1 and fins['highEachN'] > 0 and fins['lowN'] > 0 and fins['pitchN'] == 0
        assert not f.frames['hold']['escape']['panels']
        assert len(fins['panels'])==12 and len(f.frames['split']['escape']['panels'])==12
        assert 5 < fins['gridArea'] < 5.57
        assert abs(f.frames['pitch']['escape']['gridArea']-3.21)<1.e-7
        assert f.frames['pitch']['escape']['panels']==f.frames['clear']['escape']['panels']
        assert f.frames['pitch']['escape']['pitchN'] > 0
        assert f.frames['split']['phase'] == 'reorient' and f.frames['split']['attached'] == 32
        clear = f.frames['clear']['escape']
        assert clear['shroudClear'] == '1469' and clear['opening'] > 5.36 and clear['splitPressure'] < 3000
        assert f.frames['clear']['parts'][-1]['jettisonN'] > 0
        assert f.frames['cover']['phase'] == 'cover' and f.frames['cover']['escape']['opening'] is None
        f.phase('afloat', 340)
        f.capture('afloat')
        recover(f)
        kinds = [e['kind'] for e in f.events]
        cursor = 0
        for key in (*CRITICAL, *RESCUE):
            cursor = kinds.index(key, cursor)+1
        assert all(kinds.count(key) == 1 for key in CRITICAL)
        for event in f.events:
            if event['kind'] in CRITICAL:
                assert any(t == event['tick'] and speed == 1 for t, phase, speed, count in f.stops), event
        assert not any(k in kinds for k in ('ignition', 'plug-free', 'array-deploy', 'deboost-start', 'entry-interface'))
        assert f.state['phase'] == 'recovered' and f.state['recovery']['egress']['received'] == 7
        # At 15 s after contact this flight is already below the 45° backup
        # threshold. A jam or a larger heel must still inflate the second bank.
        assert not any(k.startswith('secondary-') for k in kinds)
        bank = send('seek '+str(int(f.frames['afloat']['tick'])+300))['state']['sea']
        assert bank['primaryEnd'] and bank['jammed']==0 and bank['secondary'] is None
        assert abs(bank['water']['tiltDeg']-13.54435) < .05
        assert send('live')['state'] == f.state
        assert not f.state['boarded'] and not f.state['habitat']['occupants']
        for name, expected in f.frames.items():
            h = expected['habitat']
            assert h['powered'] and abs(h['massResidualKg']) < 1e-6 and abs(h['energyResidualJ']) < .1
            if name not in ('hold', 'recovered'):
                assert send('seek '+expected['tick'])['state'] == expected, name
        assert send('live')['state'] == f.state
        log = send('log')['commands']
        assert len(log) == len(f.inputs)
        result = dict(frames=f.frames, events=f.events, commands=log, inputs=f.inputs, stops=f.stops, inland=inland)
        if out:
            (out/'flight.json').write_text(json.dumps(result, indent=2)+'\n')
        print(len(log), 'commands,', len(f.events), 'events,', len(CRITICAL), 'escape transitions at 1x')
    for name in ('fins', 'split', 'afloat', 'recovered'):
        resume(exe, f, name)
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--pilot', type=Path, required=True)
    parser.add_argument('--compare', type=Path)
    parser.add_argument('--output', type=Path)
    opt = parser.parse_args()
    a = rehearse(opt.pilot, opt.output/'native' if opt.output else None)
    if opt.compare:
        b = rehearse(opt.compare, opt.output/'wasm' if opt.output else None)
        stats = {}
        equivalent(a, b, stats)
        print('Commands, events, paths, clocks and all receipts match.', stats)
