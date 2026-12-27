"""Rehearsal crew with CC0 neutral head surfaces. Flight garment cues from G112–118.

Local +Y points from pelvis to head, +Z is the chest normal. Torso,
thighs and boots articulate about paired joints for assisted transfer.
Dimensions are estimates for the G29 aperture, not anthropometric records.
"""
from math import cos,sin,tau
from mathutils import Vector,Matrix
from geometry import Part,FINISH
from marine import cable,shell,ellipse,roundbox

REFERENCES=["G29","G112","G113","G114","G115","G116","G117","G118"]
FINISH.update(dict(
    pressure=("e4e0ce",.02,.79), gusset=("bab9af",.04,.71), welting=("254498",.02,.64),
    tape=("243251",.015,.8), collar=("304d9c",.71,.29), nickel=("a3afbc",.73,.25),
    valve=("2971c6",.44,.27), comfort=("2f3237",.01,.82), lace=("c8c5bc",.08,.75),
    palm=("34353b",.06,.7), wrist=("4e6671",.56,.39),
    rust_band=("bb5427",.08,.55), leaf_band=("257969",.06,.61), sky_band=("447acb",.1,.55),
))
BANDS=["rust_band","leaf_band","sky_band"]


def tube(p,mat,profile,side=0.,rib=0.,start=True):
    rows=[]
    n=20 if p.detail else 10
    for j,(y,z,w,h) in enumerate(profile):
        row=[]
        for k in range(n):
            a=k*tau/n
            f=1.+rib*sin(3*a+j*.25)*cos(j*.96+a)
            row.append((side+f*w*cos(a),y,z+f*h*sin(a)))
        rows.append(row)
    shell(p,mat,rows,not start)


def helmet(p,i):
    from portrait import head
    # The rear fabric extends above the neck seal. The upper visor is
    # represented by its raised frame in this crew recovery study.
    p.layer="hood"
    tube(p,"cap",[(.481,.018,.087,.078),(.523,.022,.087,.079),(.58,.017,.066,.062),(.628,.024,.058,.055)])
    tube(p,"pressure",[(.511,-.018,.111,.078),(.584,-.021,.119,.075),
                      (.683,-.026,.117,.066),(.74,-.017,.104,.049),(.77,.004,.074,.026)],rib=.034)
    p.layer="helmet"
    for y,r,w,mat in [(.48,.12,.017,"tape"),(.493,.129,.012,"nickel"),
                      (.505,.132,.015,"collar"),(.52,.133,.006,"nickel"),(.526,.125,.009,"cap")]:
        p.rod(mat,(0,y,.023),(0,y+w,.023),r,n=36 if p.detail else 16)
    for s in (-1,1):
        pts=[(s*.12,.509,.039),(s*.127,.577,.014),(s*.119,.682,.002),
             (s*.092,.746,.013),(s*.053,.783,.026),(0,.793,.032)]
        cable(p,"collar",pts,.013)
        cable(p,"nickel",[(x,y,z+.011) for x,y,z in pts],.004)
        for off,r,mat in ((.121,.032,"nickel"),(.131,.023,"collar"),(.14,.01,"steel")):
            p.rod(mat,(s*off,.602,.018),(s*(off+.011),.602,.018),r,n=16 if p.detail else 10)
    if p.detail:
        for j in range(16):
            a=tau*j/16
            p.rod("chrome",(.126*cos(a),.512,.023+.126*sin(a)),
                  (.135*cos(a),.512,.023+.135*sin(a)),.0034,n=7)
    p.box("nickel",(0,.518,.153),(.053,.024,.012))
    p.box("gunmetal",(0,.519,.161),(.032,.012,.007))
    p.layer="crew"
    rotation=Matrix.Rotation((-.15,.12,-.19)[i],3,"Y")@Matrix.Rotation((.22,.14,.18)[i],3,"X")
    head(p,i,Vector((0,.659,.029)),rotation)


