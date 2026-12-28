"""Original, seated rehearsal staff and adjustable swivel chair, in metres."""
from math import pi,cos,sin,tau
from mathutils import Matrix,Vector
from geometry import Part,FINISH
from marine import ellipse,shell,roundbox,cable
from suit_fabric import GarmentPart
from portrait import head

BASIS="G49, F28-30. Generic staff, office chair and posture. Head surface REC.Face."
FINISH.update(dict(
    seatCloth=("252935",.02,.91), chairRail=("6f7679",.18,.45),
    cotton0=("dcdddf",0.,.87),cotton1=("8dacc7",0.,.87),cotton2=("c6b9c3",0.,.87),
    inkPants=("273043",0.,.86), chestCard=("f7f2e8",0.,.84),
    stripe=("366291",0.,.74),hair=("211e21",0.,.84),
))


def seat(detail):
    p=Part("MCC.Seat","Swivel chair",(0,0,0),BASIS,detail)
    p.layer="base"
    for i in range(5):
        a=tau*i/5
        x=.298*cos(a)
        y=.298*sin(a)
        p.beam("rubber",(0,0,.148),(x,y,.094),.051,.043)
        p.rod("rubber",(x,y,.032),(x,y,.112),.023,n=7)
        p.rod("seal",(x-.029,y,.032),(x+.029,y,.032),.032,n=8)
    p.rod("seal",(0,0,.099),(0,0,.301),.061,.045,n=10)
    p.rod("chairRail",(0,0,.28),(0,0,.411),.038,n=8)
    p.layer="seat"
    roundbox(p,"seal",(0,0,.387),(.453,.424,.065),.039)
    roundbox(p,"seatCloth",(0,.014,.443),(.494,.463,.093),.047)
    p.layer="back"
    sections=[]
    for z,half,y,r in [(.431,.105,-.225,.025),(.506,.171,-.225,.035),(.603,.214,-.229,.034),
                       (.844,.247,-.298,.028),(.928,.229,-.306,.029),(.957,.175,-.309,.024)]:
        sections.append([(half*cos(a),y+r*sin(a)+.036*cos(a)**2,z)
                         for a in (tau*i/(16 if detail else 8) for i in range(16 if detail else 8))])
    shell(p,"seatCloth",sections,True)
    cable(p,"seal",[(0,-.11,.39),(0,-.23,.423),(0,-.25,.472),(0,-.26,.52)],.034,n=6)
    for s in (-1,1):
        x=s*.272
        cable(p,"seal",[(s*.14,0,.403),(x,.019,.422),(x,.029,.621),(x,-.03,.656)],.021,n=6)
        roundbox(p,"rubber",(x,.012,.668),(.063,.262,.037),.013)
        cable(p,"chairRail",[(x*.62,-.264,.717),(x*.56,-.27,.62),(x*.46,-.259,.543),
                             (x*.37,-.262,.529),(0,-.273,.528)],.015,n=6)
    if detail:
        for i in range(3):
            z=.582+i*.041
            p.box("seal",(0,-.271-i*.013,z),(.232,.015,.015))
    return p


