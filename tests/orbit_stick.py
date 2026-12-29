"""Fly the orbital module with the same stick axes as ascent."""
import argparse
import json
import math
from pathlib import Path
from portable import PILOT, WASM, equivalent, run, commands
from piloting import LAUNCH, axes

MODEL = json.loads((Path(__file__).resolve().parents[1]/'missions/gaganyaan/mission.json').read_text())['fields']
RATE = MODEL['slew_rate']['value']
ORBIT = LAUNCH + ['cmd 0 4 1 4 9 100', 'advance 176596 0']
HOLD = 'cmd 176596 5 1 1 26 1'
STICK = 'cmd 176596 6 1 5 62 '
RELEASE = 'cmd 176676 7 1 5 62 0'
END = 'advance 177076 0'
ZERO = [0, 0, 0]
THRUST = json.loads((Path(__file__).resolve().parents[1]/'missions/gaganyaan/propulsion.json').read_text())['fields']
FLOW = THRUST['rcs_force']['value']/(9.80665*THRUST['rcs_isp']['value'])


def separation(q, p):
    return math.degrees(2*math.acos(min(1., abs(sum(x*y for x, y in zip(q, p))))))


def expected(q, az, pitch, yaw, roll):
    # Rotate the *target* in the fixed dial axes. The module itself should
    # lag the target. Compute q times a unit axis-angle by coefficients.
    s, c = math.sin(az), math.cos(az)
    x, y, z = c*pitch+s*yaw, c*yaw-s*pitch, roll
    length = math.hypot(x,y,z)
    angle = math.radians(RATE*4*min(1., length/100))/2
    x, y, z = (k*math.sin(angle)/length for k in (x, y, z))
    w = math.cos(angle)
    a, b, c, d = q
    return [a*w-b*x-c*y-d*z, a*x+b*w+c*z-d*y, a*y-b*z+c*w+d*x, a*z+b*y-c*x+d*w]


def fuel(s):
    return next(p['propellant'] for p in s['parts'] if p['id']=='SM')


def fly(exe):
    default = run(exe, ORBIT + [END])[-1]['state']
    trials = []
    for v in ((100,0,0), (0,-100,0), (0,0,100), (36,-48,0), (-100,100,-100)):
        path = ORBIT + [HOLD, STICK+str(axes(*v)), 'advance 176597 0', 'advance 176636 0',
                        'advance 176676 0', 'save', RELEASE, 'advance 176756 0', END]
        rows = run(exe, path)
        before, held, first, halfway, moving, saved, released, braking, rest = [r['state'] for r in rows[-9:]]
        assert before['phase']=='orbit' and before['steering']['mode']=='hold'
        assert before['steering']['stick']==ZERO
        assert held['steering']['stick']==[k/100 for k in v]
        assert before['q']==held['q']==held['steering']['target']
        assert before['mass']==held['mass']
        assert moving==saved and first['steering']['jets']>0
        for step in (held, first, halfway, moving):
            assert not step['steering']['locked'] and step['rate']==1 and step['requested']==100
            assert math.degrees(math.hypot(*step['omega'])) < RATE+.10
        for step in (first, halfway, moving, braking, rest):
            a = step['steering']
            assert a['jets'] in (0,2,4,6) and math.isclose(a['flow'],a['jets']*FLOW,abs_tol=1e-10)
            assert math.isclose(fuel(before)-fuel(step),a['spentKg'],abs_tol=1e-8)
            assert math.isclose(before['mass']-step['mass'],a['spentKg'],abs_tol=1e-7)
            assert not step['thrust'] and not step['firing'] and step['attached']==before['attached']
        target = moving['steering']['target']
        az = math.radians(MODEL['heading']['value'])+before['railYaw']
        assert math.dist(expected(before['q'],az,*v),target)<1e-11
        assert 0 < separation(before['q'], first['q']) < .02
        assert separation(before['q'],moving['q'])>1
        assert released['q']==moving['q'] and released['omega']==moving['omega']
        assert released['steering']['stick']==ZERO
        assert released['steering']['target']==rest['steering']['target']==target
        assert math.hypot(*rest['omega']) < math.radians(.08)
        assert rest['steering']['locked'] and separation(target,rest['q']) < .5
        assert 0 < moving['steering']['spentKg'] < rest['steering']['spentKg']
        # No translation impulse from a jet pair. Only the mass dependence
        # of any residual modelled drag can affect the orbit.
        assert math.dist(rest['r'],default['r']) < .001
        assert math.dist(rest['v'],default['v']) < .00001
        print(v, 'target / actual at 4 s / settled / propellant kg',
              *(round(k,4) for k in (separation(before['q'],target),separation(before['q'],moving['q']),
                                     separation(before['q'],rest['q']),rest['steering']['spentKg'])))
        trials.append(rows)
    return trials


def interlocks(exe):
    tick = 176596
    def send(n, action, value, expected=0, target=5, role=1):
        return (f'cmd {tick} {n} {role} {target} {action} {value}', expected)

    rows = commands(exe, [('cmd 0 1 1 5 62 100',5)]+[(c,0) for c in ORBIT]+[
        send(5,62,100,5), (HOLD,0), send(6,59,100,5,1), send(6,62,100,6,1),
        send(6,62,100,6,5,2), send(6,62,.25,1), send(6,62,-4060301,1),
        send(6,62,100), send(7,27,1,5,1), send(7,7,0,0,4), send(8,62,100,5),
        send(8,8,0,0,4), send(9,62,100), send(10,11,2,0,4), send(11,62,100,6,5,2),
        send(11,11,1,0,4,2), send(12,62,-20100), send(13,21,-64,0,1), send(14,62,100,5),
        send(14,21,64,0,1), send(15,26,1,0,1), send(16,62,4040100), send(17,26,2,0,1),
        send(18,62,100,5), send(18,26,1,0,1), send(19,62,100), send(20,29,1,0,1),
        send(21,62,100,5), send(21,26,1,5,1)])
    states = {r['state']['sequence']: r['state'] for r in rows if not r['result']}
    for n in (6,9,12,16,19):
        assert states[n]['steering']['stick']!=ZERO and states[n]['rate']==1
    for n in (7,8,10,11,13,14,17,20):
        assert states[n]['steering']['stick']==ZERO
    assert states[7]['paused'] and states[10]['role']==2
    assert states[13]['steering']['mode']=='drift'
    assert states[17]['steering']['mode']=='track'
    assert states[20]['steering']['mode']=='retro' and states[20]['home']['armed']
    print('Pilot, phase, legacy stick, trim, pause, role, power, tracking and deboost interlocks passed.')
    return rows


def restore(exe, rows, stats):
    moving = rows[-4]
    replay = run(exe, ['restore '+moving['save'], RELEASE, 'advance 176756 0', END,
                       'seek 176636', 'live'])
    equivalent(replay[0]['state'],moving['state'],stats)
    equivalent(replay[1:4],rows[-3:],stats)
    equivalent(replay[-2]['state'],rows[-6]['state'],stats)
    equivalent(replay[-1]['state'],rows[-1]['state'],stats)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--native',type=Path,default=PILOT)
    parser.add_argument('--peer',action='store_true')
    args = parser.parse_args()
    stats = {}
    trials = fly(args.native)
    guards = interlocks(args.native)
    restore(args.native,trials[-1],stats)
    if args.peer:
        peers = fly(WASM)
        equivalent(trials,peers,stats)
        equivalent(guards,interlocks(WASM),stats)
        restore(WASM,trials[-1],stats)
        restore(args.native,peers[-1],stats)
        print('Cross-loaded native and WebAssembly at full diagonal input',stats)
