"""Original HLVM3 rehearsal. See research/geometry.md for evidence limits."""
from math import pi, sin, cos, tau, radians
import json
from pathlib import Path
from geometry import Part, polar
from mathutils import Vector

from paint import letters
from cabin import crew,cover
from connections import receivers

def engine(p, x, base, scale, y=0):
    # Bell wall and lip, distinct from the surrounding engine bay.
    s = scale
    def profile(*points):
        return [(base+s*z,s*r) for z,r in points]
    p.lathe("gunmetal",profile((0,.86),(.12,.85),(.86,.60),(1.26,.33),(1.44,.22),
            (1.72,.36),(1.94,.36),(1.94,.325),(1.72,.325),(1.44,.18),(1.26,.29),
            (.86,.56),(.12,.81),(0,.82)),x,y,layer="engine")
    for z,r in [(0,.87),(.11,.86),(.46,.75),(.84,.62),(1.25,.35),(1.77,.38)]:
        p.band("steel", base+s*z,s*r,.042*s,x,y,layer="engine")
    if p.detail:
        for i in range(24):
            a = tau*i/24
            p.rod("copper",polar(a,.59*s,base+.91*s,x,y),polar(a,.3*s,base+1.36*s,x,y),
                  .013*s,n=6,layer="engine")
    p.rod("black",(x,y,base+1.9*s),(x,y,base+2*s),.32*s,n=24,layer="engine")

def tank(p, z0, z1, r, mat):
    # Hollow domed tank with axial boss. Reconstructed, not measured wall gauge.
    dz = min(r*.56, (z1-z0)/3)
    path = [(z0+dz*(1-cos(i*pi/16)),max(.055,r*sin(i*pi/16))) for i in range(9)]
    path += [(z1+z0-z,rr) for z,rr in reversed(path)]
    p.lathe(mat, path + [(z+.026*cos(pi*(z-z0)/(z1-z0)),rr-.021)
                        for z,rr in reversed(path)], layer="tank")
    p.rod("steel",(0,0,z0-.035),(0,0,z1+.035),.053,layer="tank")
    for z in (z0+dz,(z0+z1)/2,z1-dz):
        p.band("steel",z,r+.018,.065,layer="tank")

def strakes(p, x, r, bottom, top, count):
    for i in range(count):
        a = tau*i/count
        p.box("chalk",polar(a,r+.03,(bottom+top)/2,x),(.075,.18,top-bottom),a)
        if p.detail:
            for j in range(1,int(top-bottom)):
                p.box("alloy",polar(a,r+.038,bottom+j,x),(.085,.21,.045),a,layer="fixings")
            for z in (bottom,top):
                p.rod("alloy",polar(a,r-.05,z+.12,x),polar(a,r+.043,z-.08,x),.07)

def chequers(p,x,r,z,count,h):
    for i in range(0,count,2):
        p.band("carbon",z,r,h,x,n=5,arc=(tau*i/count,tau*(i+1)/count),depth=.008)

def lens(p, name, origin, direction, bracket, size):
    # Camera positions and exterior cases are illustrative. G38/G17 constrain
    # the downward field by the apparent size and offset of the HS200 crown.
    eye, axis = Vector(origin), Vector(direction)
    p.socket(name+"Eye", eye)
    p.socket(name+"Look", eye+axis)
    p.socket(name+"Up", eye+Vector((0,1,0)))
    axis.normalize()
    p.box("ceramic",bracket,size,layer="optics")
    p.rod("alloy",eye-.114*axis,eye-.042*axis,.059,.054,layer="optics")
    p.rod("rubber",eye-.043*axis,eye-.017*axis,.054,layer="optics")
    p.rod("glass",eye-.018*axis,eye-.012*axis,.041,layer="optics")


def ejectors(p,sign,x):
    # G53 is a family precedent. The camera-constrained mounts and axes
    # are the same estimates used by the flight model, in the same datum.
    fields=json.loads((Path(__file__).resolve().parents[1]/"missions/gaganyaan/vehicle.json").read_text())["fields"]
    mounts=fields["ejection_mounts"]["value"]
    centre,fan,tilt=map(radians,fields["ejection_angles"]["value"])
    pitch=fields["ejection_spacing"]["value"]
    layer="ejection"
    n=24 if p.detail else 12
    for b in (0,3):
        offset,y,z=mounts[b:b+3]
        for j in (-1,0,1):
            az=centre+j*fan
            axis=Vector((-sign*sin(az)*cos(tilt),cos(az)*cos(tilt),sin(tilt)))
            end=Vector((x-sign*(offset+j*pitch),y,z))
            k=str(b+j+1)
            p.socket("eject"+k,end)
            p.socket("stream"+k,end+axis)
            # Closed cartridge, collar, dark recess and flared annular wall.
            p.rod("chalk",end-axis*.55,end-axis*.173,.121,.119,n=n,layer=layer)
            p.rod("alloy",end-axis*.215,end-axis*.167,.127,n=n,layer=layer)
            p.rod("carbon",end-axis*.17,end-axis*.118,.094,.055,n=n,layer=layer)
            u=axis.cross(Vector((0,0,1))).normalized()
            v=axis.cross(u)
            profile=[(-.13,.065),(-.02,.11),(0,.11),(0,.093),(-.13,.043)]
            points=[end+axis*h+r*(cos(i*tau/n)*u+sin(i*tau/n)*v)
                    for h,r in profile for i in range(n)]
            faces=[]
            for a in range(len(profile)):
                r=a*n
                s=((a+1)%len(profile))*n
                for i in range(n):
                    m=(i+1)%n
                    faces.append((r+i,r+m,s+m,s+i))
            p.geo("gunmetal",points,faces,layer)