def operator(detail,i):
    p=GarmentPart("MCC.OP"+str(i),"Console operator",(0,0,0),BASIS,detail)
    p.layer="torso"
    cloth="cotton"+str(i)
    skin="skin"+str(i)
    n=18 if detail else 10
    def tube(mat,bands):
        shell(p,mat,[[(rx*cos(a),y+ry*sin(a),z) for a in (tau*k/n for k in range(n))]
                     for z,y,rx,ry in bands],True)
    shape=(1.,.94,.975)[i]
    tube(cloth,[(z,y,w*shape,d) for z,y,w,d in [(.558,0,.15,.11),(.646,.004,.151,.103),
        (.658,.011,.161,.115),(.705,.021,.155,.103),(.828,.037,.163,.116),
        (.926,.046,.196,.118),(.988,.049,.202,.102),(1.012,.047,.151,.089),(1.039,.053,.083,.067)]])
    p.rod(skin,(0,.048,1.008),(0,.07,1.119),.063,.055,n=n)
    p.socket("Neck",(0,.069,1.071))
    tube(cloth,[(1.006,.047,.091,.074),(1.062,.055,.071,.067),(1.057,.055,.059,.057)])
    for s in (-1,1):
        cable(p,"stripe",[(.036*s,.003,1.055),(.077*s,.064,1.039),(.091*s,.122,.982),(.018*s,.152,.829)],.005,n=5)
    p.box("stripe",(0,.158,.796),(.086,.014,.101))
    p.box("chestCard",(0,.166,.807),(.071,.007,.064))
    p.layer="lap"
    ellipse(p,"inkPants",(0,.015,.542),(.173,.141,.076))
    for s in (-1,1):
        # Slightly different footrests and forearm angles on neighbouring desks.
        x=s*.108
        bent=.021*((i+int(s))%3-1)
        leg=[(s*.081,.041,.561),(x,.252,.55),(x,.4,.508),(x,.42,.465),(x+s*.016,.455+bent,.285),(x+s*.021,.421+bent,.105)]
        cable(p,"inkPants",leg,[.084,.075,.070,.071,.062,.046],n=12 if detail else 7)
        roundbox(p,"seal",(x+s*.021,.478+bent,.037),(.102,.231,.074),.035)
        ellipse(p,"seal",(x+s*.021,.449+bent,.086),(.053,.077,.06))
        p.layer="sleeve"
        a=(s*.177*shape,.038,.93)
        b=(s*.23,.137,.736)
        wrist=(s*(.13 if s==1 else .078),.456+bent,.796)
        cable(p,cloth,[a,(s*.217,.061,.878),(s*.215,.126,.758),b,
                       (s*.219,.209,.753),(s*.165,.355,.787),wrist],
              [.075,.072,.061,.063,.059,.05,.037],n=10 if detail else 7)
        ellipse(p,cloth,(s*.183*shape,.054,.931),(.071,.073,.069))
        p.rod(cloth,(s*.151,.419+bent,.794),wrist,.045,.043,n=10)
        p.layer="glove"
        end=(s*.089,.558+bent,.791)
        cable(p,skin,[wrist,(s*.097,.534+bent,.805),end],[.029,.038,.028],n=8)
        if detail:
            for digit in range(4):
                u=s*(.061+digit*.017)
                p.rod(skin,(u,.547+bent,.796),(u,.611+bent-.006*abs(digit-1),.776),.009,.007,n=6)
            p.rod(skin,(s*.078,.523+bent,.804),(s*.033,.569+bent,.787),.012,.009,n=6)
        else:
            p.box(skin,(s*.086,.577+bent,.781),(.067,.066,.02))
        p.layer="lap"
    return p


def portrait(detail,i):
    p=GarmentPart("MCC.Head"+str(i),"Rehearsal controller",(0,0,0),BASIS,detail)
    p.layer="crew"
    # Neutral face in the same CC0 subset as the recovery team.
    pose=Matrix.Rotation(pi,3,"Z")@Matrix.Rotation(pi/2,3,"X")
    head(p,i,Vector((0,.02,.125)),pose,False)
    ellipse(p,"hair",(0,-.016,.166),(.093,.111,.071))
    if i==1:
        ellipse(p,"hair",(0,-.115,.114),(.055,.051,.062))
        cable(p,"hair",[(0,-.117,.11),(0,-.138,.042),(0,-.126,-.053)],[.032,.029,.015])
    if i==2:
        for s in (-1,1):
            pts=[(s*(.036+.029*cos(tau*k/12)),.116,.124+.018*sin(tau*k/12)) for k in range(13)]
            cable(p,"plinth",pts,.0017,n=5)
            cable(p,"plinth",[(s*.066,.116,.126),(s*.076,.085,.127),(s*.083,.009,.121)],.0018,n=4)
        p.rod("plinth",(-.008,.114,.128),(.008,.114,.128),.0015,n=4)
    # Single-ear wired intercom.
    ellipse(p,"carbon",(.082,0,.106),(.022,.027,.032))
    cable(p,"carbon",[(.091,.015,.095),(.087,.052,.08),(.069,.096,.062),(.035,.127,.06)],.003,n=5)
    ellipse(p,"seal",(.033,.124,.058),(.007,.009,.008))
    return p