def garment(p,points,radii,seed,folds,aspect=1.):
    """Tailored rings with overlapping compression creases, pulled flat along seams."""
    count=folds*(5 if p.detail else 3)
    n=22 if p.detail else 12
    sections=[]
    for j in range(count+1):
        t=j/count
        seg=min(int(t*(len(points)-1)),len(points)-2)
        u=t*(len(points)-1)-seg
        a,b=map(Vector,points[seg:seg+2])
        centre=a.lerp(b,u)
        axis=(b-a).normalized()
        if j==0:
            side=Vector((1,0,0))
        side=(side-axis*side.dot(axis)).normalized()
        up=side.cross(axis)
        base=radii[seg]*(1-u)+radii[seg+1]*u
        row=[]
        for k in range(n):
            angle=tau*k/n
            # A skewed ridge with a narrow valley, broken up around the limb.
            q=t*tau*folds+seed+.91*sin(angle*2+seed+t*8)+1.1*cos(angle+seed)+.54*sin(t*13)
            roll=.057*sin(q)-.025*cos(2*q)+.02*cos(4*angle+t*12)
            if p.layer=="sleeve" and folds==6 and .26<t<.86:
                roll*=.33
            pressure=.7+.26*cos(3*angle+q*.31)
            r=base*(1+roll*pressure*min(1,8*t,8*(1-t)))
            row.append(centre+r*(cos(angle)*side+aspect*sin(angle)*up))
        sections.append(row)
    shell(p,"pressure",sections)


def arm(p,s,i):
    shoulder=Vector((s*.201,.409,.034))
    elbow=Vector((s*.221,.15,.051))
    # Keep hands inside the finite bore but stagger grip, height and inclination.
    high=s==(-1,1,1)[i]
    y=(.196,.208,.201)[i]+(.043 if high else -.041)
    wrist=Vector((s*(.082,.094,.081)[i],y,.184 if high else .179))
    a,b,c=shoulder,elbow,wrist
    p.layer="sleeve"
    ellipse(p,"pressure",a,(.081,.091,.083))
    ellipse(p,"gusset",b,(.067,.069,.066))
    garment(p,[a,a.lerp(b,.5),b],[.081,.076,.067],s+i,6)
    garment(p,[b,b.lerp(c,.5),c],[.068,.062,.045],s-i,5)
    p.layer="web"
    # Shoulder patches and elbow load restraint tapes.
    for t,r,w,mat in [(.29,.084,.046,"welting"),(.34,.084,.105,BANDS[i]),
                       (.45,.082,.04,"welting"),(.799,.075,.06,"tape")]:
        p.rod(mat,a.lerp(b,t),a.lerp(b,t+w),r,r-.0007,n=20 if p.detail else 10)
    edge=[a+Vector((s*.049,.05,.047)),a.lerp(b,.24)+Vector((s*.068,0,.053)),
          a.lerp(b,.52)+Vector((s*.071,0,.043)),b+Vector((s*.065,0,.03)),
          b+Vector((s*.04,-.041,.054)),c+Vector((s*.021,-.045,.02))]
    cable(p,"welting",edge,.006,n=7)
    if p.detail:
        cable(p,"lace",[v+Vector((s*.005,0,.004)) for v in edge],.0025,n=5)
        for j in range(4):
            u=.52+.067*j
            p.rod("welting",a.lerp(b,u),a.lerp(b,u+.015),.079-.011*(u-.5),n=16)
    p.layer="glove"
    for t,w,r,mat in [(.62,.048,.064,"welting"),(.69,.071,.06,"collar"),(.76,.042,.057,"nickel"),
                      (.8,.082,.054,"tape"),(.878,.025,.053,"chrome")]:
        p.rod(mat,b.lerp(c,t),b.lerp(c,t+w),r,n=18 if p.detail else 10)
    # One glove rests over the other, fingers draped inward along the
    # abdomen. The thumb slopes down the index finger.
    ellipse(p,"pressure",c,(.046,.041,.036))
    centre=Vector((s*.057,c.y-.003,c.z+.008))
    ellipse(p,"pressure",centre,(.037,.04,.028))
    for j in range(4):
        y=c.y-.031+.019*j
        tip=(-.017,-.035,-.043,-.032)[j]+(.01 if i==1 else 0)
        z=c.z+.023-.002*abs(j-1)
        bend=.015 if high else .008
        pts=[(s*.056,y,z),(s*.024,y-.005,z+.003),
             (s*(tip+.012),y-.009,z-.004),(s*tip,y-.011,z-bend)]
        cable(p,"pressure",pts,[.011,.0108,.0101,.0083],n=8 if p.detail else 5)
        if p.detail:
            cable(p,"gusset",[pts[1],pts[2]],.0104,n=7)
            cable(p,"wrist",[pts[3],(s*(tip-.004),y-.011,z-bend-.005)],.008,n=6)
    cable(p,"pressure",[(s*.085,c.y+.018,c.z+.017),(s*.057,c.y+.033,c.z+.022),
                        (s*.024,c.y+.026,c.z+.027)],.012,n=8)


