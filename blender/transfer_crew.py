"""Rehearsal crew with CC0 neutral head surfaces. Flight garment cues from G112–119.

Local +Y points from pelvis to head, +Z is the chest normal. Torso,
thighs and boots articulate about paired joints for assisted transfer.
Dimensions are estimates for the G29 aperture, not anthropometric records.
"""
from math import cos,sin,tau
from mathutils import Vector,Matrix
from geometry import FINISH
from suit_fabric import GarmentPart,pleat,jacket,chest,tape,clasp,knee,instrument,connections,placket,sole
from marine import cable,shell,ellipse,roundbox

REFERENCES=["G29","G112","G113","G114","G115","G116","G117","G118","G119"]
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


def helmet(p,i,joints):
    from portrait import head
    from visor import visor
    visor(p)
    p.layer="hood"
    tube(p,"cap",[(.481,.018,.087,.078),(.523,.022,.087,.079),(.58,.017,.066,.062),(.628,.024,.058,.055)])
    p.layer="helmet"
    for y,r,w,mat in [(.48,.12,.017,"tape"),(.493,.129,.012,"nickel"),
                      (.505,.132,.015,"collar"),(.52,.133,.006,"nickel"),(.526,.125,.009,"cap")]:
        p.rod(mat,(0,y,.023),(0,y+w,.023),r,n=36 if p.detail else 16)
    for s in (-1,1):
        for off,r,mat in ((.124,.029,"nickel"),(.132,.023,"collar"),(.14,.012,"steel")):
            p.rod(mat,(s*off,.615,.025),(s*(off+.011),.615,.025),r,n=16 if p.detail else 10)
    if p.detail:
        for j in range(16):
            a=tau*j/16
            p.rod("chrome",(.126*cos(a),.512,.023+.126*sin(a)),
                  (.135*cos(a),.512,.023+.135*sin(a)),.0034,n=7)
    p.box("nickel",(0,.518,.153),(.053,.024,.012))
    p.box("gunmetal",(0,.519,.161),(.032,.012,.007))
    p.box("nickel",(0,.53,.146),(.021,.027,.02))
    p.box("black",(0,.535,.157),(.012,.009,.003))
    centre=Vector((0,.659,.029))
    if joints is not None:
        # Rotate inside the fixed pressure frame. Leave the neck seal on
        # the torso so the ring and its lock never move with the face.
        p=GarmentPart("REC.Head"+str(i+1),"Headset and face",centre,REFERENCES,p.detail)
        joints.append(p)
    p.layer="crew"
    rotation=Matrix.Rotation((-.15,.12,-.19)[i],3,"Y")@Matrix.Rotation((.22,.14,.18)[i],3,"X")
    head(p,i,centre,rotation)


def garment(p,points,radii,seed,folds,aspect=1.):
    """Tailored rings with overlapping compression creases, pulled flat along seams."""
    count=folds*(8 if p.detail else 3)
    n=28 if p.detail else 12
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
            roll=pleat(t,angle,seed,folds)
            if p.layer=="sleeve" and folds==6:
                # Compression bands bear against the sleeve all around.
                roll*=min(1.,max(0.,min(.48,(.28-t)*7), (t-.91)*12))
            r=base*(1+roll)
            if p.layer=="sleeve" and folds==5:
                # Compress the cloth under the five wrist bands. Respect
                # the inscribed radius of the coarser ten-sided lock.
                compression=min(1.,max(0.,(t-.50)*10))
                r=min(base*(1+roll*(1-compression)),.059-.034*(t-.55))
            row.append(centre+r*(cos(angle)*side+aspect*sin(angle)*up))
        sections.append(row)
    shell(p,"pressure",sections)


