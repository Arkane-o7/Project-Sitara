"""Compare bounds from Unreal's actual procedural buffers to original GLB vertices."""
import re
import sys
from pathlib import Path
from profile import read,bounds
from parity import vector,ROOT


def compare(path):
    log=path.read_text(errors='replace')
    assert ': Error:' not in log and 'SITARA proof complete' in log,path
    packs=re.findall(r'SITARA pack=([\w-]+) sections=(\d+) triangles=(\d+)',log)
    assert len(packs)==4 and {n.removesuffix('-low') for n,_,_ in packs}=={'vehicle','pad','rig','recovery'}
    measured={}
    matches=re.findall(r'SITARA extent part=(\S+) surface=(\S+) min=(.*) max=(.*)',log)
    assert len(matches)==sum(int(count) for _,count,_ in packs)
    for part,layer,lo,hi in matches:
        measured.setdefault((part,layer),[]).extend((vector(lo),vector(hi)))
    expected={}
    for name,_,_ in packs:
        expected.update(read(ROOT/'build/assets'/(name+'.glb')))
    assert measured.keys()==expected.keys(),measured.keys() ^ expected.keys()
    worst=(0.,None)
    for key in expected:
        target,actual=bounds(expected[key]),bounds(measured[key])
        for e,a in zip(target,actual):
            difference=max(abs(i-j) for i,j in zip(a,e))
            if difference>worst[0]:
                worst=(difference,key)
    assert worst[0]<.0001,worst
    print(path.parent.name,len(matches),'sections',len(measured),'surfaces, largest extent residual',worst,'m')


if __name__=='__main__':
    for path in sys.argv[1:]:
        compare(Path(path))
