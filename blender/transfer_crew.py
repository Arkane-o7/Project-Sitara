"""Three original rehearsal crew. Flight garment cues from G112–118.

Local +Y points from pelvis to head, +Z is the chest normal. Torso,
thighs and boots articulate about paired joints for assisted transfer.
Dimensions are estimates for the G29 aperture, not anthropometric records.
"""
from math import cos,sin,tau,pi
from mathutils import Vector,Matrix
from geometry import Part,FINISH
from marine import cable,shell,ellipse,roundbox

REFERENCES=["G29","G112","G113","G114","G115","G116","G117","G118"]
FINISH.update(dict(
    pressure=("e4e0ce",.02,.79), gusset=("bab9af",.04,.71), welting=("254498",.02,.64),
    tape=("243251",.015,.8), collar=("304d9c",.71,.29), nickel=("a3afbc",.73,.25),
    valve=("2971c6",.44,.27), comfort=("2f3237",.01,.82), lace=("c8c5bc",.08,.75),
    palm=("34353b",.06,.7), shield=("213841",.56,.125), glow=("97beca",.58,.18),
    visorRim=("444d59",.47,.35), wrist=("4e6671",.56,.39),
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
    # Integrated soft hood above a metallic pressure ring, a closed
    # transparent shell approximated by an opaque reflective outer face.
    # Avoid reproducing an identifiable face, insignia or a commercial mark.
    p.layer="hood"
    x=0.
    tube(p,"pressure",[(.486,.018,.089,.096),(.56,.037,.115,.117),(.621,.038,.124,.128),
                       (.686,.039,.133,.124),(.737,.038,.112,.106),(.774,.028,.087,.084),
                       (.799,.022,.041,.041)])
    for j in (-1,1):
        cable(p,"tape",[(j*.116,.527,.021),(j*.118,.62,-.031),
                        (j*.113,.717,-.017),(j*.059,.776,.018)],.012,n=6)
    p.layer="helmet"
    # Neck flange and lower seals.
    for y,r,w,mat in [(.482,.122,.021,"tape"),(.499,.129,.015,"nickel"),
                      (.515,.135,.017,"collar"),(.534,.132,.009,"nickel")]:
        p.rod(mat,(x,y,.023),(x,y+w,.023),r,n=24 if p.detail else 12)
    rings=[]
    n=26 if p.detail else 14
    m=16 if p.detail else 9
    def visor(t,a,b=0.):
        # Taper the visible segment from ear pivots to the crown.
        shape=cos((t-.48)*pi*.646)
        width=.14*shape+.003
        y=.521+.269*t
        roll=.159*shape
        return (sin(a)*width,y,.047+cos(a)*roll+b)
    for k in range(m+1):
        t=k/m
        rings.append([visor(t,1.712-3.424*j/n) for j in range(n+1)])
    shell(p,"shield",rings)
    for k in (0,m):
        cable(p,"visorRim",[visor(k/m,1.709-3.418*j/n,.0015) for j in range(n+1)],.009,n=6)
    for s in (-1,1):
        cable(p,"visorRim",[visor(j/m,s*1.706,.001) for j in range(m+1)],.007,n=6)
        p.rod("nickel",(s*.127,.651,.029),(s*.145,.651,.029),.033,n=12)
        p.rod("collar",(s*.145,.651,.029),(s*.15,.651,.029),.023,n=10)
        if p.detail:
            p.rod("chrome",(s*.15,.651,.029),(s*.151,.651,.029),.008,n=8)
    # Moulded ridge and flexible visor-cover seam.
    cable(p,"pressure",[visor(.939,1.706-3.412*k/n,.005) for k in range(n+1)],.014,n=6)
    if p.detail:
        cable(p,"nickel",[visor(.904,1.7-3.4*k/n,.005) for k in range(n+1)],.004,n=5)
    p.box("nickel",(0,.53,.147),(.048,.027,.012))
    p.box(BANDS[i],(0,.539,.155),(.031,.012,.006))


def arm(p,s,i):
    shoulder=Vector((s*.201,.411,.032))
    elbow=Vector((s*.227,.141,.061))
    wrist=Vector((s*.081,.219,.193))
    a,b,c=shoulder,elbow,wrist
    p.layer="sleeve"
    # Overlapping sleeves at the elbow. Folds shorten on the inside bend.
    elbow_top=Vector((s*.226,.129,.121))
    ellipse(p,"pressure",a,(.077,.092,.081))
    ellipse(p,"gusset",b,(.069,.069,.069))
    def sleeve(v,w,large,small):
        count=18 if p.detail else 7
        points=[v.lerp(w,j/count) for j in range(count+1)]
        radii=[(large+(small-large)*j/count)*(1.+.067*sin(j*2.76+.5)) for j in range(count+1)]
        cable(p,"pressure",points,radii,n=12 if p.detail else 7)
    sleeve(a,b,.079,.066)
    sleeve(b,c,.067,.046)
    p.layer="web"
    for u,v in ((.19,.245),(.28,.305),(.683,.711),(.78,.804)):
        p.rod("tape",a.lerp(b,u),a.lerp(b,v),.083-.0145*u,n=14 if p.detail else 8)
    p.rod(BANDS[i],a.lerp(b,.332),a.lerp(b,.487),.081,n=16 if p.detail else 8)
    p.rod("welting",b.lerp(c,.613),b.lerp(c,.722),.056,n=12)
    if p.detail:
        cable(p,"tape",[a+Vector((s*.039,.013,.069)),a.lerp(b,.51)+Vector((s*.062,0,.044)),
              b+Vector((s*.059,-.01,.036)),elbow_top+Vector((s*.039,0,0)),c+Vector((s*.013,-.032,.03))],.005,n=5)
        cable(p,"nickel",[a+Vector((s*.052,.003,.061)),
              b+Vector((s*.066,-.01,.033)),c+Vector((s*.031,-.027,.018))],.003,n=5)
    p.layer="glove"
    p.rod("collar",b.lerp(c,.771),b.lerp(c,.83),.056,n=14)
    p.rod("wrist",b.lerp(c,.833),b.lerp(c,.941),.052,n=14)
    ellipse(p,"pressure",c,(.048,.039,.032))
    hand=Vector((s*.052,.221,.207))
    ellipse(p,"gusset",hand,(.041,.047,.032))
    for j in range(4 if p.detail else 2):
        y=.194+.018*j if p.detail else .205+.035*j
        tip=.014+abs(j-1.5)*.006
        cable(p,"palm",[(s*.053,y,.222),(s*.031,y,.225),(s*tip,y+.001,.214),
                        (s*tip,y+.003,.199)],.0101 if p.detail else .018,n=6)
    ellipse(p,"palm",(s*.068,.262,.213),(.019,.028,.021))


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
    # V-shaped closures and inner laces.
    for s in (-1,1):
        cable(p,"tape",[(s*.021,.071,.143),(s*.057,.186,.137),(s*.105,.298,.128),
                        (s*.139,.397,.102),(s*.133,.47,.082)],.011,n=6)
        cable(p,"welting",[(s*.138,.456,.077),(s*.195,.455,.092),
                           (s*.212,.429,.112),(s*.22,.363,.112)],.008,n=6)
        if detail:
            for k in range(7):
                v=.051+.009*k
                p.rod("lace",(s*.029,v,.141),(s*.007,v+.006,.145),.0028,n=5)
    p.box("tape",(0,.065,.137),(.133,.026,.019))
    p.box("wrist",(0,.068,.148),(.036,.031,.011))
    for z,size,d,mat in ((.137,.052,.017,"tape"),(.152,.046,.02,"nickel"),
                         (.167,.04,.022,"valve"),(.188,.028,.008,"collar")):
        p.rod(mat,(0,.39,z),(0,.39,z+d),size,n=16 if detail else 9)
    if detail:
        for j in range(8):
            a=j*tau/8
            p.rod("alloy",(.033*cos(a),.39+.033*sin(a),.187),
                  (.033*cos(a),.39+.033*sin(a),.192),.003,n=5)
        p.rod("rail",(0,.39,.196),(0,.39,.199),.007,n=8)
    # Seat codes are colour and count, never a copy of a mission patch.
    for j in range(i+1):
        p.box(BANDS[i],(.058+j*.023,.333,.148-j*.01),(.013,.037,.008))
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
        tube(p,"pressure",[(-.439,0,.062,.063),(-.369,.008,.079,.081),
                           (-.29,0,.083,.084),(-.228,0,.082,.088),
                           (-.15,.009,.091,.096),(-.086,0,.093,.098),(.021,0,.085,.077)],x,.045)
        p.rod("welting",(x,-.227,0),(x,-.205,0),.09,n=12)
        for offset in (-.012,.012):
            cable(p,"welting",[(x+s*.073,-.381,offset),(x+s*.089,-.24,offset),
                               (x+s*.096,-.149,offset),(x+s*.086,.017,offset)],.008,n=5)
        b.layer="leg"
        ellipse(b,"gusset",(x,0,0),(.079,.081,.078))
        tube(b,"pressure",[(-.4,0,.056,.055),(-.311,0,.062,.061),(-.283,0,.067,.067),
                            (-.216,.003,.064,.07),(-.131,.004,.075,.078),
                            (-.039,0,.068,.072),(.036,0,.061,.062)],x,.04)
        cable(b,"welting",[(x+s*.069,.013,0),(x+s*.076,-.139,0),(x+s*.066,-.3,0)],.009,n=5)
        if detail:
            for j in range(6):
                y=-.109-j*.02
                b.rod("lace",(x-.036,y,.065),(x+.035,y-.011,.066),.003,n=6)
        b.rod("tape",(x,-.331,0),(x,-.309,0),.065,n=10)
        b.layer="boot"
        ellipse(b,"pressure",(x,-.384,.038),(.064,.068,.105))
        ellipse(b,"comfort",(x,-.412,.125),(.059,.047,.078))
        roundbox(b,"palm",(x,-.448,.058),(.128,.033,.281),.012)
        # Keep heel and toe bearing levels identical on both tiers.
        for j in range(0,9,1 if detail else 4):
            b.box("comfort",(x,-.468,-.052+.026*j),(.104,.009,.011 if detail else .027))
    return [p,b]


def pressure_suits(detail):
    return [part for i in range(3) for part in (torso(i,detail),*legs(i,detail))]
