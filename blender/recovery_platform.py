"""A rolling work deck in three stations for the dry rehearsal transfer.

G11 informs the yellow access steel and well gallery. The three receiving
places, rail transfer and lift height are specific to this game. In plan
the X axis is across the cabin and Y is the outward port normal.
"""
from math import pi
from geometry import Part
from marine import cable,roundbox
from well_deck import DATA,railing
from sea_crew import suit

# The vessel and stage share the floor datum. The bearings are allowed
# to settle relative to the frame as occupants are taken off the module.
STATION=DATA["exit_path"][3]
SPACING=DATA["exit_couch"][0]*1.6
EYE=2.027
FLOOR=EYE-.431
EVIDENCE=["G11","G29","G115","G118"]


def receiving(detail,i):
    name=str(i+1)
    p=Part("REC.Chair"+name,"Transfer carriage "+name,(0,0,0),EVIDENCE,detail)
    back=Part("REC.Back"+name,"Reclining litter "+name,(0,0,0),EVIDENCE,detail)
    p.layer="receiving"
    p.socket("hips",(0,0,0))
    # Omnidirectional recessed castors. Deck is 431 mm below the socket.
    for s in (-1,1):
        x=s*.179
        for y in (-.167,.103):
            p.rod("rubber_pad",(x-.022,y,-.386),(x+.022,y,-.386),.045,n=12)
            p.rod("steel",(x-.027,y,-.386),(x+.027,y,-.386),.026,n=8)
            if detail:
                p.rod("alloy",(x-.031,y,-.386),(x+.031,y,-.386),.012,n=6)
                for side in (-1,1):
                    p.box("gunmetal",(x+side*.026,y,-.368),(.006,.037,.05))
        roundbox(p,"coaming",(x,-.03,-.335),(.069,.342,.049),.017)
        if detail:
            p.rod("nickel",(x-.023,-.029,-.259),(x+.023,-.029,-.259),.026,n=12)
            p.rod("seal",(s*.238,.041,-.133),(s*.243,.041,-.133),.042,n=16)
            p.rod("steel",(s*.243,.041,-.133),(s*.247,.041,-.133),.022,n=6)
            cable(p,"lap",[(s*.19,-.115,-.29),(s*.232,-.104,-.238),
                           (s*.235,-.065,-.194),(s*.231,.015,-.167)],.009)
        p.beam("steel",(x,-.152,-.317),(x,.094,-.201),.037)
        p.beam("steel",(x,.094,-.317),(x,-.152,-.201),.037)
        p.rod("jack",(s*.203,.041,-.133),(s*.239,.041,-.133),.057,n=12)
        p.rod("alloy",(s*.213,.012,-.059),(s*.213,.041,-.136),.017,n=8)
    p.box("gunmetal",(0,-.042,-.203),(.469,.363,.045))
    roundbox(p,"ash",(0,-.042,-.149),(.465,.374,.084),.019)
    for k in range(i+1):
        p.box("ivory",(-.174+k*.052,-.23,-.153),(.026,.009,.051))
    back.layer="bolster"
    back.socket("pivot",(0,0,0))
    roundbox(back,"ash",(0,.395,-.163),(.464,.619,.101),.037)
    roundbox(back,"ash",(0,.691,-.143),(.327,.227,.106),.041)
    for s in (-1,1):
        x=s*.192
        if detail:
            roundbox(back,"cuff",(s*.19,.456,-.125),(.074,.424,.078),.034)
            cable(back,"trim",[(s*.224,.25,-.122),(s*.227,.286,-.11),
                                (s*.227,.627,-.11),(s*.217,.656,-.121)],.003)
            roundbox(back,"cuff",(s*.143,.721,-.104),(.046,.154,.061),.021)
        back.rod("haze",(x,.102,-.217),(x,.755,-.217),.02,n=9)
        back.beam("haze",(x,.102,-.217),(x,.037,-.081),.043)
        if detail:
            cable(back,"tape",[(s*.226,.172,-.18),(s*.259,.173,-.221),
                               (s*.217,.476,-.226)],.016,n=6)
            back.box("nickel",(s*.246,.265,-.226),(.041,.063,.019))
    return [p,back]


def receivers(detail):
    return [part for i in range(3) for part in receiving(detail,i)]


