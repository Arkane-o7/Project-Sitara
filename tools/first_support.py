"""First Pad pedestal, UT and parking spur observations. F19, F21, F23–24.
All coordinates in the experimental frame relative to the assumed rocket axis.
No images or agency assets required. Run with NumPy and SciPy.
"""
from typing import NamedTuple
import numpy as np
from scipy.optimize import least_squares
from first_frame import camera,project


class Observation(NamedTuple):
    name: str
    size: tuple
    initial: tuple
    marks: dict
    rails: tuple

    @property
    def centre(self):
        return np.array(self.size)/2


# F19 image 38. Camera across the trench from the side with the six slots.
C59=Observation('U38',(456,737),(35,-101,49,109,-12,0,841),{
    'A':(179.5,555),'C':(256.5,563),
    'a':(179.5,582.5),'c':(256.5,594.5),
    'foot1':(184,600),'foot2':(252,610),
    'tip':(225,202),'ring':(225,549),
    'post1':(261,196),'post2':(285,196),'post3':(292,197),
    'rail':(278,187)
},(((99,603),(266,630),(406,651)),))
# F21 image 23. Match the retracted enclosure too.
C62=Observation('U23',(490,735),(-130,-25,30,9,-2,0,1450),{
    'A':(223.5,607.5),'D':(115,604),'C':(245.5,584),
    'a':(223.5,644),'d':(115,640),
    'foot0':(117,664),'foot1':(221,668),'foot2':(241,644),
    'tip':(184,111),'ring':(182,592),
    'post1':(214,116),'post2':(220,121),'rail':(201,106),
    'eave0':(301,117.5),'eave1':(417,115),'ridge':(360,102),
    'belt0':(300,193),'belt1':(417,192),'sill0':(300,378.5),'sill1':(417,379.5),
    'wheel0':(309,470.5),'wheel1':(399,472)
},(((46.5,682),(254,514),(294,482)),((258,690),(299,626),(356,538))))
# Reserve F21 image 24, from the opposite side of the rails.
OTHER=Observation('U24',(489,734),(-117,31,22,-11,2,0,1470),{
    'D':(293.5,621),'A':(419,617),'E':(266.5,599),
    'a':(419,659),'d':(293.5,664),
    'foot0':(296,693),'foot1':(414,687),'foot3':(271,669),
    'tip':(337,51),'ring':(348,608),
    'post0':(301,65.5),'post3':(294.5,77),'rail':(311,56),
    'eave0':(85,160),'eave1':(201,163),'ridge':(142.5,146),
    'belt0':(85,236),'belt1':(201,237),'sill0':(85,423),'sill1':(201,424),
    'wheel0':(101,517),'wheel1':(192,514)
},(((119,540),(176,615),(240,700)),((449,676),(476,692))))


def stations(frame,proportions):
    depth,width,h,apron,tower,span,thick,park=proportions
    d,w=depth/2,width/2
    p={'tip':(0,0,h+(.1 if frame is C59 or frame.name=='N19' else 0)+44.4),'ring':(0,0,h),
       'rail':(tower,0,52.),'ridge':(park,0,76.25)}
    for i,(x,y,label) in enumerate([(-1,1,'D'),(-1,-1,'A'),(1,-1,'C'),(1,1,'E')]):
        p[label]=(x*d,y*w,h)
        p[label.lower()]=(x*d,y*w,apron)
        p['foot'+str(i)]=(x*(d-.48),y*(w-.27),0.)
        p['post'+str(i)]=(tower+x*thick/2,y*span/2,51.)
    for i,s in enumerate((1,-1)):
        for key,z in (('eave',73.),('belt',57.35),('sill',18.65)):
            p[key+str(i)]=(park,s*12.65,z)
        p['wheel'+str(i)]=(park-5.95,s*9.55,.16)
    return p


def errors(frame,model,pose):
    pts=stations(frame,model)
    labels=list(frame.marks)
    projected=project(np.array([pts[k] for k in labels]),pose,frame)
    delta=projected-np.array(list(frame.marks.values()))
    normal=[]
    for i,samples in enumerate(frame.rails):
        y=9.55*(1 if frame is not C59 and i==0 else -1)
        a,b=project(np.array([[-5.,y,0.16],[25.,y,0.16]]),pose,frame)
        v=b-a
        normal.extend((np.array(samples)-a)@np.array([-v[1],v[0]])/np.linalg.norm(v))
    return delta,np.array(normal)


def residual(frame,model,pose,held=False):
    p,q=errors(frame,model,pose)
    if held:
        keys=list(frame.marks)
        p=p[[keys.index(key) for key in ['D','A','tip','eave0','eave1','wheel1']]]
    return np.r_[p.ravel(),q]


def bounds(frame):
    p=np.array(frame.initial)
    d=np.array([61.,57.,50.,18.,16.,7.,p[-1]*.67])
    return p-d,p+d


def solve():
    def cost(params):
        return np.r_[residual(C59,params[:8],params[8:15]),
                     residual(C62,params[:8],params[15:])]
    lower,upper=zip(bounds(C59),bounds(C62))
    p=least_squares(cost,[*ESTIMATE,*C59.initial,*C62.initial],
                    bounds=(np.r_[[7.,7.,4.,.8,4.,2.,1.5,110.],lower[0],lower[1]],
                            np.r_[[14.,13.,9.,4.,13.,6.,6.,300.],upper[0],upper[1]]),
                    loss='soft_l1',f_scale=2.)
    return p.x[:8],p.x[8:15],p.x[15:]


ESTIMATE=(10.,9.8,5.95,2.5,6.6,3.75,3.25,200.)


# Rounded envelope for the two exported detail levels. Only U38 and U23
# contribute dimensions. U24 contributes six orientation picks and rail lines.
BUILT=(10.3,10.05,5.90,2.35,6.7,3.45,2.9,156.5)


def fit(frame,model):
    return least_squares(lambda x:residual(frame,model,x,frame is OTHER),frame.initial,
                         bounds=bounds(frame),loss='soft_l1',f_scale=2.).x


def support_views():
    records={}
    for frame in (C59,C62,OTHER):
        pose=fit(frame,BUILT)
        eye,axes,f=camera(pose)
        # Shared attachment is referenced to the F11 blue shutters.
        # Match full height in a landscape sensor; the reference stays
        # in the central portrait crop rather than filling the width.
        eye[0]+=9.8
        records[frame.name]=dict(eye=eye.tolist(),axes=axes.tolist(),
                                 focal=float(f*1080/frame.size[1]),size=[1920,1080])
    return records


def diagnostics():
    model=solve()[0]
    print('Depth, width, height, sill, setback, breadth, thickness, parking')
    print(np.round(model,3))
    for frame in (C59,C62,OTHER):
        pose=fit(frame,BUILT)
        delta,q=errors(frame,BUILT,pose)
        print(frame.name,np.round(pose,2),'rail residual',np.round(q,2))
        print(' '.join(k+':'+','.join(map(str,np.round(v,1))) for k,v in zip(frame.marks,delta)))


if __name__=='__main__':
    diagnostics()