def padded_hand(p,c,s):
    """Dorsal webbing follows the same continuous shell as the glove.

    G151 shows three dark strips between the blue lock and the fingers.
    The section profile, relief and strip widths are estimates. Work along
    the local wrist toward the knuckles. Keep the finger roots embedded.
    """
    w=abs(c.x)
    # lateral station, half breadth, half depth, dorsal offset, thumb bias
    profile=[(w+.040,.010,.009,.000,.000),(w+.031,.025,.021,.000,.000),
             (w+.015,.036,.029,.001,.001),(w,.041,.032,.003,.001),
             (.069,.043,.031,.005,.001),(.052,.043,.027,.009,-.001),
             (.038,.042,.022,.014,-.002),(.027,.038,.016,.017,-.003),
             (.021,.033,.009,.018,-.004)]
    # Split faces at each strip boundary. No offset decals or coplanar
    # geometry. Preserve the same bands on the coarser export.
    strips=[tau/4+f for f in (-.52,0.,.52)]
    n=24 if p.detail else 12
    angles=[j*tau/n for j in range(n)if all(abs(j*tau/n-a)>.12 for a in strips)]
    angles=sorted(angles+[a+d for a in strips for d in (-.047,.047)])
    tape=[i for i,t in enumerate(angles)if any(abs(t+.047-a)<1e-6 for a in strips)]
    rows=[]
    for j,(x,width,depth,z,y) in enumerate(profile):
        row=[]
        for a in angles:
            crown=sin(a)
            # Shallow fabric tension at each tape edge and the glove crease.
            lip=.00065 if any(abs(a-t)<.06 for t in strips) else 0.
            crease=.0013 if j==4 else 0.
            row.append((s*x,c.y+y+width*cos(a),c.z+z+(depth+lip-crease)*crown))
        rows.append(row)
    slots=p.data[p.layer][2]
    first=len(slots)
    shell(p,"pressure",rows,s<0)
    for j in range(1,len(rows)-2):
        for k in tape:
            slots[first+j*len(angles)+k]="palm"


