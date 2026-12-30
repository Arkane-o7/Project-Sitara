"""Compare actual released landing predictions with original SLDEM samples."""
from pathlib import Path
import hashlib
import math
import json
import struct
import subprocess
from descent import LANDER


def check():
    source=Path('assets/cache/SLDEM2015_512_30S_00S_270_315_rows3168-3679.img')
    raw=source.read_bytes()
    assert hashlib.sha256(raw).hexdigest()=='0c7557f60b933d916316e039d97db6dbeabe1fa67f6b77f5c4d4d578e254d25d'
    def sample(x,y):
        return struct.unpack_from('<f',raw,4*((y-3168)*23040+x))[0]*1000
    def ground(lon,lat):
        u=(lon+90)*512-.5
        v=-lat*512-.5
        return sum(sample(i,j)*(1-abs(u-i))*(1-abs(v-j))
                   for i in [int(u),int(u)+1] for j in [int(v),int(v)+1])
    with subprocess.Popen(['build/native/pilot'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as p:
        def send(command):
            p.stdin.write('shop '+command+'\n')
            p.stdin.flush()
            r=json.loads(p.stdout.readline())
            assert not r['result'],r['message']
            return r
        for cmd in (LANDER,'clock 40800','go','step 14000'):
            send(cmd)
        c=send('course 200 0 0')['course']
        for cmd in (c['command'],'burn','sail '+str(c['ticks']),'brake 0','burn'):
            initial=send(cmd)['state']
        sites=[]
        for target in (22,27,28,29,30,31,32,33,40,45):
            r=send('checkdown '+str(target))
            assert r['state']==initial
            d=r['preview']['landing']
            if -57.97<d['longitude']< -57.03:
                source_height=ground(d['longitude'],d['latitude'])
                err=abs(d['ground']-source_height)
                print(target,'km, independent elevation %.3f m residual %.5f m'%(source_height,err))
                assert err<=.05
            # Target 32 is on a measured slope over the published limit.
            # Verify the derivative independently from float samples.
            if target==32:
                lon,lat=d['longitude'],d['latitude']
                dx=.001/math.cos(math.radians(lat))
                axis1=ground(lon+dx,lat)-ground(lon-dx,lat)
                axis2=ground(lon,lat+.001)-ground(lon,lat-.001)
                angle=math.degrees(math.atan2(math.hypot(axis1,axis2),math.radians(.002)*1737400))
                print('Unsafe profile. Original slope',angle,'core',d['slope'])
                assert angle>12 and abs(angle-d['slope'])<.1
                assert d['mode']=='crashed' and abs(d['vertical'])<2 and d['speed']<.5
            else:
                assert d['mode']=='landed'
            sites.append(d)
        assert sites[0]['longitude']>sites[-1]['longitude']+2
        assert sites[0]['fuel']>sites[-1]['fuel']+15
        assert max(d['slope'] for d in sites)>5
        print('Target shift %.3f km along longitude at mean latitude'%
              (math.radians(sites[0]['longitude']-sites[-1]['longitude'])*1737.4*math.cos(math.radians(-6.7))))
        p.stdin.close()
    assert p.returncode==0


if __name__=='__main__':
    check()
