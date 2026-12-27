"""Exercise a launch through the forecast, return and flotation.

The default run follows the whole nominal coast. --control uses an early
manual burn over remote water. Optional files include a seekable command save.
"""
from pathlib import Path
from datetime import datetime, timezone
import argparse
import json
import math
import subprocess

from portable import PILOT, equivalent
from return_window import ORBIT, INTENT, CONSENT, EPOCH, review, sunlight
from water_return import open_water
from splash import measure

STAGES = ['orbit-certified','return-armed','deboost-start','deboost-cutoff',
          'service-release','crew-independent','entry-interface','plasma-loss','plasma-clear',
          'cover-mortars','apex-away','drogue-mortars','pilot-mortars','main-descent',
          'splashdown','water-cutaway','primary-command','primary-inflation','upright']


def check_stages(events, state, exercise):
    # Balance is measured from heel and angular speed, independently of
    # the gas timer. Pin each replay's actual order and both physical gates.
    stages = STAGES if exercise else STAGES[:-2]+['upright', 'primary-inflation']
    actual = [e['kind'] for e in events if e['kind'] in STAGES]
    assert actual == stages, (actual, stages)
    timed = {e['kind']: e for e in events if e['kind'] in STAGES}
    sea = state['sea']
    for key, source in (('touch', 'splashdown'), ('primary', 'primary-command'),
                        ('primaryEnd', 'primary-inflation'), ('upright', 'upright')):
        assert sea[key] == timed[source]['tick'], (key, sea[key], timed[source])
    assert int(sea['primary']) == int(sea['touch']) + 40
    assert int(sea['primaryEnd']) == int(sea['primary']) + 100
    assert int(sea['upright']) >= int(sea['touch']) + 99
    assert 0 <= timed['upright']['value'] <= 20 and timed['primary-inflation']['value'] == 3
    assert 'upright-lost' not in [e['kind'] for e in events]


def invoke(program, commands):
    cmd = ['node',Path(__file__).with_name('worker.mjs'),program] if program.suffix=='.mjs' else [program]
    raw = subprocess.check_output(cmd, input='\n'.join(commands)+'\n', text=True, timeout=480)
    rows = [json.loads(line) for line in raw.splitlines()]
    assert len(rows)==len(commands)
    for text,row in zip(commands,rows):
        assert row['result']==0,(text[:40],row['message'],row['state']['phase'])
    return rows


def miss(plan, hit, radius):
    point = plan['nominalLanding']
    dlat,dlon = (math.radians(hit[k]-point[k]) for k in ('latitude','longitude'))
    co = math.cos(math.radians(point['latitude']))*math.cos(math.radians(hit['latitude']))
    distance = 2*radius*math.asin(math.sqrt(math.sin(dlat/2)**2+co*math.sin(dlon/2)**2))
    return distance, hit['world']-int(plan['at'])/20-point['afterBurn']


def flight(exe, control, restore, output):
    if control:
        commands = open_water.copy()
        end = 247000
    else:
        # Discover the best opportunity from the actual certified state. These
        # bounds are then used for observations only. No state is transplanted.
        header = ORBIT + [INTENT, CONSENT]
        w = review(invoke(exe,header)[-1]['state'])
        due = int(w['plan']['at'])
        prep = int(w['prepare'])
        times = [prep-1800,prep-600,prep-1,prep,prep+61,due-201,due-200,due-1,due]
        commands = header + [f'advance {t} 0' for t in times]
        end = round(20*(w['when']+60))
    commands.extend([f'advance {end} 0','save'])
    rows = invoke(exe,commands)
    events = [event for row in rows for event in row['events']]
    final = rows[-1]['state']
    assert final['tick']==str(end) and final['phase']=='afloat',(final['tick'],final['phase'],events[-6:])
    measure(final)
    s = final['sea']
    home = final['home']
    hit = s['strike']
    assert s['upright'] and s['water']['floats'][2]['fill']==1.
    assert final['habitat']['powered'] and 0<final['habitat']['cabinJ']
    assert final['habitat']['massResidualKg']<1e-6 and abs(final['habitat']['energyResidualJ'])<.1
    check_stages(events, final, control)
    assert not [e for e in events if e['kind'] in ('command-rejected','cabin-alarm')]
    live_distance,live_delta = miss(home['plan'],hit,final['radius'])
    assert live_distance<3000. and abs(live_delta)<8.
    at = datetime.fromtimestamp(EPOCH + hit['world'], timezone.utc)
    duration = hit['world']-int(final['releaseTick'])/20
    elapsed = hit['world']-int(home['start'])/20
    coast = hit['world']-int(home['stop'])/20
    controls = (int(final['rig']['start'])-int(home['split']))/20
    sun = sunlight(hit['latitude'],hit['longitude'],hit['world'])
    print(f"{s['touch']} at {at.isoformat()}, MET {duration/3600:.4f} h. "
          f"{hit['latitude']:.5f} N {hit['longitude']:.5f} E, Sun {sun:+.2f}°.")
    print(f"Since ignition {elapsed/60:.2f} min, cutoff {coast/60:.2f} min. "
          f"CM alone to cover {controls:.2f} s. Final forecast {live_distance:.1f} m and {live_delta:+.3f} s.")
    if not control:
        assert abs(duration-259200)<7200.
        assert [int(r['state']['tick']) for r in rows[-11:-2]]==times
        assert [r['state']['rate'] for r in rows[-11:-2]]==[100,1,1,1,10,10,1,1,1]
        assert home['window']['fired']==str(due)==home['start'] and int(home['prepared'])==prep
        assert not home['window']['pending'] and home['window']['plan']==w['plan']
        assert [e['kind'] for e in events if e['kind'].startswith('window-')]==[
            'window-nominal','window-approved','window-approach','window-executed']
        distance,delta = miss(w['plan'],hit,final['radius'])
        print(f"Forecast made on certification day missed by {distance:.1f} m and {delta:+.3f} s.")
        assert distance<10000 and abs(delta)<12 and abs(sun-w['sunDeg'])<.6
    if output:
        output.mkdir(parents=True,exist_ok=True)
        label = ('manual' if control else 'scheduled')+('-wasm' if exe.suffix=='.mjs' else '-native')
        (output/(label+'.json')).write_text(json.dumps(dict(state=final,events=events),indent=2)+'\n')
        (output/(label+'.sitara')).write_text(rows[-1]['save'])
    if restore:
        restored = invoke(exe,['restore '+rows[-1]['save'],'save'])
        assert restored[0]['state']==final and restored[1]['save']==rows[-1]['save']
        print('New process reproduced the afloat snapshot and save.')
    return rows


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--native',type=Path,default=PILOT)
    parser.add_argument('--wasm',type=Path)
    parser.add_argument('--control',action='store_true')
    parser.add_argument('--restore',action='store_true')
    parser.add_argument('--output',type=Path)
    args=parser.parse_args()
    native=flight(args.native,args.control,args.restore,args.output)
    if args.wasm:
        browser=flight(args.wasm,args.control,args.restore,args.output)
        equivalent(native,browser,{})
        print('Homeward observations and events matched both pilots.')