def landing(detail):
    p=Part("REC.Landing","Receiving team and rolling platform",(0,0,0),EVIDENCE,detail)
    p.socket("guide",(0.,DATA["exit_path"][2],EYE))
    for i in range(3):p.socket("dock"+str(i+1),((i-1)*SPACING,STATION,EYE))
    p.layer="chassis"
    for s in (-1,1):
        x=s*1.654
        for y in (2.531,4.842):
            p.rod("rubber_pad",(x-.081,y,.146),(x+.081,y,.146),.146,n=16 if detail else 8)
            p.rod("steel",(x-.096,y,.146),(x+.096,y,.146),.079,n=12)
            p.box("jack",(x,y,.297),(.276,.251,.049))
            p.rod("coaming",(x,y,.314),(x,y,1.524),.084,n=10)
            if detail:
                for side in (-1,1):
                    p.box("coaming",(x+side*.086,y,.226),(.014,.078,.165))
        p.box("coaming",(x,3.727,.388),(.161,2.563,.128))
        p.beam("jack",(x,2.53,.387),(x,4.84,1.473),.086)
        p.beam("jack",(x,4.83,.387),(x,2.53,1.473),.086)
        p.beam("jack",(x,2.53,.392),(0,2.53,1.469),.074)
        p.beam("jack",(x,4.798,.392),(0,4.798,1.463),.074)
    for y in (2.532,4.802):
        p.box("coaming",(0,y,.391),(3.46,.173,.129))
        p.box("coaming",(0,y,1.471),(3.774,.161,.139))
    # Central footwell under the receiving places. Both attendants stand
    # on lower outboard landings to work at the sliding guide.
    p.layer="platform"
    p.box("tread",(0,3.993,FLOOR-.041),(3.866,2.165,.082))
    p.box("coaming",(0,3.989,FLOOR-.112),(3.901,2.183,.081))
    p.box("tread",(0,2.648,FLOOR-.041),(.714,.525,.082))
    p.box("coaming",(0,2.648,FLOOR-.112),(.784,.532,.081))
    if detail:
        # Flush access covers and fasteners, outboard of the carriage tracks.
        for side in (-1,1):
            for x in (side*.545,side*1.536):
                for k in range(4):
                    y=3.199+.527*k
                    roundbox(p,"rib",(x,y,FLOOR+.00012),(.318,.505,.0002),.002)
                    p.box("antiskid",(x,y,FLOOR+.00026),(.31,.498,.0002))
                    for dx in (-.13,.13):
                        for dy in (-.224,.224):
                            p.rod("steel",(x+dx,y+dy,FLOOR+.0004),(x+dx,y+dy,FLOOR+.002),.009,n=6)
                    for dy in (-.05,0,.05):
                        p.box("rib",(x,y+dy,FLOOR+.0005),(.166,.012,.0003))
    # Stepped forward edge leaves room for the two attendants.
    for y in (DATA["exit_cross"]-.131,DATA["exit_cross"]+.131):
        p.box("steel",(0,y,FLOOR+.0001),(2.604,.042,.001))
    for i in range(3):
        for side in (-1,1):
            x=(i-1)*SPACING+side*.179
            start=2.422 if i==1 else DATA["exit_cross"]
            p.box("steel",(x,(start+STATION)*.5,FLOOR+.0001),(.04,STATION-start+.296,.001))
    for s in (-1,1):
        p.box("coaming",(s*1.05,2.64,.811),(1.22,.557,.107))
        p.box("tread",(s*1.05,2.642,.879),(1.189,.544,.034))
        for y in (2.42,2.868):
            p.beam("coaming",(s*1.684,2.531,.392),(s*.608,y,.82),.078)
        # Fixed handhold and restraint release lever.
        x=s*.407
        p.box("jack",(x,2.697,1.245),(.068,.068,1.495))
        p.box("coaming",(x,2.647,1.908),(.068,.458,.104))
        p.rod("steel",(x,2.283,1.994),(x,2.823,1.994),.034,n=8)
        p.rod("rubber",(x,2.493,1.994),(x,2.72,1.994),.04,n=8)
        p.box("guard",(x,2.311,1.99),(.088,.084,.084))
        x=s*1.873
        railing(p,(x,3.04,1.599),(x,5.046,1.599),1.032,.65,.023,"rail")
        railing(p,(s*1.863,5.041,1.599),(s*.472,5.041,1.599),1.032,.65,.023,"rail")
        if detail:
            posts=[(x,3.04+2.006*k/3) for k in range(4)]
            posts.extend([(s*.472,5.041),(s*1.1675,5.041)])
            for u,v in posts:
                roundbox(p,"gunmetal",(u,v,FLOOR+.009),(.117,.107,.018),.008)
                p.rod("jack",(u,v,FLOOR+.016),(u,v,FLOOR+.112),.038,n=12)
                for dx in (-.043,.043):
                    p.rod("alloy",(u+dx,v,FLOOR+.018),(u+dx,v,FLOOR+.025),.009,n=6)
                for z in (2.074,2.631):
                    p.rod("rail",(u,v,z-.036),(u,v,z+.028),.033,n=12)
            for j in range(10):
                p.box("stripe",(s*1.931,3.041+.209*j,1.495),(.012,.098,.078))
    for j in range(7):
        y=5.098+.183*j
        h=1.525-.212*j
        p.box("tread",(0,y,h),(.796,.189,.064))
        p.box("rail",(0,y+.088,h+.001),(.795,.016,.061))
    for s in (-1,1):
        x=s*.429
        p.beam("coaming",(x,5.011,1.522),(x,6.311,.023),.064)
        railing(p,(x,5.052,1.552),(x,6.30,.085),1.091,.74,.021,"rail")
    # Short guide and roller tracks stay out of the pressure seal.
    p.layer="guide"
    for s in (-1,1):
        p.beam("coaming",(s*.301,1.945,1.836),(s*.301,2.393,1.836),.069)
        p.beam("coaming",(s*.301,1.996,1.784),(s*.301,2.616,1.508),.057)
    for j in range(4):
        y=2.01+j*.108
        p.rod("roller",(-.28,y,1.859),(.28,y,1.859),.049,n=12 if detail else 8)
    p.layer="team"
    for s in (-1,1):
        suit(p,(s*.976,2.583,1.76),s*pi*.5,"reception")
    return p
