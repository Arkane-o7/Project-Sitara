"""Audit a camera-only fit to the G109 aerial oblique.

Manual pixel landmarks on a 392 x 533 crop of the 1000 px preview. Fit
physical limits only. Never change a model point for the camera. The
ship's trim and lateral offsets are both estimates. The silhouette
provides a visual check, not a substitute for the class dimensions.
"""
from math import atan, degrees, sqrt
from pathlib import Path
import sys
import numpy as np
from scipy.optimize import least_squares

ROOT=Path(__file__).resolve().parents[1]
ART=ROOT/'artifacts'
CENTER=np.array([196.,266.5])
# Controls at the stern, stem and the broad shoulders of the deck.
CALIBRATION=[
    ((12.8,.2,8.6),(121,51)),((-12.8,.2,8.6),(230,46)),
    ((0,173.74,12.98),(269,489)),
    ((12.74,103,8.68),(153,249)),((-12.74,103,8.68),(288,235)),
]
ORIGINAL={
    "aft cross":((0,16.2,8.724),(178,73)),
    "forward cross":((0,56.8,8.724),(195,139)),
    "aft starboard corner":((10.44,1.736,8.724),(135,52)),
    "aft port corner":((-10.44,1.736,8.724),(210,49)),
    "end starboard":((10.44,76.72,8.724),(152,175)),
    "end port":((-10.44,76.72,8.724),(241,165)),
    "crane":((6.341,76.85,23.487),(167,165)),
    "bridge front":((0,118.4,23.27),(244,324)),
    "foredeck":((0,132.,10.54),(255,394)),
}

CURRENT={
    'aft cross':(0,15.1,7.354), 'forward cross':(0,54.2,7.354),
    'aft starboard corner':(9.81,1.736,7.354), 'aft port corner':(-9.81,1.736,7.354),
    'end starboard':(9.81,71.72,7.354), 'end port':(-9.81,71.72,7.354),
    'crane':(7.218,94.85,21.0735), 'bridge front':(0,148.69,21.59),
    'foredeck':(0,154,11.65),
}
original='--first' in sys.argv
HOLDOUT={k:(v if original else CURRENT[k],pixel) for k,(v,pixel) in ORIGINAL.items()}


def normal(v):
    return v/np.linalg.norm(v)


def project(values,points,describe=False):
    x,y,z,aim_x,aim_y,focus=values
    eye=np.array([x,y,z])
    aim=np.array([aim_x,aim_y,9.])
    forward=normal(aim-eye)
    right=normal(np.cross(forward,[0.,0.,1.]))
    up=normal(np.cross(right,forward))
    delta=np.asarray(points)-eye
    if describe:
        print('Survey eye, aim, vertical angle in degrees',eye.round(4),aim.round(4),
              round(degrees(2*atan(CENTER[1]/focus)),6))
    xy=delta@np.array([right,-up]).T
    return CENTER+focus*xy/(delta@forward)[:,None]


def fit():
    points,pixels=map(np.asarray,zip(*CALIBRATION))
    errors=lambda p:(project(p,points)-pixels).ravel()
    initial=[45.,440.,170.,4.,106.,1900.]
    sol=least_squares(errors,initial,bounds=([-80.,205.,60.,-27.,46.,540.],
                                            [230.,2400.,1100.,35.,141.,11000.]))
    return sol.x


def main():
    camera=fit()
    model,readings=map(np.asarray,zip(*HOLDOUT.values()))
    projection=project(camera,model,True)
    errors=np.linalg.norm(projection-readings,axis=1)
    for key,xy,error in zip(HOLDOUT,projection,errors):
        print(key,xy.round(2),round(error,2),'px')
    print('Median, maximum error as % of projected length',
          (np.array([np.median(errors),np.max(errors)])*100/sqrt(440**2+94**2)).round(2))
    local=ART/'reference/ship/5.jpg'
    shot=ART/('verify/ship-v2' if original else 'rescue/web')/'gpu-aerial.png'
    if not local.exists() or not shot.exists():return
    from PIL import Image,ImageDraw
    ref=Image.open(local).convert('RGB').crop((451,134,843,667))
    assert ref.size==tuple((2*CENTER).astype(int)),ref.size
    raw=Image.open(shot).convert('RGB')
    w=round(raw.height*ref.width/ref.height)
    left=(raw.width-w)//2
    view=raw.crop((left,0,left+w,raw.height)).resize(ref.size,Image.Resampling.LANCZOS)
    overlay=Image.blend(ref,view,.47)
    draw=ImageDraw.Draw(overlay)
    for a,b in zip(readings,projection):
        draw.line([tuple(a),tuple(b)],fill='#ff9a33',width=2)
        for pt,colour in ((a,'#42ffdb'),(b,'#ff543d')):
            draw.ellipse([tuple(pt-2),tuple(pt+2)],fill=colour)
    out=Image.new('RGB',(ref.width*3,ref.height))
    for i,s in enumerate((ref,view,overlay)):out.paste(s,(ref.width*i,0))
    folder=ART/'rescue/comparison'
    folder.mkdir(exist_ok=True,parents=True)
    out.save(folder/('G109-first.jpg' if original else 'G109.jpg'),quality=95)
    if original:return
    # Independent angle, port quarter with the gate fully up. Align
    # the two upper gate corners by a uniform scale and translation.
    second=ART/'reference/ship/2.jpg'
    view=shot.with_name('gpu-quarter.png')
    if not second.exists() or not view.exists():return
    ref=Image.open(second).convert('RGB').crop((396,402,791,613))
    factor=(326-135)/(985-451)
    rendered=Image.open(view).convert('RGB')
    aligned=rendered.transform(ref.size,Image.Transform.AFFINE,
        (1/factor,0,451-135/factor,0,1/factor,352-92/factor),resample=Image.Resampling.BICUBIC)
    print('G108 independent stern, px. Eye, deck lip, apparent waterline')
    for refpoint,estimate in [((115,78),(413,335)),((327,80),(1014,332)),
                              ((227,46),(716,205)),((225,158),(721,472))]:
        pos=np.array((135,92))+(np.array(estimate)-[451,352])*factor
        print(refpoint,'delta',np.round(pos-refpoint,2))
    triptych=Image.new('RGB',(ref.width*3,ref.height))
    for i,img in enumerate((ref,aligned,Image.blend(ref,aligned,.49))):
        triptych.paste(img,(ref.width*i,0))
    triptych.save(folder/'G108.jpg',quality=95)


if __name__=='__main__':
    main()
