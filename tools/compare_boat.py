"""Compare two independent class analogues to browser captures.

Pixel readings at the sizes below. Equal aspect ratios within each image.
Only width and one vertical datum set the registration. Water, upper
contour and bow rise remain free. No image is needed for the arithmetic.
"""
from pathlib import Path
import math

ROOT=Path(__file__).resolve().parents[1]
ART=ROOT/'artifacts'
# The original untrimmed frame is kept in documentation/m2-boat-view.md.
# Frame, held-out feature, pixel y in reference and rendered frame.
# G105 is slightly off axis and loaded differently. G106 speed is unknown.
SIGHTS=(
    ('G105','idle-bow',(131,509,381),(493,836,387),[
        ('tube crown',345,345),('apparent waterline',439,460)]),
    ('G106','broadside',(47,720,332),(266,988,417),[
        ('forward rubbing strip',269,345),('top of bow',241,315),
        ('foremost operating console',214,288)]),
)


def review(name,view,target,source,features):
    x,right,y=target
    left,far,baseline=source
    scale=(right-x)/(far-left)
    residuals={key:y+scale*(second-baseline)-first for key,first,second in features}
    print(name,'px, positive down',{k:round(v,1) for k,v in residuals.items()})
    if view=='broadside':
        for length,rise in ((right-x,y-features[0][1]),(far-left,baseline-features[0][2])):
            print('Apparent strake slope, degrees',round(math.degrees(math.atan2(rise,length)),2))

    photo=ART/'reference/rhib'/('0.jpg' if view=='idle-bow' else '1.jpg')
    frame=ART/'rescue/web'/('gpu-'+view+'.png')
    if not (photo.is_file() and frame.is_file()):
        return
    from PIL import Image,ImageFilter,ImageOps
    a=Image.open(photo).convert('RGB')
    b=Image.open(frame).convert('RGB')
    assert a.size==(800,534) and b.size==(1280,720)
    aligned=b.transform(a.size,Image.Transform.AFFINE,
        (1/scale,0,left-x/scale,0,1/scale,baseline-y/scale),
        resample=Image.Resampling.BICUBIC)
    edges=ImageOps.grayscale(aligned).filter(ImageFilter.FIND_EDGES).point(lambda v:min(168,max(0,v-44)))
    tint=Image.new('RGB',a.size,(255,100,17))
    mix=Image.composite(tint,a,edges)
    triptych=Image.new('RGB',(3*a.width,a.height))
    for i,img in enumerate([a,aligned,mix]):
        triptych.paste(img,(a.width*i,0))
    out=ART/'rescue/comparison'
    out.mkdir(exist_ok=True,parents=True)
    triptych.save(out/(name+'.jpg'),quality=95)


if __name__=='__main__':
    for bench in SIGHTS:
        review(*bench)