def arm(p,s,i,standing,joints):
    shoulder=Vector((s*.201,.409,.034))
    elbow=Vector((s*.221,.15,.051))
    # Keep hands inside the finite bore but stagger grip, height and inclination.
    high=s==(-1,1,1)[i]
    y=(.196,.208,.201)[i]+(.043 if high else -.041)
    wrist=Vector((s*(.082,.094,.081)[i],y,.184 if high else .179))
    if standing:
        elbow=Vector((s*.267,.128,.023))
        wrist=Vector((s*.274,-.088,.139+s*.021))
    a,b,c=shoulder,elbow,wrist
    if joints is not None:
        # The egress pose retains the original shoulder angle. In the
        # suit room the upper and lower limbs rotate about separate pins.
        label='UpperL' if s>0 else 'UpperR'
        p=GarmentPart("REC."+label+str(i+1),"Upper sleeve",a,REFERENCES,p.detail)
        p.socket('elbow',b)
        joints.append(p)
    p.layer="sleeve"
    ellipse(p,"pressure",a,(.081,.091,.083))
    ellipse(p,"gusset",b,(.067,.069,.066))
    garment(p,[a,a.lerp(b,.5),b],[.081,.076,.067],s+i,6)
    p.layer="web"
    # Shoulder patches and elbow load restraint tapes.
    for t,r,w,mat in [(.29,.081,.05,"welting"),(.34,.0803,.11,BANDS[i]),
                       (.45,.0796,.04,"welting"),(.799,.075,.06,"tape")]:
        p.rod(mat,a.lerp(b,t),a.lerp(b,t+w),r,r-.0007,n=28 if p.detail else 16)
    edge=[a+Vector((s*.049,.05,.047)),a.lerp(b,.24)+Vector((s*.068,0,.053)),
          a.lerp(b,.52)+Vector((s*.071,0,.043)),b+Vector((s*.065,0,.03)),
          b+Vector((s*.04,-.041,.054)),c+Vector((s*.021,-.045,.02))]
    if standing:
        edge[-2:]=[b+Vector((s*.058,-.029,.028)),b.lerp(c,.44)+Vector((s*.055,.005,.024)),
                       b.lerp(c,.63)+Vector((s*.049,.004,.022))]
    if joints is not None:
        # Terminate the upper welt at the fabric elbow. The lower run
        # follows the forearm, through the gusset, instead of stretching.
        edge=edge[:4]
    cable(p,"welting",edge,.006,n=7)
    if p.detail:
        cable(p,"lace",[v+Vector((s*.005,0,.004)) for v in edge],.0025,n=5)
        for j in range(4):
            u=.52+.067*j
            p.rod("welting",a.lerp(b,u),a.lerp(b,u+.015),.078-.018*(u-.5),n=28)
    if joints is not None:
        label="ForeL" if s>0 else "ForeR"
        p=GarmentPart("REC."+label+str(i+1),"Forearm and glove",b,REFERENCES+["G151","G152"],p.detail)
        joints.append(p)
        p.layer="web"
        seam=[b+Vector((s*.026,-.054,.019)),b.lerp(c,.29)+Vector((s*.018,-.056,.018)),
              b.lerp(c,.62)+Vector((s*.022,-.045,.021))]
        cable(p,"welting",seam,.006,n=7)
        if p.detail:
            cable(p,"lace",[v+Vector((s*.004,-.003,.002)) for v in seam],.0025,n=5)
    p.layer="sleeve"
    garment(p,[b,b.lerp(c,.5),c],[.068,.062,.045],s-i,5)
    p.layer="web"
    instrument(p,s,b,c)
    p.layer="glove"
    for t,w,r,mat in [(.62,.048,.064,"welting"),(.69,.071,.06,"collar"),(.76,.042,.057,"nickel"),
                      (.8,.082,.054,"tape"),(.878,.025,.053,"chrome")]:
        p.rod(mat,b.lerp(c,t),b.lerp(c,t+w),r,n=18 if p.detail else 10)
    if standing:
        # Gravity pose for the fitting study. Fingers curl toward the hip.
        ellipse(p,"pressure",c+Vector((0,-.039,.008)),(.032,.062,.05))
        for j in range(4):
            dz=.043-.023*j
            length=(.069,.079,.073,.056)[j]
            def finger(x,y,z=0):
                return c+Vector((s*x,-.072-y,dz+z))
            pts=[finger(.009,0),finger(.012,.024),finger(.003,length*.79),finger(-.014,length,-.004)]
            cable(p,"pressure",pts,[.014,.0125,.011,.009],9)
            cable(p,"palm",pts[2:],.0104,8)
            cable(p,"gusset",[finger(.029,-.041),finger(.024,.014)],.0026,5)
        cable(p,"pressure",[c+Vector((s*x,y,z)) for x,y,z in
              [(-.012,-.023,.031),(-.034,-.047,.055),(-.05,-.079,.049)]],[.019,.017,.013])
        return
    # One glove rests over the other, fingers draped inward along the
    # abdomen. The thumb slopes down the index finger.
    padded_hand(p,c,s)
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
    # Sew into the shaped jacket. Heights are relief above the panel in
    # metres. Sink the edge of each backing through the coarser Low loft.
    p.layer="insignia"
    def at(x,y,rise):
        return (x,y,chest(x,y)+rise)

    def strip(mat,x,y,width,height,top,bottom):
        # Cross sections from left to right. Shared division points keep
        # neighbouring bands flush even on the most oblique viewing angle.
        count=8 if p.detail else 4
        rows=[]
        for k in range(count+1):
            u=x+width*(k/count-.5)
            rows.append([at(u,y+sign*height/2,z) for sign,z in
                         [(-1,bottom),(-1,top),(1,top),(1,bottom)]])
        shell(p,mat,rows)

    x,y=-.08,.386
    # Concentric lofts keep the whole face curved, including the centre.
    n=40 if p.detail else 20
    rings=[(.031,-.003),(.031,.001),(.030,.0021),(.028,.0021),(.027,.0024),
           (.025,.0024),(.024,.0021),(.018,.0021),(.012,.0021),(.006,.0021)]
    def circle(r,h):
        return [at(x+r*cos(tau*k/n),y+r*sin(tau*k/n),h) for k in range(n)]
    face=[q for r,h in rings for q in circle(r,h)]
    for j,mat in enumerate(["tape"]*3+["gilt"]*3+["welting"]*3):
        start=j*n
        p.geo(mat,face[start:start+2*n],
              [(k,(k+1)%n,(k+1)%n+n,k+n) for k in range(n)])
    p.geo("welting",face[-n:]+[at(x,y,.0021)],[(k,(k+1)%n,n) for k in range(n)])
    outline=[(-.016,-.011),(.004,.015),(.01,-.011),(.005,-.003),(-.016,-.011)]
    cable(p,"ivory",[at(x+a,y+b,.0034) for a,b in outline],.00165,6)
    for k in range(3):
        ellipse(p,"ivory",at(x-.011+.009*k,y+.014-.004*k,.0034),(.0018,)*3)

    # Both tiers keep the full tricolour, wheel and seat-specific bars.
    x=.08
    strip("tape",x,y,.063,.044,.0016,-.003)
    for j,mat in enumerate(("saffron","white","india_green")):
        strip(mat,x,y+(1-j)*.0126,.0567,.0126,.0025,.001)
    rim=[at(x+.0056*cos(tau*j/24),y+.0056*sin(tau*j/24),.003) for j in range(25)]
    cable(p,"chakra",rim,.00048,n=5)
    hub=at(x,y,.003)
    for pt in rim[:-1]:
        p.rod("chakra",hub,pt,.00017,n=4)
    ellipse(p,"chakra",hub,(.001,.001,.00055))
    strip("tape",.078,.34,.057,.022,.0016,-.003)
    for j in range(i+1):
        strip("ivory",.078+.013*(j-i/2),.34,.007,.013,.0025,.001)


