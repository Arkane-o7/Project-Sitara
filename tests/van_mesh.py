"""Measure exported van geometry, in metres at its assembly pose."""
import json
from math import dist,hypot
from pathlib import Path
import sys
from profile import bounds,read


def validate(folder):
    info={p['id']:p for p in json.loads((folder/'recovery.json').read_text())['parts']}
    assert 'REC.Van' in info,'Missing crew van'
    body=info['REC.Van']
    for tier in ('','-low'):
        rows=read(folder/('recovery'+tier+'.glb'))
        def group(part,key):
            return rows['REC.'+part,key]
        def all_layers(part):
            return [v for (name,_),vs in rows.items() if name=='REC.'+part for v in vs]
        hull=all_layers('Van')+all_layers('Slide')
        x,y,z=bounds(hull)
        print(tier or 'high','mirror width, length, top, floor',round(x[1]-x[0],4),
              round(y[1]-y[0],4),round(z[1],4),round(bounds(group('Van','floor'))[2][1],4))
        assert abs(y[0]+1.037)<.004 and abs(y[1]-4.421)<.004,y
        assert abs(z[1]-2.670)<.004 and .175<z[0]<.20,z
        assert abs(x[0]+1.1275)<.006 and abs(x[1]-1.1275)<.006,x
        assert abs(bounds(group('Van','floor'))[2][1]-.495)<.002
        shell=bounds(group('Van','skin'))
        assert abs(shell[0][0]+.9525)<.002 and abs(shell[0][1]-.9525)<.002,shell
        assert all(group('Van',s) for s in ['seat','glazing','pilot','front','roof','rear','trim'])
        # The dashboard must fit under the sloped outer bonnet. The
        # straight chord through the flank is the lower envelope.
        dash=[(y,z) for x,y,z in group('Van','trim') if y>3.3 and z>.98 and abs(x)<.89]
        worst=min((1.273-(y-3.723)*.818-z for y,z in dash))
        assert worst>.012,('exposed dashboard',worst)
        assert len(group('Slide','glazing'))>=4
        assert min(z for x,y,z in group('Van','roof') if .4<y<2.4 and abs(x)<.4)>2.395
        for i,(x,y) in enumerate([(-.46,.52),(.46,.52),(.46,1.66)],1):
            assert dist(body['sockets']['hip'+str(i)],(x,y,.935))<1e-6
        for idx,key in enumerate(('LR','RR','LF','RF')):
            name='Wheel'+key
            x,y,z=info['REC.'+name]['pivot_enu']
            assert dist((x,y,z),(.797 if idx%2 else -.797,3.488 if idx>=2 else 0.,.345))<1e-5
            tyre=group(name,'tyre')
            assert max(abs(hypot(v-y,w-z)-.345) for _,v,w in tyre if hypot(v-y,w-z)>.344)<.0011
            bx,by,bz=bounds(tyre)
            assert abs(bx[1]-bx[0]-.195)<.001 and abs(bz[0])<.001 and abs(bz[1]-.69)<.001
            assert abs(by[1]-by[0]-.69)<.001
            assert len(group(name,'rim'))>60
        print(tier or 'high',len(hull),'body vertices, four hubs and seats located')


if __name__=='__main__':
    validate(Path(sys.argv[1]))
