"""Fly a continuous mission by issuing ordinary commands to the active pilot.

--exercise reserves a nearby training ship and an early manual burn. Without
it the crew works a radio pass and a sunlit observation before returning in
the day-three window. Add --crossing for a manual cabin transfer first.
No injection of saved positions or resource values.
"""
import argparse
import json
import subprocess
from contextlib import contextmanager
from pathlib import Path

from portable import pilot_args, PILOT, equivalent
from homeward import STAGES, miss, check_stages
from water_return import BURN
from return_window import review
from return_profile import ARM

HZ = 20
CRITICAL = {'ignition', 'deboost-start', 'deboost-cutoff', 'service-release',
            'entry-interface', 'plasma-loss', 'plasma-clear', 'cover-mortars',
            'drogue-mortars', 'pilot-mortars', 'main-descent', 'splashdown',
            'boat-alongside', 'swimmer-away', 'stern-handoff', 'stern-crossing',
            'fixture-aligned', 'fixture-secured', 'well-drained', 'hatch-open'}
RESCUE = ['rescue-contact', 'boat-launched', 'boat-sighting', 'boat-alongside',
          'swimmer-away', 'recovery-buoy', 'buoy-secured', 'swimmer-aboard',
          'tow-started', 'line-taut', 'stern-alignment', 'stern-handoff',
          'winch-transfer', 'boat-clear', 'winch-haul', 'stern-crossing',
          'fixture-aligned', 'fixture-secured', 'stern-sealed', 'dewatering',
          'fixture-bearing', 'well-drained', 'valve-open', 'pressure-equal',
          'hatch-open', 'crew-received', 'crew-received', 'crew-received', 'crew-recovered']


@contextmanager
def connection(exe):
    cmd = pilot_args(exe)
    with subprocess.Popen(cmd, text=True, stdin=subprocess.PIPE, stdout=subprocess.PIPE) as process:
        def exchange(line):
            process.stdin.write(line+'\n')
            process.stdin.flush()
            response = process.stdout.readline()
            assert response, ('pilot disconnected', line[:44], process.poll())
            result = json.loads(response)
            assert result['result'] == 0, (line[:44], result['message'], result['state']['phase'])
            return result
        try:
            yield exchange
        finally:
            process.stdin.close()
    assert process.returncode == 0


class Flight:
    def __init__(self, exchange, output=None, verbose=False):
        self.exchange = exchange
        self.output = output
        self.verbose = verbose
        self.events = []
        self.inputs = []
        self.frames = {}
        self.saves = {}
        self.critical = {}
        self.stops = []
        self.send('read')

    def send(self, command):
        row = self.exchange(command)
        s = self.state = row['state']
        self.tick = int(s['tick'])
        assert s['phase'] not in ('failed', 'scrub'), (s['phase'], self.tick, s['cause'], row['events'][-4:])
        if command.startswith('cmd '):
            self.inputs.append(command)
        assert len(self.events)+len(row['events']) == s['events']
        for event in row['events']:
            kind = event['kind']
            assert int(event['tick']) == self.tick, (kind, self.tick, event)
            assert kind not in ('command-rejected', 'cabin-alarm', 'vessel-unavailable'), event
            if kind in CRITICAL:
                self.critical[kind] = s['rate']
            if self.verbose and (kind in STAGES or kind in RESCUE or kind in CRITICAL):
                print(f"{self.tick:8d} {kind:<23} {s['rate']:g}×", flush=True)
        self.events.extend(row['events'])
        self.stops.append([s['tick'], s['phase'], s['rate'], s['events']])
        return s

    def command(self, action, value=0, target=1, actor=None):
        s = self.state
        panel = s.get('returnDesk')
        if action in (29, 37, 41, 46, 47) or (action == 11 and value == 7):
            assert panel and any(option['action'] == action and option['value'] == value and option['enabled']
                                 for option in panel['options']), (s['phase'], action, value, panel)
        return self.send(f"cmd {self.tick} {s['sequence']+1} {actor or s['role']} {target} {action} {value}")

    def advance(self, deadline):
        old = self.tick
        s = self.send(f'advance {deadline} 3')
        assert old < self.tick <= deadline, ('no progress', old, deadline, s['phase'])
        return s

    def until(self, ready, seconds, label, poll=None):
        end = self.tick+seconds*HZ
        while not ready(self.state):
            assert self.tick < end, (label, self.tick, self.state['phase'], self.events[-4:])
            self.advance(min(end, self.tick+poll*HZ) if poll else end)
        return self.state

    def at(self, tick):
        while self.tick < tick:
            self.advance(tick)
        assert self.tick == tick, (self.tick, tick)
        return self.state

    def phase(self, name, seconds):
        return self.until(lambda s: s['phase'] == name, seconds, name)

    def capture(self, name):
        row = self.exchange('save')
        assert row['state'] == self.state and not row['events']
        self.frames[name] = self.state
        self.saves[name] = (row['save'], len(self.inputs))
        print(f"{name:10} {self.tick:8d}  MET {self.state['met']/3600:8.4f} h  "
              f"mass {self.state['mass']:10.3f} kg  {len(self.events)} events", flush=True)
        if self.output:
            self.output.mkdir(exist_ok=True, parents=True)
            (self.output/(name+'.sitara')).write_text(row['save'])
        if name != 'recovered':
            # Replay includes all inputs issued at the requested tick.
            # Start the next action one tick later to keep the bookmark exact.
            self.at(self.tick+1)


