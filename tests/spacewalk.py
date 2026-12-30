"""Leave the lab, fly the suit, restore the array and get back inside."""
import json
import math
from workshop import compare, SCOUT

LAB = 'build 3 4 2 1 3 100 2 3 100'


def walk(send):
    def play(cmd, ok=True):
        r = json.loads(send('shop ' + cmd))
        assert (r['result'] == 0) == ok, (cmd, r['message'])
        return r['state']

    def begin():
        play(LAB)
        play('clock 18000')
        play('go')
        play('walk', False)
        orbit = play('step 14000')
        assert orbit['periapsis'] > 150000 and not orbit['lab']
        released = play('walk')
        assert released['lab']['mode'] == 'opening'
        shells = [d for d in released['debris'] if d['part'] in (100, 101)]
        assert len(shells) == 2
        assert math.isclose(orbit['mass'], released['mass'] + sum(d['mass'] for d in shells))
        for i in range(3):
            a = orbit['mass'] * orbit['v'][i]
            b = released['mass'] * released['v'][i] + sum(d['mass'] * d['v'][i] for d in shells)
            assert math.isclose(a, b, abs_tol=1e-6)
        for bad in ('walk', 'push 0 1 0 10', 'stage', 'plan 20 6 0 0', 'helm 10 90 100 1 1', 'course 200 0 0'):
            assert play(bad, False) == released
        slide = play('step 145')
        assert 0 < slide['lab']['egress'] < 1
        opened = play('step 95')
        suit = opened['lab']
        assert suit['mode'] == 'rail' and suit['egress'] == 1
        assert math.isclose(opened['mass'] + suit['mass'], released['mass'])
        assert math.dist(suit['p'], suit['home']) < .001
        assert not suit['fixed'] and suit['watts'] == 0
        return opened

    play(SCOUT)
    play('go')
    play('step 14000')
    play('walk', False)
    first = begin()
    for bad in ('repair', 'push 1 0 1 0', 'push -2 1 0 10', 'push 0 0 0 20', 'push 0 0 1 300'):
        assert play(bad, False) == first
    play('push 0 1 0 20')
    free = play('step 60')['lab']
    assert free['p'][1] > first['lab']['p'][1] + .1
    assert .045 < free['v'][1] < .085 and free['gas'] < first['lab']['gas']
    play('push 1 0 0 12')
    side = play('step 52')['lab']
    assert side['p'][0] > .05
    play('grip')
    held = play('step 120')['lab']
    assert held['speed'] < .01 and held['gas'] < side['gas']
    play('board', False)
    play('guide')
    arrived = play('step 1400')
    t = arrived['lab']
    assert t['mode'] == 'panel' and t['speed'] < .005 and t['gap'] < .02, t
    assert not t['fixed']
    play('repair')
    working = play('step 60')['lab']
    assert 0 < working['work'] < 1 and not working['fixed']
    play('guide', False)
    live = play('step 140')['lab']
    assert live['fixed'] and live['watts'] > 0 and live['energy'] > 0
    play('guide')
    home = play('step 1400')['lab']
    assert home['mode'] == 'rail' and home['fixed']
    assert home['energy'] > live['energy'] and home['gas'] < t['gas']
    play('board')
    inside = play('step 200')
    assert inside['lab']['mode'] == 'inside'
    assert math.isclose(inside['mass'], first['mass'] + home['mass'])
    assert inside['fuel'] == first['fuel'] and inside['r'] != first['r']
    assert inside['lab']['egress'] == 0
    play('push -1 0 0 12', False)
    print('Returned at', inside['tick'], 'with', round(home['gas'], 3), 'kg and',
          round(inside['lab']['energy'], 2), 'Wh')
    # Braking and guidance depend on simulation time alone.
    assert begin() == first
    play('push 0 1 0 20')
    play('step 60')
    play('push 1 0 0 12')
    play('step 52')
    play('grip')
    play('step 120')
    play('guide')
    play('step 221')
    assert play('step 1179') == arrived
    # Pure manual visit. Brake before the panel. A close flyby is too
    # fast to connect the service plug.
    begin()
    for _ in range(3):
        play('push 0 1 0 20')
        play('step 20')
    play('push 1 0 0 7')
    play('step 7')
    play('push 0 0 -1 2')
    play('step 375')
    play('repair', False)
    play('grip')
    ready = play('step 120')['lab']
    assert ready['gap'] < .05 and ready['speed'] < .001
    play('repair')
    assert play('step 125')['lab']['fixed']
    print('Manual approach stopped', round(ready['gap']*1000), 'mm from the service point')
    begin()
    for _ in range(3):
        play('push 0 1 0 20')
        play('step 20')
    play('push 1 0 0 7')
    play('step 7')
    play('push 0 0 -1 2')
    through = play('step 403')['lab']
    assert through['gap'] < .05 and through['speed'] > .16
    play('repair', False)
    # Get the line taut. A winch must retrieve the suit even without jets.
    begin()
    for _ in range(6):
        play('push 0 0 1 20')
        play('step 20')
    stretched = play('step 500')['lab']
    assert stretched['peakTension'] > 0
    assert stretched['span'] < stretched['limit'] + .45
    play('haul')
    caught = play('step 1700')['lab']
    assert caught['mode'] == 'rail' and not caught['fixed'], caught
    assert caught['gas'] == stretched['gas']
    play('board')
    failed = play('step 220')['lab']
    assert failed['mode'] == 'inside' and not failed['fixed']
    print('Reel peak', round(caught['peakTension'], 1), 'N, returned without repair')
    # Recovery is independent of propellant. Check the first empty tick
    # and the interlock after a genuinely exhausted flight.
    begin()
    for _ in range(48):
        play('push 0 0 1 20')
        empty = play('step 20')['lab']
    assert empty['mode'] == 'hauling' and empty['gas'] == 0 and empty['peakTension'] > 0
    retrieved = play('step 1400')['lab']
    assert retrieved['mode'] == 'rail' and retrieved['gas'] == 0
    play('guide', False)
    play('board')
    play('step 180')
    play('walk', False)
    begin()
    for sign, pulses in ((1,5), (-1,13)):
        for _ in range(pulses):
            play('push 0 0 '+str(sign)+' 20')
            crash = play('step 20')['lab']
    assert crash['mode'] == 'hauling' and crash['strike'] > .38 and crash['struck']
    assert play('step 1200')['lab']['mode'] == 'rail'
    print('Hard contact', round(crash['strike'], 3), 'm/s. Recovery after hard contact and zero gas.')
    # The operator stays on the common clock while the player flies a
    # separate craft. Unattended guidance must stop at the grip.
    play(LAB)
    play('clock 18000')
    play('depart 1')
    play('step 14000')
    play('walk')
    play('step 240')
    play('guide')
    play(SCOUT)
    play('depart 2')
    other = play('step 1400')
    again = play('select 1')
    assert again['world'] == other['world'] and again['lab']['mode'] == 'panel'


if __name__ == '__main__':
    compare(walk)
