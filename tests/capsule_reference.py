"""Independent Sagar checks. Requires scipy and numpy, never used at runtime."""
import argparse
import json
import math
import subprocess
from capsule import SAGAR
from entry_reference import verify, atmosphere
from return_reference import read_pack


def compare(exe):
    with subprocess.Popen([exe],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as p:
        def send(line):
            p.stdin.write('shop '+line+'\n')
            p.stdin.flush()
            response=json.loads(p.stdout.readline())
            assert response['result']==0, response['message']
            return response['state']
        for command in (SAGAR,'clock 7200','go','step 14000','home 45 95 0','burn','separate'):
            send(command)
        s=send('nextentry')
        assert s['capsule']['mode']=='entry' and 119900<s['height']<=120000
        track=[]
        limit=read_pack('entry')['heat_limit']
        # Transform the capsule's remaining fraction to integrated SI energy.
        while s['height']>10500:
            s['entry']={'energyJm2':(1-s['capsule']['shield'])*limit}
            track.append(s)
            s=send('step 200')
        verify(track)
        while s['phase']=='flying':
            s=send('nextentry')
        assert s['phase']=='recovered'
        # Independent low-speed balance against the nominal reference area.
        pack=read_pack('parachutes')
        rho=atmosphere(s['height'])[0]
        body=math.pi*1.75**2*read_pack('entry')['cm_cd'][0]
        chutes=3*math.pi*(pack['chute_size'][3]/2)**2*pack['chute_cd'][3]
        suspended_mass=s['mass']+3*pack['chute_mass'][3]
        terminal=math.sqrt(2*9.80665*suspended_mass/((body+chutes)*rho))
        print('Still-air terminal',terminal,'observed',-s['capsule']['contactVertical'],'m/s')
        assert abs(terminal+s['capsule']['contactVertical'])<.06
        p.stdin.close()
    assert p.returncode==0


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--native',default='build/native/pilot')
    compare(parser.parse_args().native)