def insignia(p,i):
    # Illustrative field patches. Raised borders are sewn into the chest panel.
    x,y=-.077,.386
    for r,z,mat in ((.036,.134,"tape"),(.031,.137,"gilt"),(.028,.14,"welting")):
        p.rod(mat,(x,y,z-.013),(x,y,z),r,n=22 if p.detail else 10)
    if p.detail:
        cable(p,"ivory",[(x-.017,y-.012,.142),(x+.005,y+.016,.142),
                         (x+.01,y-.012,.142),(x+.005,y-.003,.142),(x-.017,y-.012,.142)],.0021,5)
        for k in range(3):
            ellipse(p,"ivory",(x-.011+.01*k,y+.015-.005*k,.143),(.0025,.0025,.0025))
    # Small tricolour on the opposite shoulder panel.
    x=.077
    p.box("tape",(x,y,.127),(.072,.052,.016))
    for j,mat in enumerate(("saffron","white","india_green")):
        p.box(mat,(x,y+(1-j)*.014,.136),(.063,.014,.003))
    if p.detail:
        rim=[(x+.0059*cos(tau*j/24),y+.0059*sin(tau*j/24),.138) for j in range(25)]
        cable(p,"chakra",rim,.00051,n=4)
        for pt in rim[:-1]:
            p.rod("chakra",(x,y,.138),pt,.00018,n=4)
    else:
        p.rod("chakra",(x,y,.137),(x,y,.139),.0057,n=12)
    p.box("tape",(x,.34,.14),(.069,.023,.014))
    for j in range(i+1):
        p.box("ivory",(.055+j*.015,.34,.148),(.008,.015,.003))


def torso(i,detail):
    p=Part("REC.Suit"+str(i+1),"Pressure suit "+str(i+1),(0,0,0),REFERENCES,detail)
    p.socket("hips",(0.,0.,0.))
    p.socket("flange",(0.,.515,.023))
    p.socket("crown",(0.,.799,.022))
    p.layer="torso"
    tube(p,"pressure",[
        (-.094,0,.109,.077),(-.036,.004,.159,.101),(.027,.009,.166,.111),
        (.088,.019,.156,.126),(.132,.022,.161,.118),(.173,.019,.159,.126),
        (.203,.022,.169,.126),(.244,.022,.17,.129),(.29,.019,.181,.133),
        (.35,.017,.184,.134),(.418,.008,.203,.124),(.451,.009,.204,.105),
        (.486,.012,.161,.094),(.51,.016,.116,.077)],rib=.031)
    p.layer="harness"
    for k in range(2):
        y=.262+.021*k
        cable(p,"gusset",[(-.087,y,.131),(-.042,y-.006,.147),(.021,y+.004,.148),(.08,y,.136)],.006)
    for side in (-1,1):
        path=[(side*.022,.077,.144),(side*.06,.17,.143),(side*.106,.284,.132),
              (side*.14,.384,.105),(side*.143,.463,.082),(side*.095,.489,.078)]
        cable(p,"tape",path,.014)
        cable(p,"nickel",[(x,y,z+.013) for x,y,z in path],.0028,5)
        cable(p,"welting",[(side*.092,.475,.089),(side*.149,.477,.071),
                           (side*.194,.47,.091),(side*.212,.426,.117)],.007)
        if detail:
            # Tabs, zipper teeth and compression webbing under the placket.
            for k in range(11):
                t=k/11
                x=side*(.074+.038*t)
                y=.212+.093*t
                z=.146-.016*t
                p.rod("nickel",(x,y,z),(x+side*.008,y-.002,z),.002,n=5)
            p.rod("wrist",(side*.133,.325,.109),(side*.133,.325,.133),.011,n=14)
            p.rod("tape",(side*.133,.325,.132),(side*.133,.325,.136),.007,n=12)
    p.box("tape",(0,.329,.153),(.091,.022,.011))
    p.box("steel",(0,.33,.16),(.045,.014,.005))
    p.box("tape",(0,.065,.137),(.133,.026,.019))
    p.box("wrist",(0,.068,.148),(.036,.031,.011))
    for z,size,d,mat in ((.132,.044,.022,"tape"),(.152,.038,.02,"nickel"),
                         (.167,.034,.022,"valve"),(.188,.023,.008,"collar")):
        p.rod(mat,(0,.39,z),(0,.39,z+d),size,n=16 if detail else 9)
    if detail:
        for j in range(8):
            a=j*tau/8
            p.rod("alloy",(.033*cos(a),.39+.033*sin(a),.187),
                  (.033*cos(a),.39+.033*sin(a),.192),.003,n=5)
        p.rod("rail",(0,.39,.196),(0,.39,.199),.007,n=8)
    insignia(p,i)
    for s in (-1,1): arm(p,s,i)
    helmet(p,i)
    return p


