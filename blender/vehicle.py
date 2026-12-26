"""Original HLVM3 rehearsal. See research/geometry.md for evidence limits."""
from math import pi, sin, cos, tau
from geometry import Part, polar

# Narrow segmented paint marks developed for this rehearsal. No official logos.
STENCIL = {
    "0": ["01110","10001","10001","10001","10001","10001","01110"],
    "1": ["00100","01100","10100","00100","00100","00100","11111"],
    "2": ["01110","10001","00001","00010","00100","01000","11111"],
    "I": ["11111","00100","00100","00100","00100","00100","11111"],
    "N": ["10001","11001","11001","10101","10011","10011","10001"],
    "D": ["11110","10001","10001","10001","10001","10001","11110"],
    "A": ["01110","10001","10001","11111","10001","10001","10001"],
}

def mark(p, x, radius, a, z, pitch, text, vertical=False):
    for i,letter in enumerate(text):
        centre=a if vertical else a+pitch/radius*6*(i-(len(text)-1)*.5)
        for j,row in enumerate(STENCIL[letter]):
            h=z-pitch*(j+(i*9 if vertical else 0))
            for col,c in enumerate(row):
                if c=="1":
                    angle=centre+pitch/radius*(col-2)
                    p.box("navy", polar(angle,radius+.005,h,x),
                          (.011,pitch*1.02,pitch*1.02),angle,layer="paint")

def engine(p, x, base, scale):
    # Bell wall and lip, distinct from the surrounding engine bay.
    s = scale
    def profile(*points):
        return [(base+s*z,s*r) for z,r in points]
    p.lathe("gunmetal",profile((0,.86),(.12,.85),(.86,.60),(1.26,.33),(1.44,.22),
            (1.72,.36),(1.94,.36),(1.94,.325),(1.72,.325),(1.44,.18),(1.26,.29),
            (.86,.56),(.12,.81),(0,.82)),x,layer="engine")
    for z,r in [(0,.87),(.11,.86),(.46,.75),(.84,.62),(1.25,.35),(1.77,.38)]:
        p.band("steel", base+s*z,s*r,.042*s,x,layer="engine")
    if p.detail:
        for i in range(24):
            a = tau*i/24
            p.rod("copper",polar(a,.59*s,base+.91*s,x),polar(a,.3*s,base+1.36*s,x),
                  .013*s,n=6,layer="engine")
    p.rod("black",(x,0,base+1.9*s),(x,0,base+2*s),.32*s,n=24,layer="engine")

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

def booster(sign, detail):
    x = 3.78*sign
    p = Part("HS.1" if sign<0 else "HS.2","HS200 · "+("West" if sign<0 else "East"),
             (x,0,0),["G01","G05","G12","G13"],detail)
    engine(p,x,0,1.26)
    p.lathe("ceramic",[(.36,1.68),(.65,1.68),(2.18,1.60),(2.25,1.60),
                       (2.25,1.545),(2.18,1.545),(.65,1.625),(.36,1.625)],x)
    p.band("ceramic",2.25,1.60,20,x,depth=.055,layer="shell")
    p.band("rubber",2.26,1.54,19.98,x,depth=1.05,layer="grain")
    p.lathe("ceramic",[(22.25,1.60),(22.5,1.58),(23.4,1.32),(25.55,.23),(25.75,.06),
                      (25.75,.022),(25.55,.18),(23.4,1.27),(22.5,1.53),(22.25,1.55)],x)
    p.band("orange",.57,1.695,1.38,x,depth=.18)
    for z in (2.25,10.5,18.7,22.22):
        p.band("steel",z-.09,1.62,.18,x)
        p.band("chalk",z-.061,1.636,.122,x)
        p.bolts(z,1.636,x)
    p.band("orange",2.74,1.608,3.72,x)
    p.band("orange",19.18,1.608,2.4,x)
    chequers(p,x,1.617,6.49,12,.55)
    strakes(p,x,1.60,2.19,22.19,4)
    for j in range(12):
        a = tau*(j+.5)/12
        p.box("ceramic",polar(a,1.663,1.22,x),(.135,.36,1.32),a)
        p.box("steel",polar(a,1.736,1.39,x),(.027,.26,.58),a)
    for z in (2.64,18.43,20.04):
        p.box("steel",(sign*2.08,0,z),(.37,.71,.28))
        for side in (-1,1):
            p.beam("alloy",(sign*2,side*.36,z),(sign*2.32,side*.65,z+.46),.14)
    for a in (-pi/2+sign*.33,pi/2-sign*.33):
        mark(p,x,1.60,a,17.56,.062,"01" if sign<0 else "02")
        p.band("navy",16.88,1.608,.063,x,n=10,arc=(a-.241,a+.241))
    for z in [8.45,11.73,16.5]:
        p.band("chalk",z,1.612,.12,x)
    p.socket("nozzle",(x,0,0))
    p.socket("camera",(x+sign*1.80,0,21))
    return p

