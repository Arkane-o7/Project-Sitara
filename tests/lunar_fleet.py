"""Keep a second flight in Earth orbit through a shared lunar transfer."""
import json
import math
import time
from workshop import SCOUT, compare


def shared(send, foreground=False):
    def run(cmd):
        r = json.loads(send('shop ' + cmd))
        assert r['result'] == 0, (cmd, r['message'])
        return r

    run(SCOUT)
    run('clock 40800')
    run('depart 1')
    run('step 14000')
    route = run('course 200 0 0')['course']
    run(route['command'])
    cutoff = run('burn')['state']
    run(SCOUT)
    run('depart 2')
    initial = run('step 14000')['state']
    assert initial['inserted']
    assert initial['world'] == cutoff['world'] + 700
    again = run('select 1')['state']
    assert again['tick'] == cutoff['tick'] + initial['tick']
    then = time.perf_counter()
    if foreground:
        run('select 2')
        transit = run('step 2121')['state']
    else:
        transit = run('sail 2121')['fleet']['ships'][1]
    # Choose a known short interval for a chord test. The four-day
    # endpoint can lie close to the starting point after 65 revolutions.
    chord = math.dist(transit['r'], initial['r'])
    assert .97 < chord / (math.hypot(*initial['v']) * 106.05) < 1.03
    remaining = route['ticks'] - initial['tick'] - 2121
    if foreground:
        while remaining:
            part = min(24000, remaining)
            run('step ' + str(part))
            remaining -= part
        arrival = run('select 1')
    else:
        arrival = run('sail '+str(remaining))
    elapsed = time.perf_counter() - then
    encounter = arrival['state']
    assert abs(encounter['journey']['moonHeight'] - route['height']) < 1
    earth = run('select 2')['state']
    assert earth['phase'] == 'flying' and earth['tick'] == route['ticks']
    assert earth['periapsis'] > 150000 and earth['period'] > 0
    assert earth['fuel'] == initial['fuel'] and earth['debris'] == []
    assert 64 < (earth['time'] - initial['time']) / earth['period'] < 66
    assert earth['world'] == encounter['world']
    assert earth['r'] == arrival['fleet']['ships'][1]['r']
    assert run('select 1')['state'] == encounter
    run('brake 0')
    captured = run('burn')['state']
    assert captured['journey']['captured']
    other = run('select 2')['state']
    assert other['world'] == captured['world']
    assert other['tick'] - earth['tick'] == captured['tick'] - encounter['tick']
    assert other['v'] != earth['v']
    print('Foreground coast' if foreground else 'Shared coast', round(elapsed,3), 's, Earth low point', round(earth['periapsis']),
          'm, Moon low point', round(captured['journey']['periapsis']), 'm')
    return earth, encounter, other, captured


if __name__ == '__main__':
    flights = []
    for active in (False, True):
        compare(lambda send: flights.append(shared(send, active)))
    assert flights[0] == flights[1]
    print('The two foreground and background paths agree exactly.')