def cross_cabin(f):
    assert f.state['canUnbuckle']
    start=f.tick
    assert f.command(67,0)['access']['restraints']==6
    f.command(67,1)
    assert f.at(start+120)['mobility']['aligned']
    f.command(67,4)
    assert f.at(start+210)['mobility']['activity']=='drift'
    f.capture('drift')
    assert f.command(67,5)['mobility']['activity']=='catch'
    held=f.at(start+226)['mobility']
    assert held['activity']=='grip' and -.2<held['hip'][0]<0
    f.command(67,4)
    assert f.at(start+420)['mobility']['hip'][0]==.62
    f.command(67,1)
    assert f.at(start+700)['mobility']['aligned']
    f.command(67,2)
    f.at(start+820)
    fastened=f.command(67,7)
    assert fastened['access']['restraints']==7 and 'mobility' not in fastened
    f.command(9,1000,4)


def launch(f, exercise, crossing=False):
    if exercise:
        f.command(40, 1, 3, 5)
    f.command(1)
    f.command(2)
    f.command(3, target=3)
    f.command(9, 1000, 4)
    s = f.phase('orbit', 12000)
    assert s['habitat']['powered'] and s['habitat']['deployed'] == 1
    f.capture('orbit')
    if exercise:
        f.at(ARM)
        f.command(29, 1)
        assert f.at(BURN)['home']['canCommit']
        f.command(29, 2)
    else:
        if crossing:
            cross_cabin(f)
        duties(f)
    assert f.state['phase'] == 'deboost'
    f.phase('entry', 3000)
    f.capture('entry')
    s = f.phase('afloat', 1200)
    f.capture('afloat')
    sea = s['sea']
    hit = sea['strike']
    error, delay = miss(s['home']['plan'], hit, s['radius'])
    assert error < 3000 and abs(delay) < 8, (error, delay)
    print(f"Water contact {hit['latitude']:.5f} N {hit['longitude']:.5f} E. "
          f"Final forecast error {error:.1f} m, {delay:+.3f} s.", flush=True)
    assert s['recovery']['training'] is exercise


def recover(f):
    f.command(11, 7, 4)
    r = f.state['recovery']
    ready = int(r['boat']['available'])
    assert ready <= f.tick+1800*HZ, ready
    f.at(max(ready, f.tick))
    f.until(lambda s: s['recovery']['boat']['dispatch'] and s['recovery']['first'] is not None
            and s['sea']['upright'] is not None, 600, 'contact and upright', 10)
    f.command(41, 1, 6)
    for value, gate, bound in [(5, 'canSend', 2400), (6, 'canTow', 300)]:
        f.until(lambda s: s['recovery']['tow'][gate], bound, gate, 15)
        f.command(41, value, 6)
    for action, group, orders in [(46, 'well', [(1, 8000), (2, 180), (4, 600), (5, 10), (6, 120)]),
                                  (47, 'egress', [(1, 600), (2, 120), (4, 20), (3, 120), (5, 120)])]:
        for value, bound in orders:
            def allowed(state):
                unit = state['recovery'][group]
                return unit and unit['allowed'] & (1 << (value-1))
            f.until(allowed, bound, (group, value), 60)
            f.command(action, value, 6)
    f.phase('recovered', 120)
    f.capture('recovered')


def operations(f):
    plan = review(f.command(37, 1))
    accepted = f.command(37, 3)
    assert accepted['recovery']['ship']['assigned']
    f.command(11, 6, 4)
    f.command(23, target=3)
    f.command(11, 1, 4)
    f.command(26, 4)
    f.command(21, 32)
    s = f.until(lambda state: state['network']['stage'] == 'readback', 10000, 'ground request')
    assert s['rate'] == 1
    readback = f.command(24)['network']['stored']
    for key in ('airPa', 'co2Pa', 'drawnW', 'charge', 'alarms'):
        assert readback[key] == s['habitat'][key]
    got = f.until(lambda state: state['network']['stage'] == 'received', 10000, 'crew response')
    assert got['network']['report']['tick'] == readback['tick']
    assert got['rate'] == 1
    s = f.until(lambda state: state['steering']['fix'], 10000, 'sunlit observation')
    fix = s['steering']['fix']
    assert fix['daylight'] and fix['steady'] and fix['hit']
    f.command(21, -32)
    f.command(26, 0)
    print(f"Call returned via station {got['network']['report']['station']}. "
          f"Observation {fix['latitude']:+.5f}°, {fix['longitude']:+.5f}°. "
          f"Jet use {s['steering']['spentKg']:.4f} kg.", flush=True)
    return plan


