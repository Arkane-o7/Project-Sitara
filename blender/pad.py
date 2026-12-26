"""Illustrative Second Launch Pad interface and metre-scale working route."""
from math import pi
from geometry import Part

def rails(p, a, b, z, posts):
    x,y = a
    dx,dy = (b[0]-x)/posts,(b[1]-y)/posts
    for i in range(posts+1):
        xx,yy = x+dx*i,y+dy*i
        p.rod("rail",(xx,yy,z),(xx,yy,z+1.06),.027,n=6,layer="rails")
    for h in (.53,1.06):
        p.rod("rail",(*a,z+h),(*b,z+h),.027,n=8,layer="rails")

def floor(p,x,y,z,w,d):
    p.box("deck",(x,y,z-.073),(w,d,.146))
    for side in (-1,1):
        p.box("truss",(x+side*(w-.12)/2,y,z-.24),(.12,d,.26))
    if p.detail:
        for i in range(int(d/.21)):
            p.box("beam",(x,y-d/2+.21*i,z), (w,.04,.014),layer="treads")

def tower(detail):
    p = Part("SLP","Second Launch Pad · tower",(0,11,0),["G02","G03"],detail)
    # Six-metre bays and two braced sides, leaving lift and arm approach open.
    for x in (-3.1,3.1):
        for y in (8,14):
            p.box("truss",(x,y,26),( .44,.44,52))
            p.box("beam",(x,y,26),(.56,.18,52))
            p.box("steel",(x,y,.89),(.72,.72,1.78))
    h = 4.17
    for i in range(13):
        z=i*h
        for s in (-1,1):
            x = s*3.1
            y = 11+s*3
            p.box("truss",(x,11,z-.14),(.27,6.23,.42))
            p.box("truss",(0,y,z-.14),(6.6,.27,.42))
            if i<12:
                p.beam("beam",(x,8,z),(x,14,z+h),.16)
                p.beam("beam",(x,14,z),(x,8,z+h),.16)
                p.beam("beam",(x,14,z),(-x,14,z+h),.16)
                if i not in (0,8,9):
                    p.beam("beam",(x,8,z),(0,8,z+h),.151)
            p.box("deck",(s*2.23,11,z-.081),(1.63,5.9,.162))
            if i and detail:
                rails(p,(s*1.46,8),(s*1.46,13.9),z,4)
        p.box("lamp",(2.2,8.1,z-.49),(.87,.2,.1))
        p.box("lamp",(-2.2,8.1,z-.49),(.87,.2,.1))
        if i<12:
            x=2.19
            start,stop = ((8.36,13.64) if i%2==0 else (13.64,8.36))
            for edge in (-.67,.67):
                p.beam("steel",(x+edge,start,z-.15),(x+edge,stop,z+h-.15),.14)
                p.rod("rail",(x+edge,start,z+1),(x+edge,stop,z+h+1),.03,n=6)
            if detail:
                for step in range(22):
                    f=(step+.5)/22
                    p.box("deck",(x,start+(stop-start)*f,z+h*f),(1.37,.265,.071),layer="stairs")
            else:
                p.beam("deck",(x,start,z),(x,stop,z+h),1.4,.14)
        for x in (-3.1,3.1):
            p.box("oxide" if i>9 else "steel",(x,8,z),(.66,.52,.58))
    # Utility pipes, lift guides and overhead service gantry.
    for j in range(6):
        x=-3.48
        y=8.38+j*.72
        p.rod(("alloy","oxide","steel")[j%3],(x,y,0),(x,y,49),.126 if j%2 else .19)
        if detail:
            for i in range(12):
                p.rod("gunmetal",(x,y,i*h),(x,y,i*h+.105),.20)
    for s in (-1,1):
        p.box("alloy",(s*1.24,10,25),(.15,.2,50))
        p.box("oxide",(s*2,9.22,51.12),(.42,11.47,.49))
        p.box("truss",(s*2,9.22,51.53),(.29,11.47,.28))
        p.rod("steel",(s*3,14,50),(s*3,14,57),.097,n=8)
        p.rod("lamp",(s*3,14,57),(s*3,14,57.17),.17,n=8)
    floor(p,0,8.48,37.53,2.46,.95)
    for z in (11,22,31):
        p.box("steel",(-2,5.72,z),(.82,4.5,.49),layer="services")
        p.beam("alloy",(-2,7.92,z-2.19),(-2,3.48,z-.12),.21,layer="services")
        for j in range(3):
            p.rod("copper" if j==1 else "steel",(-2+j*.17,7.94,z+.34),(-.77+j*.16,1.94,z+.34),
                  .08,layer="services")
    p.socket("towerCam",(3.53,7.63,41.7))
    return p

def bridge(detail):
    p=Part("ARM","Crew access arm",(0,8,37.53),["G03"],detail)
    floor(p,0,5.11,37.53,1.86,5.78)
    for s in (-1,1):
        x=.89*s
        rails(p,(x,2.26),(x,8),37.53,6)
        p.box("oxide",(x,5.11,36.65),(.11,5.78,.14))
        for i in range(6):
            p.beam("oxide",(x,2.24+i*.96,36.65),(x,3.2+i*.96,37.37),.081)
            p.beam("oxide",(x,2.24+i*.96,37.37),(x,3.2+i*.96,36.65),.081)
    p.socket("crossing",(0,3.6,37.53))
    return p

def lift(detail):
    p = Part("LIFT","Crew lift",(0,10,0),["G03"],detail)
    floor(p,0,10,0,2.23,2.05)
    for s in (-1,1):
        for y in (9,11):
            p.box("steel",(s*1.06,y,1.18),(.104,.1,2.36))
        rails(p,(s*1.05,9),(s*1.05,11),0,2)
    rails(p,(-1.05,11),(1.05,11),0,3)
    p.box("truss",(0,10,2.38),(2.23,2.05,.16))
    p.box("lamp",(0,10,2.288),(1.41,.19,.04))
    return p

def mount(detail):
    p = Part("MOUNT","Mobile platform",(0,0,0),["G02","G03"],detail)
    for sign in (-1,1):
        p.box("deck",(sign*9.3,0,-.415),(7.4,6, .83))
        p.box("deck",(0,sign*9,-.415),(26,12,.83))
        for x in (-11,-6,0,6,11):
            p.box("truss",(x,sign*7,-2),(.53,13,3.3))
        for y in (3,14.8):
            p.box("steel",(0,y*sign,-1.4),(26,.43,1.28))
        for j in range(10):
            x=-11.7+j*2.6
            p.beam("truss",(x-1.3,sign*14.71,-3.95),(x+1.3,sign*14.71,-.58),.23)
        rails(p,(-12.81,14.7*sign),(12.81,14.7*sign),0,16)
        for side in (-1,1):
            x,y=sign*3.78,side*1.67
            p.box("steel",(x,y,-.32),(.65,.59,1.44))
            p.box("rail",(x,y,.32),(.714,.642,.16))
            p.beam("truss",(x,side*3.8,-2.2),(x,y,-.48),.51)
    return p

def pad(detail):
    return [mount(detail),tower(detail),bridge(detail),lift(detail)]