def links(p,sign,core=False):
    # G54 identifies forward bolt and aft links. Estimated paired flanges
    # meet at |x| 2.095 m with a 0.2 mm split for the detached surfaces.
    layer="interface"
    for z in (6.63,20.54):
        fore=z>12
        if core:
            p.box("steel",(sign*1.997,0,z),(.098,.82,.26),layer=layer)
        else:
            p.box("steel",(sign*2.353,0,z),(.124,.87,.24),layer=layer)
            for side in (-1,1):
                p.beam("chalk",(sign*2.24,side*.26,z),(sign*2.43,side*.385,z+.21),.083,layer=layer)
        for y in ((0.,) if fore else (-.25,.25)):
            radius=.118 if fore else .092
            def rod(mat,a,b,r):
                p.rod(mat,(sign*a,y,z),(sign*b,y,z),r,n=20 if p.detail else 10,layer=layer)
            if core:
                rod("alloy",2.037,2.0949,radius)
            else:
                rod("gunmetal",2.0951,2.139,radius)
                rod("alloy",2.12,2.313,radius*.71)
                rod("steel",2.255,2.302,radius*.96)


def booster(sign, detail):
    # Cylinder size follows G12 as a proxy. Shoulder, taper, offsets and skirt are estimates.
    x = 3.92*sign
    p = Part("HS.1" if sign<0 else "HS.2","HS200 · "+("West" if sign<0 else "East"),
             (x,0,0),["G05","G12","G14","G15","G16","G17","G38","G39","G53","G54"],detail)
    engine(p,x,0,1.42)
    p.band("ceramic",2.55,1.60,20,x,depth=.055,layer="shell")
    p.rod("steel",(x,0,2.53),(x,0,2.92),.6,n=24,layer="engine")
    p.band("rubber",2.56,1.54,19.98,x,depth=1.05,layer="grain")

    # The crown moves inward. Use a trimmed spherical end on a sloping upper frustum.
    contour = [(22.55,1.6,0),(22.69,1.558,.058),(22.83,1.514,.114),
               (23.92,1.223,.377),(24.95,.979,.633),(25.1,.919,.646),
               (25.26,.83,.65),(25.40,.713,.65),(25.52,.598,.65),
               (25.62,.461,.65),(25.69,.309,.65),(25.735,.165,.65),(25.75,.048,.65)]
    outside = [(z,r,x-sign*offset,0) for z,r,offset in contour]
    inside = [(z-min(.04,(z-22.55)*.03),max(.012,r-.047),cx,cy) for z,r,cx,cy in reversed(outside)]
    p.loft("ceramic",outside+inside,layer="crown")
    p.rod("chalk",(x-.65*sign,0,25.71),(x-.65*sign,0,25.75),.049,n=16,layer="crown")
    p.band("chalk",23.92,1.23,.014,x-.377*sign)
    p.band("chalk",22.51,1.608,.065,x)
    p.band("chalk",20.97,1.61,.057,x)
    p.band("alloy",20.943,1.613,.023,x)
    p.bolts(20.976,1.61,x,total=60)

    # Ribbed flared base, dark clamp band and axial fairing outside the motor.
    p.lathe("chalk",[(.62,1.979),(.76,1.979),(2.30,1.61),(2.55,1.60),
                      (2.55,1.55),(2.30,1.564),(.76,1.943),(.62,1.943)],x,layer="skirt")
    for i in range(96 if detail else 32):
        a = tau*i/(96 if detail else 32)
        p.beam("ceramic",polar(a,1.979,.713,x),polar(a,1.606,2.33,x),.035,layer="skirt")
    p.band("alloy",.64,1.997,.073,x)
    p.band("steel",2.39,1.616,.032,x)
    p.bolts(.68,1.996,x,60)
    # Outboard pod follows the fore-aft silhouette in the integration and launch images.
    cx=x+sign*2.007
    p.rod("chalk",(cx,0,.71),(cx,0,6.17),.316,n=24,layer="housing")
    p.rod("ceramic",(cx,0,6.17),(cx,0,7.03),.316,.084,n=24,layer="housing")
    p.rod("chalk",(cx,0,7.03),(cx,0,7.11),.084,.015,n=16,layer="housing")
    for z in (1.86,2.34,4.71,5.97):
        p.box("steel",(x+sign*1.655,0,z),(.29,.24,.084),layer="housing")
        p.band("alloy",z,.32,.026,cx,n=24,layer="housing")
    for z in (2.53,6.64,10.18,18.69):
        p.band("chalk",z,1.603,.085,x)
        p.band("alloy",z+.084,1.605,.012,x)
        if detail:
            for j in range(14):
                a=j*tau/14
                p.box("steel",polar(a,1.608,z+.06,x),(.012,.075,.033),a,layer="fixings")
    for j in range(4):
        a=pi/4+j*pi/2
        p.box("chalk",polar(a,1.596,11.82,x),(.048,.085,18.16),a)
        if detail:
            for z in range(3,21):
                p.box("alloy",polar(a,1.622,z,x),(.008,.091,.021),a,layer="fixings")
    links(p,sign)
    for side in (-1,1):
        a=side*pi/2
        letters(p,x,a,12.29,"INDIA" if side*sign<0 else "ISRO",.615,1.04)
        letters(p,x,a,17.61,["भा","र","त"] if side*sign<0 else ["इ","स","रो"],.625,1.057)
    receivers(p)
    ejectors(p,sign,x)
    p.socket("nozzle",(x,0,0))
    lens(p,"rear",(x,-1.82,21.65),(-sign*.28,.075,1),(x,-1.725,21.50),(.18,.34,.143))
    return p

