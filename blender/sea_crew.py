"""Original anonymous rescue crew. Distance target 4–25 metres.

A generic hood, mask and thermal suit keep the figures distinct from any
individual in the photographs. Joint centres are in metres in the boat frame.
"""
from math import sin, cos, tau, pi
from mathutils import Vector, Matrix
from geometry import Part
from marine import shell,cable,ellipse,roundbox


def suit(p,hips,facing=0,post="helm"):
    swim=post=="swim"
    driver=post=="helm"
    diver=post in ("swim","diver")
    rot=Matrix.Rotation(facing,3,"Z")
    def at(v):
        return Vector(hips)+rot@Vector(v)
    def oval(mat,centre,dims):
        ellipse(p,mat,at(centre),dims,rot)
    def strip(mat,coords,r):
        cable(p,mat,list(map(at,coords)),r,6 if p.detail else 4)
    def patch(mat,point,dims):
        p.box(mat,at(point),dims,rotation=rot)
    p.layer="suit"
    shade="neoprene" if diver else "ash"
    rings=[]
    # Pelvis, abdomen, rib cage, arm holes and collar.
    for z,y,a,b in [(-.073,0,.125,.072),(.013,0,.172,.123),(.13,.015,.147,.105),
                    (.29,.032,.166,.126),(.416,.034,.199,.134),(.523,.022,.212,.101),
                    (.571,.036,.153,.084),(.591,.042,.075,.065)]:
        n=14 if p.detail else 8
        rings.append([at((a*cos(tau*k/n),y+b*sin(tau*k/n),z)) for k in range(n)])
    shell(p,shade,rings,True)
    p.rod("cuff",at((0,.045,.54)),at((0,.062,.648)),.078,.066,n=10)
    if post=="reception":
        from portrait import head
        # Turn in toward the carriage. The working party wears deck helmets,
        # while the swimmers and lookout retain their own mask geometry.
        p.layer="visor"
        frame=rot@Matrix.Rotation(pi,3,"Z")@Matrix.Rotation(pi/2,3,"X")
        head(p,1 if facing>0 else 2,at((0,.07,.709)),
             frame@Matrix.Rotation(.24 if facing>0 else -.19,3,"Y"),False)
        oval("ceramic",(0,.063,.788),(.119,.139,.078))
        oval("chalk",(0,.077,.77),(.123,.155,.016))
        oval("seal",(0,.063,.761),(.109,.132,.012))
        for side in (-1,1):
            oval("ear",(side*.094,.068,.699),(.021,.043,.053))
            strip("lap",[(side*.099,.081,.744),(side*.084,.097,.652),
                         (side*.05,.126,.611),(0,.134,.599)],.009)
            if p.detail:
                strip("signal",[(side*.035,-.07,.779),(side*.034,-.052,.824),
                     (side*.031,.008,.857),(side*.03,.066,.865),
                     (side*.032,.131,.854),(side*.035,.178,.825)],.007)
        patch("signal",(0,-.073,.792),(.083,.011,.019))
    else:
        oval("neoprene",(0,.075,.693),(.108,.124,.137))
        oval("cuff",(0,.12,.653),(.092,.092,.091))
        # Neoprene mask and face seal. The lookout's optical height is checked
        # independently against the solver's 1.65 m datum.
        p.layer="visor"
        for side in (-1,1):
            oval("strake",(side*.044,.177,.725),(.059,.038,.044))
            oval("visor",(side*.044,.195,.729),(.050,.027,.033))
            if p.detail:
                strip("rubber",[(side*.087,.17,.726),(side*.114,.065,.727),(side*.081,-.02,.737)],.012)
                strip("alloy",[(side*.022,.217,.743),(side*.06,.219,.741)],.0025)
        p.layer="suit"
        oval("cuff",(0,.207,.682),(.024,.023,.029))
        if diver:
            oval("seal",(0,.215,.637),(.045,.042,.039))
            strip("lap",[(.025,.226,.636),(.141,.224,.585),(.276,.08,.49),(.215,-.106,.317)],.017)
        else:
            oval("rov",(0,.07,.788),(.123,.138,.082))
            oval("seal",(0,.078,.772),(.13,.154,.023))
            patch("flash",(0,-.062,.798),(.112,.011,.021))
    p.layer="jacket"
    pfd="cuff" if diver else "life"
    for side in (-1,1):
        # Tapered buoyancy panels, shoulder webbing, chest straps.
        strip(pfd,[(side*.083,.116,.181),(side*.112,.141,.35),(side*.14,.093,.508),
                  (side*.121,.028,.553),(side*.117,-.077,.508)],[.064,.082,.06,.055,.062])
        if p.detail:
            strip("lap",[(side*.11,.123,.508),(side*.12,.184,.39),(side*.103,.2,.32),
                         (side*.088,.181,.182)],.013)
            patch("flash",(side*.11,.202,.386),(.065,.012,.026))
    for z in (.211,.281):
        patch("strake",(0,.198,z),(.284,.026,.027))
        patch("rib",(0,.217,z),(.05,.012,.041))
    patch("lap",(0,.128,.105),(.256,.035,.046))
    if diver:
        p.rod("rib",at((0,-.139,.061)),at((0,-.126,.512)),.096,n=12)
        oval("rov",(0,-.126,.515),(.093,.094,.066))
        for h in (.18,.37):
            p.rod("seal",at((0,-.135,h)),at((0,-.135,h+.042)),.104,n=12)
    elif post=="reception":
        def pad(mat,centre,dims,r=.026):
            roundbox(p,mat,at(centre),dims,r,facing)
        pad("life",(0,-.082,.352),(.337,.115,.364),.056)
        pad("lap",(0,-.14,.226),(.324,.019,.045))
        pad("lap",(0,-.14,.292),(.329,.019,.029))
        for side in (-1,1):
            x=side*.099
            pad("rescue",(x,-.139,.407),(.127,.03,.197))
            pad("flash",(x,-.154,.448),(.086,.01,.077))
            pad("life",(x,.136,.341),(.151,.109,.264),.044)
            pad("flash",(x,.214,.429),(.062,.015,.081))
            if p.detail:
                strip("life",[(x,-.091,.486),(x,-.045,.536),(x,.04,.554),(x,.114,.511)],.054)
                strip("cuff",[(x,-.153,.498),(x,-.108,.548),(x,.021,.605),(x,.137,.552),(x,.187,.477)],.011)
                for z in (.226,.292):
                    pad("rib",(side*.108,-.153,z),(.052,.018,.047))
        pad("cuff",(.116,.224,.352),(.069,.046,.093))
        strip("rubber",[(.132,.229,.383),(.141,.212,.501)],.005)
        pad("steel",(.116,.247,.364),(.043,.009,.02))
    else:
        patch("cuff",(0,-.087,.332),(.31,.078,.292))
        patch("flash",(0,-.129,.443),(.196,.016,.037))
        patch("signal",(0,-.133,.362),(.221,.014,.029))
    p.layer="limbs"
    for side in (-1,1):
        shoulder=(side*.199,.046,.474)
        if swim:
            elbow=(side*.31,.245,.427)
            hand=(side*.198,.481,.516)
            knee=(side*.145,.045,-.41)
            ankle=(side*.162,-.118,-.791)
        elif post=="reception":
            elbow=(side*.193,.173,.227)
            hand=(side*.106,.568,.241)
            knee=(side*.117,.061,-.381)
            ankle=(side*.128,-.032,-.776)
        elif driver:
            elbow=(side*.263,.222,.292)
            hand=(side*.144,.46,.423)
            knee=(side*.17,.386,-.143)
            ankle=(side*.19,.266,-.54)
        else:
            elbow=(side*.225,.145,.207)
            hand=(side*.132,.345,.095)
            knee=(side*.13,.38,-.125)
            ankle=(side*.15,.271,-.505)
        def limb(a,b,c,r):
            one,two,three=Vector(a),Vector(b),Vector(c)
            strip(shade,[one,one.lerp(two,.27),one.lerp(two,.84),two,
                         two.lerp(three,.3),two.lerp(three,.81),three],
                  [r*.90,r,r*.82,r*.73,r*.78,r*.53,r*.48])
            oval("cuff",b,(r*.841,r*.88,r*.87))
            if p.detail:
                strip("lap",[two.lerp(three,.76),two.lerp(three,.82)],[r*.61,r*.61])
        oval(shade,shoulder,(.071,.083,.083))
        limb(shoulder,elbow,hand,.074)
        oval("gloves",hand,(.047,.062,.041))
        limb((side*.087,0,0),knee,ankle,.098)
        x,y,z=ankle
        oval("rubber",(x,y+.063,z-.031),(.069,.127,.057))
        if post=="reception":
            for a,b,r in ((elbow,hand,.047),(knee,ankle,.063)):
                for t in (.19,.32,.72) if p.detail else (.72,):
                    start=Vector(a).lerp(Vector(b),t)
                    strip("ash" if t<.7 else "flash",
                          [start,Vector(a).lerp(Vector(b),t+.055)],
                          [r*(1.34-.58*t),r*(1.26-.54*t)])
            roundbox(p,"rubber",at((x,y+.063,z-.073)),(.137,.254,.03),.014,facing)
            if p.detail:
                for k in range(4):
                    dx=side*(.073+.021*k)
                    strip("gloves",[(dx,.572,.271),(dx,.622,.26),(dx,.626,.22),(dx,.61,.207)],.012)
                strip("rubber",[(side*.081,.55,.24),(side*.049,.58,.224)],.018)
        if swim:
            p.beam("neoprene",at(ankle),at((x,y-.184,z-.286)),.157,.037)


def aboard(p):
    suit(p,(.31,-.455,.93))
    suit(p,(-.41,1.21,.885),tau*.448,"bow")


def rescue_team(detail):
    # Two representations of a single responder, switched by the physical
    # swimmer-away and aboard states. Keep the mass in the solver.
    seat=Part("REC.Diver","Responder aboard",(0,0,0),["G88","G105"],detail)
    suit(seat,(-.646,-1.135,.823),-tau*.102,"diver")
    swimmer=Part("REC.Swimmer","Recovery swimmer",(0,0,0),["G11","G105"],detail)
    suit(swimmer,(0,0,-.517),0,"swim")
    swimmer.socket("eye",(0,.197,.208))
    return [seat,swimmer]
