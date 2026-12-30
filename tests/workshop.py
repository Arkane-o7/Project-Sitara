"""Exercise the player-built rocket as a client, independently of the renderer."""
import argparse
import json
import math
import subprocess
from pathlib import Path

SCOUT = 'build 0 2 2 1 2 100 2 1 100'
def programme(send):
    def shop(line, valid=True):
        reply = json.loads(send('shop ' + line))
        assert reply.get('type') == 'workshop', line
        assert (reply['result'] == 0) == valid, (line, reply['message'])
        return reply['state']

    shop('go', False)
    base = shop(SCOUT)
    assert base['phase'] == 'ready' and base['twr'] > 1
    assert base['fuel'] == [110000, 32000] and base['solids'] == 2
    assert base['mass'] == 9600 + 110000 + 4600 + 32000 + 2*(26360+203000) + base['payloadMass']
    assert 8500 < base['deltaV'] < 17000
    for bad in ('build 8 2 2 1 2 100 2 1 100','build 0 3 1 1 2 100','build 0 0 0',
                'build 0 0 1 1 -1 50','build 0 0 1 3 1 100','build 0 0 1 1 2 120',
                'build 0 0 7 1 2 100','build 0 2 1 1 2 100 garbage','go 1','stage','step -1'):
        assert shop(bad, False) == base, bad
    dawn = shop('clock 0')
    assert dawn['sun'] != base['sun'] and dawn['r'] != base['r']
    assert shop('clock 7200') == base
    over = shop('build 2 0 1 2 1 100')
    assert over['twr'] < 1 and shop('go', False) == over
    assert shop('build 0 0 1 1 1 100')['twr'] < 1
    light = shop('build 0 0 1 1 1 40')
    assert light['twr'] > 1
    expected = (1692000*194/110000)*math.log(light['mass']/(light['mass']-44000))
    assert math.isclose(light['deltaV'], expected, rel_tol=1e-11)
    shop('go')
    shop('helm 90 90 100 0 0')
    shop('roll -1')
    assert shop('step 100')['roll'] < -1
    shop('roll 0')
    hop = shop('step 200')
    assert hop['height'] > 300 and 0 < hop['fuel'][0] < 44000
    shop('helm 90 90 0 0 0')
    assert shop('step 20')['fuel'] == hop['fuel']
    crash = shop('step 4800')
    assert crash['phase'] == 'impact' and crash['maxHeight'] >= hop['height']
    assert shop('step 20', False) == crash
    shop(SCOUT)
    shop('go')
    shop('helm 90 90 0 0 0')
    burn = shop('step 200')
    assert burn['soundPath'][:4] == [0,0,0,0]
    assert len(burn['soundPath']) == 40*6 and burn['soundPath'][5] > 3000000
    assert burn['fuel'][0] == 110000 and burn['solidFuel'] < base['solidFuel']
    assert shop('stage',False) == burn
    burnt = shop('step 2500')
    assert burnt['solidFuel'] == 0 and burnt['solids'] == 2
    split = shop('stage')
    assert split['solids'] == 0 and len(split['debris']) == 2
    assert math.isclose(split['mass']+sum(p['mass'] for p in split['debris']), burnt['mass'])
    for i in range(3):
        momentum = split['mass']*split['v'][i]+sum(p['mass']*p['v'][i] for p in split['debris'])
        assert math.isclose(momentum,burnt['mass']*burnt['v'][i],rel_tol=1e-10)
    early = shop('stage')
    assert early['active'] == 1 and early['mass'] == split['mass'] - 119600
    assert len(early['debris']) == 3
    shop('helm 50 90 100 0 0')
    manual = shop('step 500')
    assert abs(manual['pitch']-50) < 2 and manual['fuel'][1] < 32000
    assert manual['v'] != early['v']
    assert shop('helm 50 90 101 0 1', False) == manual
    assert shop('helm 50 90 100 0 1 excess', False) == manual
    shop(SCOUT)
    shop('go')
    a = shop('step 2701')
    assert a['solids'] == 0 and a['active'] == 0
    # The 5 g throttle limit extends a full 194 s tank beyond T+200.
    limited = shop('step 1299')
    assert limited['active'] == 0 and 0 < limited['fuel'][0] < 7500
    b = shop('step 500')
    assert b['active'] == 1
    shop(SCOUT)
    shop('go')
    assert shop('step 4500') == b, 'Frame batching changed the flight'
    for _ in range(6):
        c = shop('step 2000')
        if c['phase'] != 'flying' or c['periapsis'] > 150000:
            break
    assert c['soundPath'] == []
    print('Scout', c['phase'], round(c['maxHeight']), 'm,', round(c['periapsis']), 'x',
          round(c['apoapsis']), 'm,', round(c['mass']), 'kg')
    assert c['phase'] == 'flying' and c['periapsis'] > 150000 and c['throttle'] == 0
    # Different vehicles with the same pilot have different outcomes.
    for design in ('build 2 2 2 1 2 100 2 2 100','build 3 4 2 1 3 100 2 3 100'):
        shop(design)
        shop('go')
        passenger = shop('step 11000')
        assert passenger['inserted'] and passenger['apoapsis'] != c['apoapsis']
    shop('build 1 0 1 1 2 72')
    shop('go')
    coast = shop('step 3600')
    assert coast['height'] > 100000 and coast['periapsis'] < 0
    lost = shop('step 10800')
    assert lost['phase'] == 'breakup' and lost['maxLoad'] > 12
    assert json.loads(send('read'))['result'] == 0, 'Rehearsal session was lost'


def compare(exercise):
    parser = argparse.ArgumentParser()
    parser.add_argument('--native', default='build/native/pilot')
    parser.add_argument('--wasm')
    args = parser.parse_args()
    commands = [[args.native]]
    if args.wasm:
        commands.append(['node', 'tests/worker.mjs', str(Path(args.wasm).resolve())])
    with subprocess.Popen(commands[0],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as p:
        transcript = []
        def request(line):
            p.stdin.write(line+'\n')
            p.stdin.flush()
            answer = p.stdout.readline()
            transcript.append((line,answer))
            return answer
        try:
            exercise(request)
        finally:
            p.stdin.close()
    assert p.returncode == 0
    if args.wasm:
        result = subprocess.run(commands[1],input=''.join(line+'\n' for line,_ in transcript),
                                check=True,text=True,capture_output=True)
        assert len(result.stdout.splitlines()) == len(transcript)
        for (line,expected),output in zip(transcript,result.stdout.splitlines()):
            assert json.loads(output) == json.loads(expected), line
        print('Native and worker agree on',len(transcript),'commands.')


if __name__ == '__main__':
    compare(programme)
