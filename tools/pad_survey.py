"""Optical check of SLP against LVM3 M4 and M6. See research/pad.md.
Optional analysis dependencies only: scipy, numpy. Never loads reference pixels.
"""
from pathlib import Path
import json
import sys
import numpy as np
from scipy.optimize import least_squares
from compare_pad import read, bounds, CAMERAS, SHELVES
from yard_path import BASE

DIMS={20:(1600,900),21:(1600,995),25:(1100,733),31:(1100,733)}
# Each fit uses the base and tip of a conventional LVM3, the four mast tips
# and ground intercepts when visible. Occluded targets are specifically masked.
CONTROL={
    20:[(813,674),(813,494),(559,100),(1074,100),(648,159),(977,159),
        (581,796),(1041,801),(658,621),(969,621)],
    21:[(793,576),(793,210),None,None,None,None,
        (259,735),(1342,740),(528,588),(1073,588)],
    25:[(530,644),(530,452),(326,16),(750,38),(390,273),(652,281),
        None,None,(360,685),(674,683)],
    31:[(522,652),(522,459),(319,23),(742,47),(383,280),(644,288),
        None,None,(351,693),(664,694)],
}
# Low oblique cuts off all leads. Include the upper landings of the rear
# towers as controls in that frame only. Never include them in its score.
REAR=[(523,76),(1073,70)]
TEST={
    20:[(577,598),(567,355),(1055,599),(1063,355),(655,485),(652,330),(969,485),(973,330)],
    21:[(236,231),None,(1356,224),None,(525,344),None,(1073,342),None],
    **SHELVES
}
# Independent apron landmarks. East and west one-storey equipment plinths,
# asphalt entries, and front, centre of lawn over the two different baselines.
APRON={
    20:[(720,750),(906,750),(694,750),(933,750),(814,788)],
    21:[(590,688),(994,689),(528,684),(1050,688),(786,725)],
    25:[(422,701),(649,700),None,None,(532,704)],
    31:[(414,708),(641,708),None,None,(526,713)],
}
START={20:(1100,259,102,.01,-.16,0,0),21:(1610,192,14,.01,-.04,0,0),**CAMERAS}

def project(xyz,cam,i):
    f,d,eye,az,el,roll,xeye=cam
    x,y,z=(np.asarray(xyz)-[xeye,-d,eye]).T
    x,y=x*np.cos(az)-y*np.sin(az),y*np.cos(az)+x*np.sin(az)
    z,y=z*np.cos(el)-y*np.sin(el),y*np.cos(el)+z*np.sin(el)
    x,z=x*np.cos(roll)-z*np.sin(roll),z*np.cos(roll)+x*np.sin(roll)
    return np.array(DIMS[i])/2+np.stack([x*f/y,-z*f/y],axis=-1)

def inverse(xy,cam,i,z=BASE):
    f,d,eye,az,el,roll,xeye=cam
    u,v=(np.asarray(xy)-np.array(DIMS[i])/2)/f
    u,v=u*np.cos(roll)-v*np.sin(roll),-u*np.sin(roll)-v*np.cos(roll)
    y=np.cos(el)-v*np.sin(el)
    k=(z-eye)/(np.sin(el)+v*np.cos(el))
    return np.array([xeye+k*(u*np.cos(az)+y*np.sin(az)),k*(y*np.cos(az)-u*np.sin(az))-d])

def fit(i,points):
    match=[(xyz,xy) for xyz,xy in zip(points,CONTROL[i]+(REAR if i==21 else [])) if xy]
    xyz,xy=map(np.array,zip(*match))
    # The near bases in both G15 frames sit behind trees. A line through
    # the lower chords constrains perspective independently from the two
    # scored landings above them. No guessed height on the lower chord.
    chords={25:[(250,560),(826,564)],31:[(244,568),(819,571)]}
    def error(cam):
        residual=(project(xyz,cam,i)-xy).flatten()
        if i not in chords:
            return residual
        rays=project(points,cam,i)
        line=[u+(w-u)*(y-v)/(z-v)-x for (u,v),(w,z),(x,y) in
              zip(rays[2:4],rays[6:8],chords[i])]
        return np.append(residual,line)
    result=least_squares(error,START[i],x_scale='jac',ftol=1e-11)
    return result.x,project(xyz,result.x,i)-xy

