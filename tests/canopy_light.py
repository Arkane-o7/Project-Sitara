"""Repeat ISRO G34 lens diagnostics and inspect a separate launch foreground.

Use the browser test output folders together with optional original M4-P20 and
P21 photos for inspection only. All cutoffs are visual regression limits in
display code values, never calibrated irradiance or species classifications.
"""
import argparse
from pathlib import Path
import json

import numpy as np
from PIL import Image,ImageOps


def frame(path):
    with Image.open(path) as im:
        return np.asarray(ImageOps.fit(im.convert('RGB'), (1280,720),
                         method=Image.Resampling.LANCZOS),dtype=float)


def metrics(patch):
    r,g,b=patch.transpose(2,0,1)
    light=.2126*r+.7152*g+.0722*b
    green=(g-r>np.maximum(1.4,r*.025))&(g>.967*b)
    return np.array([*np.percentile(light,[10,50,95]),
                     *np.percentile(g-(r+b)*.5,[50,95]),100*green.mean()])


def verge(patch,i):
    # Same samples as tests/survey.py, including the three-pixel stride.
    top,bottom=(270,400) if i==9 else (356,432)
    return metrics(patch[top:bottom:3,26:340:3])


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--photos',nargs=2,type=Path)
    parser.add_argument('--baseline',type=Path)
    parser.add_argument('--holdout',type=Path,help='G15 m625, a separate low angle')
    args=parser.parse_args()
    print('10/50/95 luma, 50/95 green excess, green share %')
    if args.photos:
        for i,path in enumerate(args.photos,9):
            print('G34',i+11,verge(frame(path),i).round(2))
    def corners(name,p):
        # The held-out image also contains towers and shrubs. Report the
        # illuminated-sky boundary without inferring missing tree positions.
        def dark(w):
            r,g,b=w.transpose(2,0,1)
            return round(float(100*np.mean(.2126*r+.7152*g+.0722*b<77)),1)
        print(name,'lower corner area below luma 77 (%)',
              dark(p[552:708,:176]),dark(p[552:708,-176:]))
    if args.holdout:
        corners('G15 m625',frame(args.holdout))
    failures=[]
    history=None
    for tag in ('gl','gpu'):
        path=args.folder/tag
        run=json.loads((path/'light.json').read_text())
        if history is None:
            history=run
        assert run==history and len(run)==8
        if args.baseline:
            assert run==json.loads((args.baseline/tag/'light.json').read_text())
        corners(tag,frame(path/'survey-14.png'))
        def check(ok,message):
            if not ok:
                failures.append(tag+' '+message)
        launch=frame(path/'piloted.png')
        far=metrics(launch[325:520,970:1265])
        print(tag,'pilot',far.round(2))
        check(far[4]<=12,'bright green clusters outside the pad lights')
        check(8<far[2]<31,'lost foreground relief or blown-out treetops')
        for i in [9,10]:
            dawn=verge(frame(path/f'survey-{i:02}.png'),i)
            day=verge(frame(path/f'survey-{i+3}.png'),i)
            print(tag,i,'day',day.round(2),'dawn',dawn.round(2))
            check(day[5]>(52 if i==9 else 32),'lost daylight stands')
            check(day[1]-dawn[1]>15 and dawn[1]>3,'lost day or predawn separation')
            if i==9:
                check(40<day[1]<80 and 11<day[4]<27,'elevated woodland drift')
            else:
                check(day[4]<23 and 21<day[1]<56,'saturated lower branches')
                check(dawn[4]<14,'excess green from behind masts')
    assert not failures,failures


if __name__=='__main__':
    main()