def duties(f):
    plan = operations(f)
    due = int(plan['plan']['at'])
    prep = int(plan['prepare'])
    for tick, limit in ((prep-1800, 100), (prep-600, 1), (prep, 1), (due-200, 1), (due, 1)):
        assert f.at(tick)['rate'] == limit, (tick, limit, f.state['rate'])
    assert f.state['home']['window']['fired'] == str(due)


def verify(f, exercise):
    assert f.state['phase'] == 'recovered' and f.state['cause'] == 'none'
    kinds = [e['kind'] for e in f.events]
    check_stages(f.events, f.state, exercise)
    offset = 0
    for key in RESCUE:
        offset = kinds.index(key, offset)+1
    assert [e['value'] for e in f.events if e['kind'] == 'crew-received'] == [2, 1, 3]
    assert f.critical == dict.fromkeys(CRITICAL, 1), f.critical
    assert f.state['role'] == 7 and f.state['recovery']['egress']['received'] == 7
    assert not f.state['boarded'] and f.state['habitat']['occupants'] == 0
    for s in f.frames.values():
        h = s['habitat']
        assert h['powered'] and h['charge'] > 0
        assert abs(h['massResidualKg']) < 1e-6 and abs(h['energyResidualJ']) < .1
    if not exercise:
        s = f.frames['afloat']
        assert abs(s['met']-259200) < 7200 and s['steering']['fix']
        assert 'readback-received' in kinds and 'window-executed' in kinds
        w = s['home']['window']
        delta, dt = miss(w['plan'], s['sea']['strike'], s['radius'])
        assert delta < 10000 and abs(dt) < 12, (delta, dt)
        print(f"Prediction at orbit missed by {delta:.2f} m and {dt:+.3f} s.", flush=True)
    tape = f.exchange('log')
    assert len(tape['commands']) == len(f.inputs) and not tape['events']
    assert {'orbit','entry','afloat','recovered'} <= f.frames.keys()
    for label in reversed([k for k in f.frames if k!='recovered']):
        expected = f.frames[label]
        replay = f.exchange('seek '+expected['tick'])
        assert replay['state'] == expected, label
    assert f.exchange('live')['state'] == f.state
    print(f"{len(f.inputs)} accepted actions. {len(f.stops)} observations. "
          f"{len(f.critical)} critical events at 1×. Rewind and return to live passed.", flush=True)
    if f.output:
        artifact = dict(stops=f.stops, events=f.events, inputs=f.inputs, commands=tape['commands'], frames=f.frames)
        (f.output/'flight.json').write_text(json.dumps(artifact, indent=2)+'\n')


def resume(exe, f, name):
    save, index = f.saves[name]
    with connection(exe) as send:
        result = send('restore '+save)
        assert result['state'] == f.frames[name]
        assert result['events'] == f.events[:result['state']['events']]
        for command in f.inputs[index:]:
            tick = int(command.split()[1])
            if tick > int(result['state']['tick']):
                result = send(f'advance {tick} 0')
            result = send(command)
        if int(result['state']['tick']) < f.tick:
            send(f'advance {f.tick} 0')
        result = send('save')
        assert result['state'] == f.state and result['save'] == f.saves['recovered'][0]
        last = send(f'seek {f.tick}')
        assert last['events'] == f.events and last['state'] == f.state
    print(f"Fresh {name} load, remaining commands and entire event history matched.", flush=True)


def fly(exe, options):
    label = 'wasm' if exe.suffix == '.mjs' else 'native'
    directory = options.output/label if options.output else None
    with connection(exe) as send:
        f = Flight(send, directory, options.verbose)
        launch(f, options.exercise, options.crossing)
        recover(f)
        verify(f, options.exercise)
    for name in options.restore:
        resume(exe, f, name)
    return f


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--native', type=Path, default=PILOT)
    parser.add_argument('--wasm', type=Path)
    variant = parser.add_mutually_exclusive_group()
    variant.add_argument('--exercise', action='store_true')
    variant.add_argument('--crossing', action='store_true')
    parser.add_argument('--restore', nargs='+', choices=['orbit', 'drift', 'entry', 'afloat', 'recovered'], default=[])
    parser.add_argument('--output', type=Path)
    parser.add_argument('--verbose', action='store_true')
    args = parser.parse_args()
    if 'drift' in args.restore and not args.crossing:
        parser.error('Restoring the drift bookmark requires --crossing')
    native = fly(args.native, args)
    if args.wasm:
        browser = fly(args.wasm, args)
        assert native.saves == browser.saves and native.inputs == browser.inputs
        equivalent(native.frames, browser.frames, {})
        equivalent(native.events, browser.events, {})
        equivalent(native.stops, browser.stops, {})
        # Exercise the complete published values, including the small water
        # forces where platform-dependent rounding used to affect contacts.
        assert native.frames == browser.frames and native.events == browser.events
        assert native.stops == browser.stops
        print('Native and WASM bookmarks, commands, frames, stops and events match exactly.')