def torso(i,detail,standing=False,joints=None):
    p=GarmentPart("REC.Suit"+str(i+1),"Pressure suit "+str(i+1),(0,0,0),REFERENCES,detail)
    p.socket("hips",(0.,0.,0.))
    p.socket("flange",(0.,.515,.023))
    p.socket("crown",(0.,.799,.022))
    p.layer="torso"
    surface=jacket(p,i)
    p.layer="harness"
    for k in range(2):
        y=.262+.021*k
        seam=[]
        for j in range(33):
            x=(j-16)*.0055
            h=y+.004*sin(x*38)
            seam.append((x,h,surface(x,h)+.002))
        cable(p,"gusset",seam,.003)
    for side in (-1,1):
        path=[(side*.022,.077,.144),(side*.06,.17,.143),(side*.106,.284,.132),
              (side*.14,.384,.105),(side*.143,.463,.082),(side*.095,.489,.078)]
        tape(p,"tape",[(x,y,z+.008) for x,y,z in path],.026,"gusset",surface)
        clasp(p,side,.141,.435,surface)
        clasp(p,side,.098,.26,surface)
        # Follow the rounded shoulder instead of ending in free space.
        cable(p,"welting",[(side*.092,.475,.089),(side*.149,.477,.071),
                           (side*.18,.473,.092),(side*.195,.46,.102),
                           (side*.208,.432,.115),(side*.21,.412,.112)],.006)
        if detail:
            # Tabs, zipper teeth and compression webbing under the placket.
            for k in range(11):
                t=k/11
                x=side*(.074+.038*t)
                y=.212+.093*t
                tooth=[(u,v,surface(u,v)+.0056) for u,v in ((x,y),(x+side*.008,y-.002))]
                p.rod("nickel",*tooth,.00165,n=6)
            pin=Vector((side*.12,.325,surface(side*.12,.325)))
            axis=Vector((side*.38,.28,1)).normalized()
            p.rod("wrist",pin-axis*.002,pin+axis*.008,.01,n=16)
            p.rod("tape",pin+axis*.007,pin+axis*.01,.006,n=12)
    p.box("tape",(0,.329,.153),(.091,.022,.011))
    p.box("steel",(0,.33,.16),(.045,.014,.005))
    p.box("tape",(0,.065,.137),(.133,.026,.019))
    p.box("wrist",(0,.068,.148),(.036,.031,.011))
    for z,size,d,mat in ((.119,.044,.036,"tape"),(.152,.038,.02,"nickel"),
                         (.167,.034,.022,"valve"),(.188,.023,.008,"collar")):
        p.rod(mat,(0,.39,z),(0,.39,z+d),size,n=16 if detail else 9)
    if detail:
        for j in range(8):
            a=j*tau/8
            p.rod("alloy",(.033*cos(a),.39+.033*sin(a),.187),
                  (.033*cos(a),.39+.033*sin(a),.192),.003,n=5)
        for j in range(24):
            a=tau*j/24
            p.rod("steel",(.015*cos(a),.39+.015*sin(a),.196),
                  (.02*cos(a),.39+.02*sin(a),.197),.00155,n=4)
        p.rod("nickel",(0,.39,.196),(0,.39,.199),.011,n=12)
        p.rod("rail",(0,.39,.199),(0,.39,.201),.005,n=8)
    placket(p)
    connections(p)
    insignia(p,i)
    for s in (-1,1): arm(p,s,i,standing,joints)
    helmet(p,i,joints)
    return p


