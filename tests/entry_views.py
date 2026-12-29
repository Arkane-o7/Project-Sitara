"""Independent observations of the same night return in two clients."""
from pathlib import Path
import argparse
import json
from PIL import Image
from portable import equivalent

# The HUD and frame edges fall outside the observation area.
def warm(path):
    with Image.open(path) as shot:
        pixels=shot.convert('RGB').resize((320,180),Image.Resampling.BOX)
        return sum(1 for r,g,b in pixels.crop((48,20,272,160)).getdata()
                   if r>104 and r>1.12*g and r>1.45*b)


def check(browser,desktop,low):
    runs=('gl' if low else 'gpu')
    results=[]
    errors={}
    for i,name in ((0,'interface'),(1,'loss'),(3,'peak'),(4,'fall'),(5,'slow'),(6,'cool')):
        a=browser/f'{runs}-{name}'
        b=desktop/f'reentry-{i:02}'
        web=json.loads(a.with_suffix('.json').read_text())
        ue=json.loads(b.with_suffix('.json').read_text())
        for key in ('tick','phase','r','v','q','relative','world','sun','entry'):
            equivalent(web['state'][key],ue['state'][key],errors,key)
        for key in ('gas','skin','vertices'):
            equivalent(web['light'][key],ue[key],errors,key)
        values=[warm(p.with_suffix('.png')) for p in (a,b)]
        results.append(values)
        print(name,web['state']['tick'],*values)
    for group in zip(*results):
        cold,loss,peak,fall,slow,cool=group
        assert peak>cold+240 and peak>cool+240,group
        assert loss<peak and slow<peak and fall>cool+240,group
    print(runs,'six shared states and both visible heat cycles passed, trajectory differences',errors)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('browser',type=Path)
    parser.add_argument('desktop',type=Path)
    parser.add_argument('--low',action='store_true')
    args=parser.parse_args()
    check(args.browser,args.desktop,args.low)