def measure(glb):
    groups=read(glb)
    def centre(pts):
        return tuple((lo+hi)/2 for lo,hi in bounds(pts))
    levels=[[],[],[],[]]
    # Works with both the v2 pack and later versions. Read changes of datum
    # from positions in the exports. Do not use the nominal values to score.
    steel=groups['LPS','masts']
    feet=groups.get(('LPS','foundations'),steel)
    poles=groups.get(('LPS','leads'),steel)
    landing=groups['LPS','catwalks']
    for n in (-1,1):
        for e in (-1,1):
            select=lambda a:[p for p in a if p[0]*e>0 and p[1]*n>0]
            for j,cloud,fn in [(0,poles,max),(1,feet,min)]:
                q=select(cloud)
                z=fn(p[2] for p in q)
                levels[j].append(centre(p for p in q if abs(p[2]-z)<.02))
            for j,layer,z in [(2,'landing1',26.95),(3,'landing2',68.58)]:
                if ('LPS',layer) in groups:
                    q=select(groups['LPS',layer])
                    z=min(p[2] for p in q)
                else:
                    q=select(landing)
                levels[j].append(centre(p for p in q if abs(p[2]-z)<.21))
    return groups,levels

def score(estimates,targets):
    matches=[(p,q) for p,q in zip(estimates,targets) if q]
    errors=np.array([p-q for p,q in matches])
    sizes=np.linalg.norm(errors,axis=1)
    print('offsets',errors.round(1).tolist(),'median %.2f max %.2f'%(np.median(sizes),max(sizes)))

def solve(path,out):
    groups,(tips,feet,lower,upper)=measure(path)
    for i in CONTROL:
        cam,errors=fit(i,[(0,0,0),(0,0,43.5)]+tips+feet+upper[2:])
        print(path.name,i,cam.round(4).tolist(),'control RMS %.2f'%np.mean((errors**2).sum(axis=1))**.5)
        if out:
            (out/f'camera-{i}.json').write_text(json.dumps(dict(size=DIMS[i],cam=list(cam))))
        score(project([v for pair in zip(lower,upper) for v in pair],cam,i),TEST[i])
        if i in (20,21):
            print('apron',np.array([inverse(p,cam,i) for p in APRON[i] if p]).round(2).tolist())
        if ('YARD','lawn') in groups:
            pts=groups['YARD','lawn']
            front=max(pt[1] for pt in pts)
            refs=[]
            for surface in ('plinth','entry'):
                for s in (-1,1):
                    a,b,c=bounds(p for p in groups['YARD',surface] if p[0]*s>0)
                    refs.append((sum(a)/2,sum(b)/2 if surface=='plinth' else max(b),min(c)))
            score(project(refs+[(0,front,max(p[2] for p in pts))],cam,i),APRON[i])

def infer(frames):
    # The nominal vehicle span sets the scale. Solve for half width, the
    # two longitudinal offsets and absolute attachment elevations together
    # with camera poses, excluding all visible lower landings and the apron.
    def loss(v):
        x,a,b,deck,tip=v[:5]
        axes=[(-x,a),(x,a),(-x,b),(x,b)]
        base=[(0,0,0),(0,0,43.5)]+[(*xy,z) for z in (tip,BASE) for xy in axes]
        result=[]
        for j,i in enumerate(frames):
            controls=CONTROL[i]+(REAR if i==21 else [])
            points=base+[(*p,deck) for p in axes[2:]]
            prediction=project(points,v[5+7*j:12+7*j],i)
            result.extend(p-ref for p,ref in zip(prediction,controls) if ref)
        return np.ravel(result)
    guess=[42,-65,36,68.6,111.4]+[v for i in frames for v in START[i]]
    optimum=least_squares(loss,guess,x_scale='jac',loss='soft_l1',f_scale=4)
    if not optimum.success:raise RuntimeError(optimum.message)
    x,a,b,deck,tip=optimum.x[:5]
    print(frames,'half width %.2f, y %.2f to %.2f, upper landing %.2f, tip %.2f above ground' %
          (x,a,b,deck-BASE,tip-BASE))


if __name__=='__main__':
    for subset in [(20,21),(25,31,21),(20,25,31,21)]:
        infer(subset)
    for stem in ('pad','pad-low'):
        solve(Path(sys.argv[1])/(stem+'.glb'),Path(sys.argv[2]) if len(sys.argv)>2 else None)
