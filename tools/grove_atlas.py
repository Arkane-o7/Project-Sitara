"""Original branch geometry. Project each stand from the side and from overhead.

All three channels are linear data. Red is coverage, green relative irradiance,
blue the woody fraction. Texture coordinates use the upper left as origin.
"""
import math
from pathlib import Path
import random
from PIL import Image, ImageDraw

TILE=256
AA=3


def topology(shape):
    """Sideways, depth, up, in units of one stand's width, width, height."""
    rng=random.Random(53018+shape)
    wood=[]
    sprays=[]
    scrub=shape==3
    for tree,(x,y,top) in enumerate([
        (-.025,-.08,.889),(-.26,.13,.72),(.246,.09,.764),(.066,.235,.57)
    ]):
        if shape==2 and tree>2:
            continue
        base=(x,y,-.04)
        lean=rng.uniform(-.052,.052)
        prev=base
        var=shape if tree==0 or scrub else rng.choice((0,1,2))
        open_branch=var==2
        for k in range(17):
            t=(k+1+rng.uniform(-.25,.02))/17
            stem=(x+lean*t+.008*math.sin(4*t), y+.012*math.sin(t*6),top*t)
            wood.append((prev,stem,(.011 if not scrub else .017)*(1.13-t)))
            prev=stem
            if t<(.07 if scrub else .36 if open_branch else .18):
                continue
            # Casuarina-like taper, spreading broad crowns and low scrub.
            axis=.82 if open_branch else .6
            reach=(.19 if tree else .275)*(1 if var!=1 else .88)
            if var==1:
                spread=reach*(1.14-.92*t)
            else:
                spread=reach*math.sqrt(max(.04,1-((t-axis)/(.78 if scrub else .61))**2))
            count=4 if var!=2 else 3
            for j in range(count):
                az=(k*2.39996+j*math.tau/count)+rng.uniform(-.64,.64)
                radius=spread*rng.uniform(.16,1.)*min(1.,math.sqrt(4.8*(1.04-t)))
                step=(radius*math.cos(az),radius*math.sin(az))
                end=(stem[0]+step[0],stem[1]+step[1],stem[2]+rng.uniform(-.022,.02)+(1.-t)*rng.uniform(.08,.21)*top)
                wood.append((stem,end,rng.uniform(.0018,.0048)))
                for q in range(3):
                    angle=az+rng.uniform(-1.4,1.4)
                    length=rng.uniform(.031,.085)
                    to=(end[0]+length*math.cos(angle),end[1]+length*math.sin(angle),
                        end[2]+rng.uniform(-.035,.086)*top)
                    wood.append((end,to,.0017))
                    light=rng.uniform(.66,1.16)*(.44+.58*to[2])*(1+.51*to[0])
                    sprays.append((to,angle,light,var))
    leaves=[]
    for tip,angle,illum,var in sprays:
        for strand in range(11 if var!=1 else 16):
            a=angle+rng.uniform(-2.45,2.45)
            r=rng.uniform(.006,.064)
            drop=rng.uniform(.008,.075) if var in (0,1) else rng.uniform(-.026,.045)
            end=(tip[0]+r*math.cos(a),tip[1]+r*math.sin(a),tip[2]-drop)
            radius=rng.uniform(.0025,.0066)*(1.3 if var in (2,3) else .89)
            leaves.append((tip,end,radius,illum*rng.uniform(.72,1.15)))
    # Fit the grown shape inside the footprint, with a gutter for mip filtering.
    span=max(abs(p[axis]) for a,b,*_ in leaves for p in (a,b) for axis in (0,1))
    high=max(p[2] for a,b,*_ in leaves for p in (a,b))
    def scale(p):
        return .472*p[0]/span,.472*p[1]/span,p[2]*.96/high
    return [(scale(a),scale(b),r,.42+b[2]*.41,1.) for a,b,r in wood] + [
        (scale(a),scale(b),w,l,0.) for a,b,w,l in leaves]


def projection(parts,top):
    n=TILE*AA
    plate=Image.new('RGB',(n,n))
    draw=ImageDraw.Draw(plate)
    def project(p):
        return ((p[0]+.5)*n,((p[1]+.5) if top else 1.-p[2])*n)
    axis=2 if top else 1
    for a,b,r,light,bark in sorted(parts,key=lambda v:v[1][axis]):
        colour=(255,max(12,min(255,round(light*225))),round(bark*255))
        draw.line([project(a),project(b)],fill=colour,width=max(1,round(2*n*r)))
    # The footprint of a leaf is at least one pixel on the finest mip.
    return plate.resize((TILE,TILE),Image.Resampling.LANCZOS)


def bake(folder):
    img=Image.new('RGB',(4*TILE,2*TILE))
    for kind in range(4):
        parts=topology(kind)
        for overhead in (0,1):
            img.paste(projection(parts,overhead),(kind*TILE,overhead*TILE))
    out=Path(folder)/'T_Grove.png'
    img.save(out)
    print(out.name,img.size,out.stat().st_size,'bytes')


if __name__=='__main__':
    import sys
    from quiet import defer_heavy_job
    defer_heavy_job()
    bake(sys.argv[1])
