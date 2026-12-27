"""Original 1:1 rehearsal ship interior, guarded channel and moving stern.

Starboard X, forward Y, up Z. The centre of the stern at mean water is
the vessel origin. Data dimensions are exact. G11 guides finish and
layout in the well. G108 suggests the gate structure and its proportions.
"""
import json
from pathlib import Path
from math import pi,sin,cos,tau
from mathutils import Vector
from geometry import Part,FINISH
from marine import shell,cable

DATA={}
for file in ["well","recovery","water"]:
    f=Path(__file__).resolve().parents[1]/"missions/gaganyaan"/(file+".json")
    DATA.update({key:field["value"] for key,field in json.loads(f.read_bytes())["fields"].items()})
LENGTH,ENVELOPE,DRAFT=DATA["ship_scale"]
BEAM=DATA["well_beam"]
BAY,WIDTH,HEIGHT=DATA["well_scale"]
HALF=WIDTH*.5
DEPTH=DATA["well_depth"]
ROOF=HEIGHT-DEPTH
STAND=DATA["well_lane"][0]
SOURCE=["G11","G94","G101","G102","G107","G108","G109","G110"]
FINISH.update(dict(
    plate=("818b90",.13,.68),haze=("98a4aa",.11,.65),transom=("67757e",.17,.61),
    weather=("575e5f",.08,.9),cladding=("a6aeab",.14,.61),mist=("bbc5c2",.12,.57),
    well=("adb5b5",.18,.59),dado=("425458",.06,.65),dock=("30373c",.03,.82),
    board=("875632",.05,.86),grit=("383f43",.18,.81),tread=("5d6769",.15,.84),
    rubber_pad=("171d21",.016,.87),pad_edge=("655038",.06,.83),roller=("b88b4a",.24,.44),
    coaming=("d2822e",.16,.48),jack=("dd6718",.08,.46),
    ivory=("dedcd0",.04,.73),stripe=("e2dfd3",.02,.84),
    bib=("b9beae",.09,.57),hemp=("ab8b5a",.09,.82),
))


def railing(p,a,b,h=.99,every=1.95,thick=.019,mat="steel"):
    a,b=Vector(a),Vector(b)
    n=max(1,round((b-a).length/every))
    lift=Vector((0,0,h))
    for i in range(n+1):
        t=a.lerp(b,i/n)
        p.rod(mat,t,t+lift,thick*1.2,n=6 if p.detail else 4)
    for f in ((.46,1.) if p.detail else (1.,)):
        p.rod(mat,a+lift*f,b+lift*f,thick,n=6 if p.detail else 4)


def stern(detail):
    p=Part("REC.Gate","Stern gate",(0,0,0),["G11","G108"],detail)
    p.socket("hinge",(0,0,0))
    span=WIDTH-.125
    h=span*.333
    p.layer="barrier"
    # The outer ribs lie below the ramp when stowed under water.
    p.box("haze",(0,-.089,h*.5),(span,.148,h))
    p.box("transom",(0,-.008,h*.5),(span,.014,h-.18))
    for z in (.37,h-.36):
        p.box("mist",(0,-.279,z),(span,.283,.693))
    p.layer="ribs"
    for k in range(18):
        x=(k/17-.5)*(span-.24)
        p.box("mist",(x,-.266,h/2),(.18,.218,h-1.36))
        if detail:
            for j in range(5):
                p.rod("dock",(x,-.374,.93+j*.78),(x,-.394,.93+j*.78),.042,n=7)
    for k in range(1,5):
        p.box("plate",(0,-.208,.55+k*.784),(span-.4,.085,.082))
    p.beam("mist",(-.84,-.359,.697),(.8,-.359,h-.696),.19,.105)
    for s in (-1,1):
        p.box("seal",(s*(span/2+.015),-.102,h*.5),(.03,.17,h))
    p.rod("gunmetal",(-span/2,-.189,.148),(span/2,-.189,.148),.13,n=12)
    if detail:
        for k in range(13):
            p.box("steel",((k-6)*1.14,-.016,h/2),(.054,.03,h-1.1))
        for k in range(19):
            p.box("rail",((k-9)*.75,-.017,h-.145),(.34,.031,.14))
    return p