def liquid(detail):
    p=Part("LC","L110-G · Liquid core",(0,0,0),["G05","G13","G15","G16","G53","G54"],detail)
    # The twin engine centres run perpendicular to the booster line.
    for y in (-.89,.89):
        engine(p,0,1.25,1,y)
        p.rod("steel",(0,y,3.13),(0,y,3.74),.49,.71,n=32,layer="engine")
        for s in (-1,1):
            p.beam("alloy",(s*.24,y,2.96),(s*.81,y,3.6),.09,layer="engine")
    p.lathe("ceramic",[(3.12,1.17),(3.87,1.24),(5.17,1.68),(6.64,2),(6.64,1.94),
                (5.17,1.621),(3.87,1.18),(3.12,1.11)],layer="skirt")
    for y in (-.89,.89):
        p.lathe("chalk",[(3.12,1.123),(4.55,1.16),(5.23,.94),(6.23,.42),
                          (6.23,.38),(5.23,.894),(4.55,1.11),(3.12,1.074)],y=y)
    p.band("ceramic",6.64,2,16.87,depth=.042,layer="shell")
    tank(p,5.98,13.36,1.83,"alloy")
    tank(p,13.59,21.18,1.83,"copper")
    p.rod("foil",(0,1.902,4.14),(0,1.902,20),.043,layer="feed")
    for z in (6.67,7.31,9.93,12.53,15.3,17.7,18.69,22.31,23.32):
        p.band("chalk",z,2.018,.097)
        p.band("alloy",z+.097,2.022,.022)
        p.bolts(z+.053,2.018,total=48)
    for start,h in [(7.5,2.36),(10.12,2.27),(15.51,2.06),(17.88,.81)]:
        count=112 if detail else 48
        for i in range(count):
            a=tau*i/count
            p.box("chalk",polar(a,2.007,start+h*.5),(.027,.041,h),a,layer="rib")
    for side in (-1,1):
        a=side*pi/2
        p.box("chalk",polar(a,2.038,10.39), (.102,.162,7.61),a)
        p.box("ceramic",polar(a+.15,2.024,14.2),(.077,.46,1.58),a+.15)
        for i in (-1,1):
            p.rod("alloy",polar(a+i*.076,2.042,6.65),polar(a+i*.076,2.042,10.29),.043)
        for i in range(7):
            z=7.25+i*.26
            p.band("chalk",z,2.075,.085,arc=(a+.62,a+2.52),n=24,depth=.08)
        for j in range(4):
            p.box("alloy",polar(a+j*.39,2.033,23.02),(.068,.112,.096),a+j*.39)
    for sign in (-1,1):
        links(p,sign,True)
    receivers(p)
    p.socket("nozzle1",(0,-.89,1.25))
    p.socket("nozzle2",(0,.89,1.25))
    return p

