"""Physical landmarks on the optional seated test rig, in metres."""
import sys,json
from pathlib import Path
from profile import read,bounds
out=Path(sys.argv[1]) if len(sys.argv)>1 else Path('build/assets')
parts={p['id']:p for p in json.loads((out/'recovery.json').read_bytes())['parts']}
assert 'REC.Fitting' in parts,'Missing fitting room'
for quality in ('','-low'):
    data=read(out/('recovery'+quality+'.glb'))
    def limits(k,l):return bounds(data['REC.'+k,l])
    assert abs(limits('Fitting','floor')[2][1])<.001
    for i in range(1,4):
        x=(i-2)*2.40
        key='Rig'+str(i)
        assert parts['REC.'+key]['sockets']['hip']==[x,-.118,.486]
        for side in ['L','R']:
            assert 'REC.Upper'+side+str(i) in parts
        stand=limits(key,'stand')
        assert abs(stand[2][0])<.001 and .69<stand[2][1]<.99,stand
        assert .70<stand[0][1]-stand[0][0]<.90,stand
        assert 1.14<stand[1][1]-stand[1][0]<1.44,stand
        assert limits(key,'shell')[2][0]>.138
        pointer=limits('Dial'+str(i),'needle')
        assert pointer[2][1]-pointer[2][0]>.062
        assert 'REC.Liner'+str(i) in parts
        assert 'REC.Blind'+str(i) in parts
    print(quality or 'high','floor, three seat frames, garment layers and dials')