def legs(i,detail,joints=None):
    # The studio still uses a single paired object. In the playable rig the
    # origin of each leg is its own socket, so both clients can use the
    # same meshes for separate flexion without a second set of garments.
    parts=[]
    for s in (-1,1):
        x=s*.093 if joints is None else 0.
        if joints is not None or s<0:
            label=('L' if s>0 else 'R') if joints is not None else ''
            name=label+str(i+1)
            p=GarmentPart("REC.Thigh"+name,"Upper leg "+name,(0,0,0),REFERENCES,detail)
            p.socket("knee",(0,-.412,0))
            b=GarmentPart("REC.Boot"+name,"Lower leg "+name,(0,0,0),REFERENCES,detail)
            b.socket("ankle",(0,-.383,0))
            parts.extend((p,b))
            gusset=b
            if joints is not None:
                gusset=GarmentPart("REC.Knee"+name,"Knee gusset "+name,(0,0,0),REFERENCES,detail)
                gusset.layer="leg"
                joints.append(gusset)
        p.layer="lap"
        garment(p,[(x,-.43,.001),(x,-.32,.005),(x,-.21,0),(x,-.099,.001),(x,.013,0)],
                [.059,.085,.087,.092,.079],i+s,6,1.05)
        for offset in (-.012,.012):
            cable(p,"welting",[(x+s*.074,-.381,offset),(x+s*.089,-.24,offset),
                               (x+s*.097,-.149,offset),(x+s*.086,.017,offset)],.006,n=6)
        p.rod("tape",(x,-.215,0),(x,-.19,0),.091,n=18)
        p.rod("welting",(x,-.211,0),(x,-.194,0),.092,n=18)
        if detail:
            for y in (-.213,-.19):
                path=[(x+.092*cos(j*tau/32),y,.092*sin(j*tau/32)) for j in range(33)]
                cable(p,"lace",path,.0012,4)
        # Reinforced outer thigh pocket and its raised flap.
        roundbox(p,"gusset",(x+s*.077,-.282,.009),(.038,.118,.111),.018)
        roundbox(p,"pressure",(x+s*.097,-.251,.009),(.008,.047,.101),.004)
        if detail:
            for z in (-.029,.047):
                p.rod("nickel",(x+s*.1,-.261,z),(x+s*.104,-.261,z),.006,n=8)
            for side in (-1,1):
                cable(p,"lace",[(x+s*.097,-.275,.009+side*.042),
                                (x+s*.097,-.328,.009+side*.042)],.0016,4)
        # Buckle over the adjustable thigh band.
        p.box("nickel",(x+s*.048,-.201,.078),(.037,.027,.009))
        p.box("tape",(x+s*.048,-.201,.084),(.029,.016,.007))
        b.layer="leg"
        knee(gusset,x,s)
        garment(b,[(x,-.379,0),(x,-.292,0),(x,-.21,.003),(x,-.114,.004),(x,-.043,0),(x,.024,0)],
                [.055,.064,.071,.075,.07,.064],i-s,8)
        cable(b,"welting",[(x+s*.066,.02,.034),(x+s*.078,-.125,.008),
                            (x+s*.07,-.23,.011),(x+s*.06,-.34,.016)],.007,n=6)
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
                    b.rod("nickel",(x-.031*k,y,z-.007),(x-.031*k,y,z+.002),.0055,n=8)
                    cable(b,"lace",[(x-.031*k,y,z+.002),(x,y-.009,z+.005+.001*k),
                                    (x+.031*k,y-.017,z)],.0026,5)
        b.layer="boot"
        tube(b,"comfort",[(-.449,.061,.065,.133),(-.422,.061,.066,.132),
                          (-.402,.062,.065,.132),(-.378,.032,.064,.096),
                          (-.352,-.003,.062,.064),(-.313,0,.056,.056)],x)
        ellipse(b,"seal",(x,-.418,.128),(.064,.035,.068))
        for k in range(3 if detail else 1):
            z=.082+.022*k
            cable(b,"ash",[(x-.06,-.406,z),(x-.036,-.38-.004*k,z),
                          (x+.036,-.38-.004*k,z),(x+.06,-.406,z)],.005,n=5)
        sole(b,x,s)
    return parts


def pressure_suits(detail):
    parts=[]
    for i in range(3):
        joints=[]
        parts.extend((torso(i,detail,joints=joints),*legs(i,detail,joints),*joints))
    return parts