def liquid(detail):
    p = Part("LC","L110-G · Liquid core",(0,0,0),["G01","G05","G13"],detail)
    for x in (-.92,.92):
        engine(p,x,.17,1)
    p.band("ceramic",1.1,2,20.3,depth=.042,layer="shell")
    tank(p,2.4,10.8,1.84,"alloy")
    tank(p,10.98,20.9,1.84,"copper")
    p.rod("foil",(0,1.901,1.42),(0,1.901,20),.043,layer="feed")
    for z,h,mat in [(1.08,1.8,"carbon"),(3.1,4.12,"orange"),(12.2,4.12,"orange"),(18.5,1.82,"orange")]:
        p.band(mat,z,2.012,h)
    for z in (1.1,2.98,7.26,10.84,12.1,16.38,18.47,20.46,21.28):
        p.band("steel",z,2.031,.081)
        p.bolts(z+.04,2.031)
    chequers(p,0,2.015,16.7,16,.9)
    strakes(p,0,2,1.34,21,8)
    p.socket("nozzle1",(-.92,0,.17))
    p.socket("nozzle2",(.92,0,.17))
    return p

def upper(detail):
    p = Part("CY","C32-G · Cryogenic stage",(0,0,21.4),["G01","G05","G13"],detail)
    p.band("frost",21.4,2,12.6,depth=.058,layer="shell")
    engine(p,0,21.47,1.28)
    tank(p,24.1,27.17,1.86,"alloy")
    tank(p,27.31,33.7,1.86,"foil")
    for z,h,mat in [(21.41,.45,"carbon"),(21.95,1.7,"orange"),(31.73,1.28,"orange"),(33.78,.22,"navy")]:
        p.band(mat,z,2.014,h)
    for z in (21.4,21.92,23.6,24.25,27.19,31.58,33.02,33.83):
        p.band("steel",z,2.032,.064)
        p.bolts(z+.032,2.032)
    chequers(p,0,2.016,24.5,16,.79)
    strakes(p,0,2,21.92,33.88,4)
    for a in (-pi/2+.21,pi/2+.21):
        mark(p,0,2,a,31.12,.081,"INDIA",True)
    for i in range(3):
        a=1.92+i*.07
        p.rod("alloy",polar(a,2.046,24),polar(a,2.046,31.4),.061)
    p.socket("vent", polar(1.92,2.09,31.38))
    p.socket("nozzle",(0,0,21.47))
    return p

def service(detail):
    p = Part("SM","Service module",(0,0,34),["G01","G07"],detail)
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
    p.socket("nozzle",(0,0,34))
    return p

def crew(detail):
    p = Part("CM","Crew module",(0,0,36.8),["G01","G08"],detail)
    p.rod("carbon",(0,0,36.7),(0,0,37.02),1.66,1.82,n=p.n,layer="shield")
    p.lathe("chalk",[(37.02,1.82),(37.22,1.82),(39.42,1.135),(39.70,1.03),
                     (39.70,.923),(39.42,1.02),(37.22,1.7),(37.02,1.7)],layer="shell")
    p.band("gunmetal",37.08,1.84,.13)
    p.rod("ceramic",(0,0,39.69),(0,0,39.79),1.03,.97,n=p.n)
    p.band("navy",39.7,1.035,.09)
    for i in range(16):
        a=i*tau/16
        p.beam("alloy",polar(a,1.802,37.31),polar(a,1.137,39.42),.021)
    for a in (-.97,-2.17):
        p.rod("carbon",polar(a,1.45,38.39),polar(a,1.58,38.431),.34,n=32)
        p.rod("glass",polar(a,1.57,38.43),polar(a,1.59,38.434),.28,n=32)
    p.rod("alloy",(0,1.36,38.23),(0,1.64,38.32),.69,n=40,layer="hatch")
    p.rod("chalk",(0,1.64,38.32),(0,1.65,38.323),.617,n=40,layer="hatch")
    p.socket("ingress",(0,1.73,38.3))
    for i in range(3):
        p.socket("seat"+str(i+1),((i-1)*.76,0,38.03))
    return p

def escape(detail):
    p = Part("ES","Escape system and shroud",(0,0,34),["G01","G04"],detail)
    p.lathe("ceramic",[(34,2),(34.44,2.22),(39.87,2.22),(40.37,2.11),(42.8,.87),
                       (43.15,.55),(43.15,.49),(42.75,.826),(40.31,2.06),(39.85,2.16),
                       (34.48,2.16),(34,1.93)],layer="shell")
    for z,mat in [(34.48,"carbon"),(35.27,"chalk"),(36.76,"steel"),(39.67,"steel")]:
        p.band(mat,z,2.24,.101)
        p.bolts(z+.05,2.24,total=48)
    for i in range(8):
        a=i*tau/8
        p.box("chalk",polar(a,2.221,37),(.056,.063,5.5),a)
    p.rod("alloy",(0,1.87,38.3),(0,2.25,38.3),.82,n=48,layer="hatch")
    p.rod("carbon",(0,2.246,38.3),(0,2.28,38.3),.69,n=48,layer="hatch")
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