def upper(detail):
    p = Part("CY","C32-G · Cryogenic stage",(0,0,23.51),["G01","G05","G13","G15","G17","G38"],detail)
    p.band("frost",23.51,2,10.49,depth=.058,layer="shell")
    engine(p,0,21.47,1.28)
    tank(p,24.1,27.17,1.86,"alloy")
    tank(p,27.31,33.7,1.86,"foil")
    p.band("carbon",23.52,2.023,2.52)
    p.band("steel",33.76,2.032,.19)
    for z in (23.52,24.19,25.97,27.19,31.58,33.02,33.83):
        p.band("steel" if z<26 else "chalk",z,2.032,.047)
        p.bolts(z+.023,2.032)
    strakes(p,0,2,26.02,33.88,4)
    for i in range(20):
        a=i*tau/20
        p.beam("gunmetal",polar(a,2.024,23.59),polar(a+.086,2.029,25.97),.036)
        p.beam("gunmetal",polar(a+.086,2.029,25.97),polar(a+.314,2.024,23.59),.036)
    for i in range(3):
        a=1.92+i*.07
        p.rod("alloy",polar(a,2.046,24),polar(a,2.046,31.4),.061)
    receivers(p)
    # Original vent cluster with an outward outlet clear of the service boom.
    for i in range(3):
        a=1.92+i*.07
        p.rod("alloy",polar(a,2.045,31.38),polar(a,2.178,31.51),.062,n=10)
        p.rod("steel",polar(a,2.16,31.51),polar(a,2.308,31.51),.084,.073,n=12)
        p.rod("black",polar(a,2.308,31.51),polar(a,2.32,31.51),.064,n=12)
    p.socket("vent",polar(1.99,2.32,31.51))
    p.socket("nozzle",(0,0,21.47))
    for sign, side in ((-1,"west"),(1,"east")):
        lens(p,side,(sign*2.14,.06,30.60),(sign*.2,-.166,-1),
             (sign*2.08,.06,30.75),(.22,.166,.14))
    return p

def service(detail):
    p = Part("SM","Service module",(0,0,34),["G01","G07"],detail)
    # Estimated adapter from the upper flange to the ablative shield.
    p.band("steel",36.684,1.40,.064,depth=.23,layer="adapter")
    p.band("foil",34.42,1.56,2.27,depth=.055,layer="shell")
    for i in range(12):
        a = i*tau/12
        p.box("alloy",polar(a,1.55,35.55),(.07,.053,2.25),a)
        p.band("navy" if i%3 else "chalk",34.68,1.58,1.81,arc=(a+.023,a+tau/12-.023),n=6)
        for j in (range(1,10) if detail else [5]):
            p.band("steel",34.68+j*.18,1.589,.012,arc=(a+.023,a+tau/12-.023),n=6)
        if i%3==0:
            p.box("ceramic",polar(a,1.59,35.62),(.24,.4,.53),a)
            for s in (-1,1):
                p.rod("carbon", polar(a+s*.10,1.62,35.62),polar(a+s*.19,1.62,35.62),.05,.106)
    for z in (34.36,36.55):
        p.band("alloy",z,1.64,.14,depth=.28)
        p.bolts(z+.07,1.64)
    for i in range(5):
        a=i*tau/5
        p.rod("gunmetal",polar(a,.8,34.02),polar(a,.8,34.52),.25,.1,n=24,layer="engine")
        p.rod("black",polar(a,.8,34),polar(a,.8,34.03),.22,n=24,layer="engine")
        p.rod("alloy",polar(a,.83,34.59),polar(a,.83,36.43),.47,n=24,layer="tank")
        p.socket("nozzle"+str(i+1),polar(a,.8,34))
    return p

def escape(detail):
    p = Part("ES","Escape system and shroud",(0,0,34),["G01","G04","G29"],detail)
    cover(p)
    p.band("ceramic",43,.597,8.4,depth=.077,layer="mast")
    p.rod("ceramic",(0,0,51.4),(0,0,52.91),.598,.065,n=36)
    p.rod("steel",(0,0,52.91),(0,0,53),.065,.026)
    for z in (43.2,45.6,46.15,49.26,50.2,51.24):
        p.band("navy",z,.625,.13,depth=.044)
    for i in range(4):
        a=i*tau/4+pi/4
        p.rod("steel",polar(a,.35,43.89),polar(a,1.68,42.78),.158,.47,n=24,layer="engine")
        p.rod("black",polar(a,1.683,42.777),polar(a,1.701,42.763),.402,n=24,layer="engine")
        p.rod("ceramic",polar(a,.45,50.92),polar(a,1.082,50.34),.085,.18,n=12)
        p.rod("alloy",polar(a,.592,43.48),polar(a,.592,51.3),.048)
        p.rod("gunmetal",polar(a,.54,42.1),polar(a,.54,40.1),.33,layer="motor")
    return p

def vehicle(detail):
    return [booster(-1,detail),booster(1,detail),liquid(detail),upper(detail),
            service(detail),crew(detail),escape(detail)]