def fixture(detail):
    p=Part("REC.Bed","Load bearing saddle",(0,0,0),["G11","G101"],detail)
    p.socket("crest",(0,0,0))
    radius=DATA["hull_r"][4]
    count=96 if detail else 48
    p.layer="contacts"
    # Independent six-sector shoe. The support plane is the outer
    # contact edge. Relieve the inside to clear the spherical heat shield.
    for i in range(6):
        start=i*tau/6+.018
        end=(i+1)*tau/6-.018
        rows=[]
        for k in range(count//6+1):
            a=start+(end-start)*k/(count//6)
            rows.append([(r*cos(a),r*sin(a),h) for r,h in
                         [(radius-.084,-.169),(radius+.128,-.169),(radius+.128,-.018),
                          (radius+.104,-.003),(radius,0.),(radius-.084,-.055)]])
        shell(p,"rubber_pad",rows)
    p.layer="carriage"
    for z,r,d in [(-.23,radius,.103),(-.43,radius+.12,.071)]:
        cable(p,"jack",[(r*cos(tau*i/count),r*sin(tau*i/count),z) for i in range(count+1)],d)
    for i in range(6):
        a=i*tau/6+pi/6
        x,y=radius*cos(a),radius*sin(a)
        p.rod("chrome",(x,y,-.58),(x,y,-.244),.106,n=10)
        p.box("jack",(x,y,-.257),(.445,.369,.142),a)
        for sign in (-1,1):
            p.beam("coaming",(x,y,-.306),(x+sign*.345*sin(a),y-sign*.345*cos(a),-.497),.074)
    return p


def hauling(p):
    p.layer="hauling"
    _,_,inset,lead=DATA["well_lane"]
    q=BAY-lead
    spans=[(0,q,.5)]+[(s*(HALF-.35),y,z) for y,z in [(inset,.55),(q-5,.6)] for s in (1,-1)]
    for i,(x,y,z) in enumerate(spans):
        p.socket("winch"+str(i),(x,y,z))
        a=pi/2 if i==0 else 0.
        sign=1 if x>0 else -1
        if i==0:
            p.box("tread",(x,y+.56,z-.405),(1.8,1.37,.465))
            for s in (-1,1):
                p.box("coaming",(x+s*.62,y+.61,z),(.165,.85,1.02))
            p.rod("gunmetal",(-.6,y+.87,z),(.6,y+.87,z),.38,n=16)
            if p.detail:
                for j in range(13):
                    u=-.53+.083*j
                    p.rod("hemp",(u,y+.87,z),(u+.075,y+.87,z),.387,n=18)
        else:
            p.box("coaming",(x+sign*.173,y,z-.314),(.57,1.04,.157))
            p.box("tread",(x+sign*.215,y,z),(.19,.98,.87))
        for s in (-1,1):
            off=Vector((cos(a)*s*.15,sin(a)*s*.15,0))
            mid=Vector((x,y,z))+off
            p.rod("roller",mid-Vector((0,0,.224)),mid+Vector((0,0,.224)),.099,n=14 if p.detail else 8)
            if p.detail:
                p.rod("steel",mid+Vector((0,0,.222)),mid+Vector((0,0,.259)),.114,n=10)
        if p.detail:
            for dz in (-.202,.202):
                p.rod("alloy",(x-sin(a)*.27,y-cos(a)*.27,z+dz),
                      (x+sin(a)*.27,y+cos(a)*.27,z+dz),.077,n=8)


def interior(p):
    p.socket("sill",(0,0,-DEPTH))
    p.socket("cradle",(0,STAND,DATA["well_fixture"][0]-DEPTH))
    p.layer="basin"
    p.box("tread",(0,BAY/2,-DEPTH-.123),(WIDTH,BAY,.246))
    p.layer="overhead"
    for j in range(19):
        y=.22+j*(BAY-.44)/18.
        p.box("cladding",(0,y,ROOF+.132),(WIDTH+.55,.17,.264))
        p.box("mist",(0,y,ROOF+.021),(WIDTH+.1,.3,.042))
    p.box("plate",(0,BAY/2,ROOF+.356),(WIDTH+.2,BAY,.192))
    for x in (-5.5,-2.45,0.,2.45,5.5):
        p.box("steel",(x,BAY/2,ROOF+.121),(.12,BAY,.165))
    p.layer="walls"
    rise=1.997
    for s in (-1,1):
        p.box("well",(s*(HALF+.154),BAY/2,(rise-DEPTH)/2),(.308,BAY,rise+DEPTH))
        p.box("dado",(s*(HALF+.016),BAY/2,-.945),(.035,BAY,1.39))
        p.box("mist",(s*(HALF+1.966),BAY/2,3.312),(.14,BAY,2.63))
        p.box("tread",(s*(HALF+.951),BAY/2,rise), (1.907,BAY,.146))
        p.box("well",(s*(HALF+.037),BAY/2,rise-.104),(.113,BAY,.19))
        p.box("cladding",(s*(HALF+.84),BAY/2,ROOF+.349),(2.44,BAY,.205))
        railing(p,(s*(HALF+.1),.29,rise+.073),(s*(HALF+.1),BAY-.5,rise+.073),h=.91,every=1.8)
        p.layer="fenders"
        for j in range(18):
            y=(j+.5)*BAY/18
            if j in (0,14,15):continue
            wood=(j%4==3 or j%5==2)
            # Timber runners and dark horizontal fenders alternate in G11.
            if wood:
                p.box("pad_edge",(s*(HALF-.069),y,.27),(.142,2.71,1.34))
            for k in range(7 if p.detail else 4):
                h=(1.3 if wood else 1.17)/(7 if p.detail else 4)
                p.box(("board" if k%3 else "pad_edge") if wood else "rubber_pad",
                      (s*(HALF-.14),y,-.337+(k+.5)*h),(.119 if wood else .238,2.62,h-.023))
            if p.detail:
                for dy in (-1.16,1.16):
                    p.box("steel",(s*(HALF-.067),y+dy,1.12),(.094,.083,.346))
                    p.rod("steel",(s*(HALF-.146),y+dy,1.007),(s*(HALF-.194),y+dy,1.007),.05,n=7)
        p.layer="gallery"
        for j in range(12):
            y=(j+.5)*(BAY/12)
            p.box("plate",(s*(HALF+1.826),y,3.27),(.27,.153,2.4))
            if j in (1,4,6,9,10):
                p.box("shade",(s*(HALF+1.86),y+1.01,3.059),(.15,1.302,2.001))
                p.box("transom",(s*(HALF+1.759),y+1.01,3.01),(.062,1.135,1.905))
                p.box("glass",(s*(HALF+1.712),y+1.01,3.342),(.044,.749,.539))
            p.box("flood",(s*6.192,y,ROOF+.046),(.238,1.65,.076))
        if p.detail:
            for i in range(4):
                x=s*(4.766+i*.166)
                p.rod("steel" if i<2 else "black",(x,.1,ROOF+.087),(x,BAY-.1,ROOF+.087),.061 if i==0 else .032,n=9)
            for z in (2.41,3.87,4.056):
                p.rod("cladding",(s*(HALF+1.646),.25,z),(s*(HALF+1.646),BAY-.15,z),.049,n=8)
            for j in range(28):
                y=(j+.5)*BAY/28
                p.box("transom",(s*(HALF+.148),y,1.59),(.328,.12,.10))
                p.box("well",(s*(HALF+.142),y+.063,1.662),(.298,.227,.093))
        p.layer="walls"
    p.layer="markings"
    for x in (-5.82,-2.38,2.38,5.82):
        p.box("stripe",(x,BAY/2,.0003-DEPTH),(.094,BAY-.62,.0007))
    for j in range(34):
        y=1.8+j*1.416
        p.box("rail",(0,y,.0004-DEPTH),(.083,.5,.0008))
        if p.detail:
            for s in (-1,1):
                p.box("dock",(s*6.52,y,.0002-DEPTH),(.494,1.21,.0006))
    p.layer="trestle"
    for a in range(6):
        theta=(a+.5)*tau/6
        x=DATA["hull_r"][4]*cos(theta)
        y=STAND+DATA["hull_r"][4]*sin(theta)
        p.rod("jack",(x,y,-DEPTH),(x,y,-1.248),.166,n=12)
        p.box("coaming",(x,y,-DEPTH+.086),(.572,.535,.167),theta)
        if p.detail:
            for s in (-1,1):
                p.beam("coaming",(x,y,-1.363),(x+s*.611*cos(theta),y+s*.611*sin(theta),-DEPTH),.124)
    hauling(p)