def legs(i,detail):
    name=str(i+1)
    p=Part("REC.Thigh"+name,"Upper legs "+name,(0,0,0),REFERENCES,detail)
    p.socket("knee",(0,-.412,0))
    b=Part("REC.Boot"+name,"Lower legs "+name,(0,0,0),REFERENCES,detail)
    b.socket("ankle",(0,-.383,0))
    for s in (-1,1):
        x=s*.093
        p.layer="lap"
        garment(p,[(x,-.43,.001),(x,-.32,.005),(x,-.21,0),(x,-.099,.001),(x,.013,0)],
                [.059,.085,.087,.092,.079],i+s,6,1.05)
        for offset in (-.012,.012):
            cable(p,"welting",[(x+s*.074,-.381,offset),(x+s*.089,-.24,offset),
                               (x+s*.097,-.149,offset),(x+s*.086,.017,offset)],.006,n=6)
        p.rod("tape",(x,-.215,0),(x,-.19,0),.091,n=18)
        p.rod("welting",(x,-.211,0),(x,-.194,0),.092,n=18)
        # Reinforced outer thigh pocket and its raised flap.
        roundbox(p,"gusset",(x+s*.077,-.282,.009),(.038,.118,.111),.018)
        p.box("pressure",(x+s*.097,-.251,.009),(.008,.047,.101))
        b.layer="leg"
        ellipse(b,"pressure",(x,0,0),(.079,.081,.078))
        garment(b,[(x,-.379,0),(x,-.292,0),(x,-.21,.003),(x,-.114,.004),(x,-.043,0),(x,.024,0)],
                [.055,.064,.071,.075,.07,.064],i-s,8)
        cable(b,"welting",[(x+s*.066,.02,.034),(x+s*.078,-.125,.008),
                            (x+s*.07,-.23,.011),(x+s*.06,-.34,.016)],.007,n=6)
        # Curved patches over the knees with bound edges.
        ellipse(b,"gusset",(x,-.01,.047),(.068,.067,.034))
        ellipse(b,"pressure",(x,-.011,.056),(.064,.061,.027))
        for y,r in ((-.098,.08),(-.289,.069),(-.332,.066)):
            b.rod("welting" if y>-.3 else "tape",(x,y,0),(x,y+.014,0),r,n=18 if detail else 10)
        for side in (-1,1):
            cable(b,"tape",[(x+side*.031,-.11,.073),(x+side*.031,-.178,.07),
                            (x+side*.027,-.26,.061)],.005,5)
        if detail:
            for j in range(7):
                y=-.114-j*.02
                z=.076-.0016*j
                for k in (-1,1):
                    b.rod("lace",(x-.031*k,y,z),(x+.031*k,y-.017,z-.002),.003,n=5)
        b.layer="boot"
        tube(b,"comfort",[(-.449,.061,.062,.13),(-.422,.061,.066,.132),
                          (-.402,.062,.065,.132),(-.378,.032,.064,.096),
                          (-.352,-.003,.062,.064),(-.313,0,.056,.056)],x)
        ellipse(b,"seal",(x,-.418,.128),(.064,.035,.068))
        for k in range(3 if detail else 1):
            z=.082+.022*k
            cable(b,"ash",[(x-.06,-.406,z),(x-.036,-.38-.004*k,z),
                          (x+.036,-.38-.004*k,z),(x+.06,-.406,z)],.005,n=5)
        roundbox(b,"palm",(x,-.448,.057),(.133,.033,.274),.012)
        # Keep heel and toe bearing levels identical on both tiers.
        for j in range(0,9,1 if detail else 4):
            b.box("comfort",(x,-.468,-.052+.026*j),(.104,.009,.011 if detail else .027))
    return [p,b]


def pressure_suits(detail):
    return [part for i in range(3) for part in (torso(i,detail),*legs(i,detail))]
