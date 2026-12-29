"""Original portable suit fit station. Analogue G115 and G135–139, G144–145, metres."""
from math import pi, tau, sin, cos
from mathutils import Matrix, Vector
from geometry import FINISH, Part
from marine import cable, ellipse, roundbox
from suit_fabric import GarmentPart
from transfer_crew import BANDS

FINISH.update({
    'prep_blue':('153051',.28,.48),'prep_ink':('203248',.04,.76),
    'prep_steel':('97958a',.48,.43),'prep_bolt':('808380',.72,.28),
    'prep_ivory':('e2ded5',.03,.66),'prep_grey':('a8a79f',.07,.66),
    'prep_mat':('5a6569',.04,.84),'prep_resin':('8e9393',.07,.43),
    'prep_black':('1b242f',.0,.86),'prep_pad':('404653',.015,.88),
    'prep_teal':('186571',.22,.48),'prep_curtain':('7d9da3',.02,.75),
    'prep_wool':('8b8590',.01,.95),'prep_strip':('ffa84d',.12,.58),
    'prep_cotton':('304974',.02,.84),'prep_liner':('445f8c',.02,.71),
})
SRC=['G29','G115','G135','G136','G137','G138','G139','G144','G145','synthetic']
RAISE=.052
BOOST=.038
HIP=(0.,-.118,.486+BOOST)
METER=(-.565,.665,1.01)

# Engraved strokes for bay numbers and physical instrument ticks.
SEGMENTS=('abcdef','bc','abged','abgcd','fgbc')
STROKES={'a':((0,1),(.56,1)),'b':((.56,1),(.56,.5)),'c':((.56,.5),(.56,0)),
         'd':((.56,0),(0,0)),'e':((0,0),(0,.5)),'f':((0,.5),(0,1)),'g':((0,.5),(.56,.5))}

def numbers(p,mat,x,y,z,digits,h):
    for i,d in enumerate(digits):
        x0=x+h*(.8*(i-(len(digits)-1)*.5)-.28)
        for k in SEGMENTS[int(d)]:
            (a,b),(c,d)=STROKES[k]
            p.beam(mat,(x0+a*h,y,z+b*h),(x0+c*h,y,z+d*h),h*.085,h*.085)


def profile(p,mat,x,width,yz):
    # Convex sections extruded across the seat.
    v=[(dx,y,z) for dx in [x-width/2,x+width/2] for y,z in yz]
    n=len(yz)
    faces=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    faces.extend((tuple(reversed(range(n))),tuple(range(n,n*2))))
    p.geo(mat,v,faces)


def restraints(p,x,knees):
    """Fan of three woven strips, metal buckles and the loose outer tail.
    G135 and G144 constrain the visible path. The hidden ends are inferred.
    """
    from marine import shell
    p.layer='restraint'

    def strap(side,path,width):
        bands=[]
        turns=[]
        for j,v in enumerate(path):
            start,end=path[max(j-1,0)],path[min(j+1,len(path)-1)]
            axis=(end-start).normalized()
            normal=axis.cross(Vector((0,1,0))).normalized()
            across=normal.cross(axis)
            bands.append([v+u*.5*width*across+t*.002*normal
                          for u,t in [(-1,-1),(-1,1),(1,1),(1,-1)]])
            turns.append(v+width*.38*across+side*.002*normal)
        shell(p,'welting',bands)
        if p.detail:cable(p,'tape',turns,.00095,n=4)

    for s in (-1,1):
        def at(u,y,z):return Vector((x+s*u,y,z))
        # The three leaves meet over the sewn patches on the two sides.
        steps=20 if p.detail else 10
        # Match the live knee pivot in prep_scene.hpp. Support each strip
        # on the actual cloth envelope including the raised seam. The
        # allowance covers web thickness and the chord between samples.
        def joint(angle,offset):
            return (Matrix.Rotation(angle*pi/180,3,'X')@
                    Matrix.Rotation(s*offset*pi/180,3,'Z')).to_quaternion()
        upper,lower=joint(-75,10.5),joint(34,-11.2)
        centre=at(.093,*HIP[1:])+upper@Vector((0,-.412,0))
        axis=upper.slerp(lower,.5)
        cloth=[axis@Vector(v) for v in knees[s].data['leg'][0]]
        for leaf in (-1,0,1):
            b=leaf*.63
            across=Vector((0,cos(b),-sin(b)))
            bands,seam=[],[]
            for j in range(steps+1):
                a=pi*j/steps
                n=Vector((s*cos(a),sin(a)*sin(b),sin(a)*cos(b)))
                h=max(n.dot(v) for v in cloth)+.0035+.09*(1-cos(pi/(2*steps)))
                v=centre+n*h
                w=.014 if leaf==0 else .0105
                bands.append([v+u*w*across+t*.002*n for u,t in [(-1,-1),(-1,1),(1,1),(1,-1)]])
                seam.append(v+w*.75*across+.002*n)
            shell(p,'welting',bands,s<0)
            if p.detail:cable(p,'tape',seam,.00095,n=4)
        strap(s,[at(.258,-.223,.918),at(.27,-.226,.856),at(.288,-.219,.706),
                 at(.298,-.212,.573),at(.317,-.201,.498)],.036)
        strap(s,[at(.078,-.223,.918),at(.055,-.244,.836),at(.039,-.271,.65),
                 at(.027,-.294,.401)],.032)
        strap(s,[at(.304,-.205,.492),at(.332,-.181,.532),at(.342,-.165,.528),
                 at(.345,-.159,.47),at(.349,-.166,.404),at(.341,-.188,.35)],.026)
        for u,y,z in [(.266,-.223,.883),(.319,-.198,.498)]:
            p.box('tape',at(u,y,z),(.012,.05,.054))
            for end in [-1,1]:
                p.rod('nickel',at(u+.008,y+end*.022,z-.019),at(u+.008,y+end*.022,z+.019),.0038,n=7)
                p.rod('nickel',at(u+.008,y-.023,z+end*.019),at(u+.008,y+.023,z+end*.019),.0038,n=7)
            p.box('rust_band',at(u+.012,y,z),(.007,.026,.009))
        # A rear handle with a red housing behind each side of the headrest.
        p.layer='stand'
        p.rod('prep_bolt',at(.253,.716,.553),at(.25,.664,.892),.018)
        p.rod('oxide',at(.253,.713,.577),at(.253,.706,.646),.036,.032,n=14)
        p.rod('prep_steel',at(.253,.715,.569),at(.253,.713,.589),.038,n=14)
        p.beam('rust_band',at(.25,.668,.894),at(.25,.579,.868),.041,.031)
        p.layer='restraint'


def seat(detail,i,knees):
    x=(i-1)*2.4
    p=Part('REC.Rig'+str(i+1),'Fitting cradle '+str(i+1),(x,0,0),SRC,detail)
    p.socket('hip',(x,*HIP[1:]))
    p.socket('meter',(x+METER[0],*METER[1:]))
    p.layer='stand'
    # G135. Foot end on -Y. Ballast and cast legs are distinct from the
    # machined Kazbek-type shell with its raised heel bed.
    for side in (-1,1):
        dx=x+.362*side
        for y,h in ((-.623,.396+RAISE),(.731,.831+RAISE)):
            p.rod('prep_blue',(dx,y,.015),(dx,y,h),.016)
            p.rod('prep_ivory',(dx,y,0),(dx,y,.043),.022,.019,n=10)
            p.rod('prep_steel',(dx,y,h-.042),(dx,y,h),.021,n=10)
            p.rod('prep_blue',(dx,y,.130),(x,y,.130),.016)
        p.rod('prep_blue',(dx,-.623,.130),(dx,.731,.130),.016)
        p.rod('prep_blue',(dx,.731,.436+RAISE),(dx,.402,.131),.0135)
        p.rod('prep_blue',(dx,.731,.391+RAISE),(dx,.566,.569+RAISE),.012)
        p.rod('prep_blue',(dx,-.623,.368+RAISE),(dx,-.529,.416+RAISE),.0145)
        p.rod('prep_blue',(dx,-.529,.416+RAISE),(x,-.529,.416+RAISE),.016)
        p.rod('prep_blue',(dx,.731,.497+RAISE),(x,.731,.497+RAISE),.0155)
        p.layer='shell'
        # Shallow cast lip and rows of holes around the two pressed sides.
        edge=[(-.584,.443),(-.307,.275),(-.106,.233),(.417,.369),(.449,.461)]
        profile(p,'prep_steel',x+.296*side,.029,edge)
        for (y,z),(v,w) in zip(edge,edge[1:]+edge[:1]):
            p.rod('nickel',(x+.312*side,y,z),(x+.312*side,v,w),.009,n=8)
            if detail:
                count=max(2,int(((v-y)**2+(w-z)**2)**.5/.032))
                for j in range(count):
                    t=(j+.5)/count
                    a=(y+(v-y)*t)*.88-.008
                    b=(z+(w-z)*t)*.88+.046
                    p.rod('prep_bolt',(x+.31*side,a,b),(x+.317*side,a,b),.0045,n=6)
        for j in range(5):
            a=.222+j*.034
            p.rod('shade',(x+.31*side,a,.403),(x+.312*side,a,.403),.009,n=9)
        for a,b,r in ((-.161,.308,.04),(.173,.389,.032),(-.519,.422,.016)):
            for offset,lift,k,m in ((.308,.016,1.,'prep_steel'),(.324,.003,.76,'gunmetal'),(.327,.008,.4,'prep_bolt')):
                p.rod(m,(x+side*offset,a,b),(x+side*(offset+lift),a,b),r*k,n=16)
        # Hinge, vertical webs and two visible cradle supports.
        for a,b in ((-.303,.282),(-.095,.242),(.138,.322)):
            p.beam('prep_steel',(x+.316*side,a,b),(x+.316*side,a,.441),.016,.009)
        p.rod('prep_steel',(x+.281*side,.57,.487),(x+.28*side,.72,.497),.023)
        p.rod('prep_steel',(x+.278*side,-.564,.417),(x+.278*side,-.583,.492),.017)
        p.layer='stand'
    p.layer='shell'
    # Lay up the pan under the hips, curving up behind the head ring.
    rows=[(-.606,.415),(-.6,.376),(-.422,.248),(-.303,.178),(-.128,.161),
          (.173,.231),(.417,.333),(.484,.381),(.526,.46),(.718,.628),(.729,.703)]
    for (a,b),(c,d) in zip(rows,rows[1:]):
        p.beam('prep_steel',(x,a,b),(x,c,d),.561,.029)
    for side in (-1,1):
        cable(p,'alloy',[(x+side*.28,a,b) for a,b in rows],.013)
    p.layer='padding'
    # Separate fabric liner, edge piping and foot trays.
    # Cushion seams follow the back and the helmet return. A straight
    # seat beam intersected the hip and left the head unsupported.
    from marine import shell
    pad=[(-.283,.380,.242),(-.246,.372,.251),(-.196,.348,.251),
         (-.172,.333,.243),(-.15,.324,.233),(-.108,.330,.235),
         (-.082,.339,.235),(-.041,.358,.235),(-.012,.369,.24),
         (.045,.401,.246),(.086,.421,.248),(.129,.444,.239),
         (.175,.462,.23),(.21,.479,.215),(.275,.51,.202),
         (.319,.54,.178),(.371,.573,.174),(.402,.609,.166),
         (.438,.638,.156),(.483,.654,.149),(.512,.673,.15),
         (.543,.697,.155),(.565,.723,.161),(.593,.766,.169),
         (.619,.792,.173),(.647,.791,.168),(.675,.745,.158)]
    seam=[]
    bands=[]
    for y,z,w in pad:
        z+=BOOST
        shoulder=min(1.,max(0.,(y-.035)/.127))*min(1.,max(0.,(.42-y)/.106))
        h=BOOST+(.064 if y<=.305 else min(.125,.064+(y-.305)*.56))
        row=[]
        for u,depth in [(-1.,-.024),(-.955,-.002),(-.795,.006),(-.65,.005),
                        (-.37,.002),(0.,0.),(.37,.002),(.65,.005),(.795,.006),
                        (.955,-.002),(1.,-.024),(.965,-h*.84),(.78,-h),
                        (-.78,-h),(-.965,-h*.84)]:
            rim=(abs(u)-.7)/.3
            drop=shoulder*max(0.,rim)*.068
            row.append((x+w*u,y,z+depth-drop))
        bands.append(row)
        seam.append((y,z-.001-shoulder*.058,w*.963))
    shell(p,'prep_pad',bands[:17],True)
    shell(p,'prep_wool',bands[16:],True)
    for side in [-1,1]:
        cable(p,'prep_black',[(x+side*w,y,z) for y,z,w in seam],.006)
        if detail:
            cable(p,'prep_grey',[(x+side*(w-.009),y,z+.003) for y,z,w in seam],.0017)
        # Estimate from G135 and G144. The inclined toe plate follows
        # the two soles, with a separate cushioned shelf under each heel.
        hx=x+side*.079
        p.box('prep_steel',(hx,-.498,.513),(.157,.177,.028))
        p.box('prep_black',(hx,-.493,.535),(.151,.161,.017))
        p.beam('prep_steel',(hx,-.566,.421),(hx,-.543,.513),.061,.053)
        p.beam('prep_bolt',(hx,-.415,.252),(hx,-.447,.502),.033,.036)
        for dy in (-.045,.045):
            p.rod('nickel',(hx+dy,-.586,.502),(hx+dy,-.586,.524),.011,n=8)
        # The plate is slightly canted to each side to clear the treads.
        orientation=Matrix.Rotation(34*pi/180,3,'X')@Matrix.Rotation(-side*11.2*pi/180,3,'Z')
        def plate(u,y,z,w,d,h,material):
            pivot=Vector((x+side*.16808,-.2228,.9153-RAISE))
            p.box(material,pivot+orientation@Vector((u,y,z)),(w,d,h),rotation=orientation)
        plate(0,-.484,.014,.143,.019,.178,'prep_steel')
        for z in (-.041,.008,.057,.089):
            plate(0,-.495,z,.134,.006,.007,'prep_bolt')
    for layer in ('shell','padding'):
        v=p.data[layer][0]
        v[:]=[(u,y,z+RAISE) for u,y,z in v]
    restraints(p,x,{s:knees['REC.Knee'+name+str(i+1)] for s,name in [(1,'L'),(-1,'R')]})
    return p


def apparatus(p,detail,i):
    x=(i-1)*2.4
    cx,cy,cz=x+METER[0],*METER[1:]
    p.layer='console'
    # Small wheeled station, one working differential pressure gauge.
    for s in [-1,1]:
        for t in [-1,1]:
            a,b=cx+s*.15,cy+.155+t*.133
            p.rod('prep_bolt',(a,b,.052),(a,b,.865),.014)
            p.rod('prep_black',(a-.019,b,.041),(a+.019,b,.041),.041,n=14)
            p.rod('prep_bolt',(a-.022,b,.041),(a+.022,b,.041),.026,n=10)
        roundbox(p,'prep_grey',(cx,cy+.155,.43+.316*s),(.367,.338,.024),.009)
    roundbox(p,'prep_teal',(cx,cy+.166,.937),(.346,.29,.357),.018)
    roundbox(p,'prep_ivory',(cx,cy+.022,.937),(.33,.024,.345),.01)
    for s in (-1,1):
        for t in (-1,1):
            a,c=cx+.152*s,.94+t*.153
            p.rod('prep_bolt',(a,cy+.011,c),(a,cy+.006,c),.006,n=6)
    for r,v,w,m in ((.097,.02,-.007,'prep_steel'),(.089,-.007,-.012,'prep_ink'),
                    (.081,-.012,-.014,'prep_ivory')):
        p.rod(m,(cx,cy+v,cz),(cx,cy+w,cz),r,n=48 if detail else 24)
    for j in range(41):
        if not detail and j%2:continue
        t=(-130+6.5*j)*pi/180.
        def mark(r):return (cx+r*sin(t),cy-.015,cz+r*cos(t))
        p.beam('prep_ink' if j<35 else 'oxide',mark(.064 if j%5==0 else .071),mark(.077),
               .0021 if j%5==0 else .0012)
        if j%10==0:
            a,b,c=mark(.052)
            numbers(p,'prep_ink',a,b,c-.005,str(j),.009)
    for path in (((0,0),(0,8)),((0,2),(4,5)),((2,3),(5,0)),
                 ((7,0),(7,8),(11,8),(12,7),(12,5),(11,4),(7,4)),
                 ((15,5),(18,5),(19,4),(19,0),(15,0),(14,1),(14,2),(19,2))):
        curve=[(cx+(a-9.5)*.0014,cy-.015,cz-.037+c*.0014) for a,c in path]
        for u,v in zip(curve,curve[1:]):
            p.beam('prep_ink',u,v,.00105)
    for j in range(3):
        a,c=cx-.106+j*.106,.84
        for r,u,v,m in ((.035,.016,-.002,'prep_bolt'),(.028,0,-.029,'prep_ink'),(.017,-.029,-.033,'prep_pad')):
            p.rod(m,(a,cy+u,c),(a,cy+v,c),r)
    p.layer='supply'
    for j in range(2):
        a,b=cx-.082+j*.156,cy+.153
        p.rod('prep_blue',(a,b,.133),(a,b,.467),.063,n=18)
        p.rod('prep_steel',(a,b,.461),(a,b,.5),.063,.021)
        p.rod('nickel',(a,b,.5),(a,b,.542),.018)
        p.rod('oxide',(a,b,.536),(a,b,.55),.043)
        cable(p,'prep_black',[(a,b,.52),(a,b+.07,.53),(a,b+.11,.62),(a,b+.11,.77)],.011)
        for z in [.199,.389]:p.rod('alloy',(a,b,z),(a,b,z+.018),.065,n=18)
    p.layer='service'
    cable(p,'prep_black',[(cx+.082,cy+.156,.529),(cx+.1,.477,.51),(cx+.21,.43,.42),
          (cx+.27,.41,.162),(x-.222,.45,.111),(x,.491,.146)],.011)
    # Fixed connector behind the head support.
    p.rod('prep_steel',(x,.684,.597+RAISE),(x,.684,.829+RAISE),.029)
    p.rod('orange',(x,.684,.807+RAISE),(x,.684,.875+RAISE),.042)
    p.rod('prep_steel',(x,.625,.851+RAISE),(x,.746,.851+RAISE),.018)
    dial=Part('REC.Dial'+str(i+1),'Suit gauge pointer '+str(i+1),(cx,cy-.021,cz),SRC,detail)
    dial.layer='needle'
    dial.rod('prep_bolt',(cx,cy-.024,cz),(cx,cy-.017,cz),.009)
    dial.beam('oxide',(cx,cy-.021,cz-.016),(cx,cy-.021,cz+.069),.0038,.0038)
    return dial


def hose(detail,i):
    x=(i-1)*2.4
    p=Part('REC.Feed'+str(i+1),'Suit air line '+str(i+1),(x,0,0),SRC,detail)
    hip=Vector((x,*HIP[1:]))
    r=Matrix.Rotation(29*pi/180,3,'X')
    a=hip+r@Vector((-.134,.139,.098))
    d=r@Vector((-.61,0,.79))
    # Route the feed between the outside of the lap and the sleeve sweep.
    path=[a+d*.024,a+d*.034,Vector((x-.171,-.052,.698)),Vector((x-.185,-.063,.69)),
          Vector((x-.201,-.079,.678)),Vector((x-.223,-.096,.675)),Vector((x-.251,-.107,.671)),
          Vector((x-.31,-.14,.617)),
          Vector((x-.388,-.17,.543)),Vector((x-.425,-.212,.341)),Vector((x-.47,-.21,.132)),
          Vector((x-.492,-.157,.043)),Vector((x-.53,-.042,.021)),Vector((x-.601,.17,.021)),
          Vector((x-.625,.309,.055)),Vector((x-.67,.479,.325)),Vector((x-.67,.563,.74)),Vector((x-.671,.633,.84))]
    p.layer='hose'
    cable(p,'prep_ink',path,.012,9)
    for k in (0,-2):
        p.rod('nickel',path[k],path[k].lerp(path[k+1],.65 if k==0 else .4),.014 if k==0 else .016,n=12)
    if detail:
        for j,(a,b) in enumerate(zip(path,path[1:])):
            if j in (0,1):continue
            count=max(2,int((a-b).length/.016))
            for k in range(count):
                p.rod('prep_pad',a.lerp(b,k/count),a.lerp(b,(k+.24)/count),.0128,n=7)
    return p


def underlayer(detail,i):
    # In the test chair, suit trousers and boots are already fitted.
    # Pose space is the same as the closed pressure upper torso.
    p=GarmentPart('REC.Liner'+str(i+1),'Fitting liner '+str(i+1),(0,0,0),SRC,detail)
    p.layer='crew'
    from transfer_crew import tube
    tube(p,'prep_cotton',[(0,0.,.128,.09),(.085,.008,.136,.102),(.24,.013,.143,.108),
                          (.34,.019,.172,.116),(.398,.024,.181,.101),(.447,.016,.154,.086),
                          (.476,.016,.08,.073)],rib=.049)
    tube(p,'prep_liner',[(.445,.018,.086,.084),(.501,.018,.079,.073),(.559,.018,.061,.062)])
    cable(p,'trim',[(0,y,z) for y,z in ((.035,.102),(.23,.124),(.355,.139),(.43,.121),(.477,.095))],.004)
    for s in (-1,1):
        shoulder=Vector((s*.166,.39,.026))
        elbow=Vector((s*.21,.138,.066))
        wrist=Vector((s*.093,.204+s*.042,.16))
        cable(p,'prep_cotton',[shoulder,shoulder.lerp(elbow,.5),elbow,elbow.lerp(wrist,.5),wrist],
              [.069,.061,.054,.045,.033],14 if detail else 9)
        ellipse(p,'prep_liner',shoulder,(.066,.07,.063))
        p.rod(BANDS[i],shoulder.lerp(elbow,.28),shoulder.lerp(elbow,.39),.066,n=18)
        p.rod('prep_ink',wrist.lerp(elbow,.18),wrist,.037,n=14)
        skin='skin'+str(i)
        ellipse(p,skin,wrist+Vector((-s*.026,0,.005)),(.049,.04,.026))
        for k in range(4):
            a=wrist+Vector((-s*.05,.027-k*.018,.009))
            cable(p,skin,[a,a+Vector((-s*.05,.005,-.006)),a+Vector((-s*.07,0,-.018))],
                  [.011,.009,.007],7)
        cable(p,skin,[wrist,wrist+Vector((-s*.029,.042,.004)),wrist+Vector((-s*.06,.05,.015))],.012)
    return p


def blind(detail,i):
    x=(i-1)*2.4
    p=Part('REC.Blind'+str(i+1),'Privacy blind '+str(i+1),(x,0,0),SRC,detail)
    p.layer='fabric'
    def side(a,b):
        direction=Vector(b)-Vector(a)
        normal=direction.cross(Vector((0,0,1))).normalized()
        steps=72 if detail else 24
        points=[Vector(a)+direction*(j/steps)+normal*(.014*cos(24*pi*j/steps)) for j in range(steps+1)]
        # Front, back and reinforced hem.
        for z,h,mat in ((.04,2.26,'prep_curtain'),(.065,.03,'prep_teal'),(.115,.012,'prep_ivory')):
            for sign in [-1,1]:
                delta=normal*(sign*(.002 if z>.04 else .0006))
                verts=[u+delta+Vector((0,0,v)) for u in points for v in (z,z+h)]
                faces=[(k,k+2,k+3,k+1) for k in range(0,2*steps,2)]
                p.geo(mat,verts,faces if sign>0 else [face[::-1] for face in faces])
        p.rod('prep_steel',points[0],points[-1],.012)
    side((x-1.02,1.08,0),(x-1.02,-.93,0))
    side((x-1.02,-.93,0),(x+1.02,-.93,0))
    side((x+1.02,-.93,0),(x+1.02,1.08,0))
    for s in (-1,1):
        p.rod('prep_teal',(x+s*1.02,-.93,.036),(x+s*1.02,-.93,2.302),.023,n=8)
    numbers(p,'prep_ink',x,-.956,1.29,'0'+str(i+1),.18)
    return p


def fitting(detail,knees):
    room=Part('REC.Fitting','Rehearsal fitting room',(0,0,0),SRC,detail)
    p=room
    p.layer='floor'
    p.box('prep_resin',(0,0,-.085),(10.20,8.60,.17))
    for x in range(-6,7): p.box('prep_grey',(.755*x,0,-.0007),(.002,8.58,.0024))
    for y in range(-5,6): p.box('prep_grey',(0,.755*y,-.0007),(10.18,.002,.0022))
    p.layer='lining'
    for side in [-1,1]:
        p.box('prep_ivory',(0,side*4.32,1.57),(10.22,.14,3.22))
        p.box('prep_ivory',(side*5.1,0,1.57),(.14,8.56,3.22))
        p.box('prep_steel',(0,side*4.226,.10),(10.22,.052,.20))
        p.box('prep_steel',(side*5.01,0,.10),(.052,8.50,.20))
        for z,h,m in ((1.05,.23,'prep_teal'),(1.21,.023,'orange'),(2.78,.12,'alloy')):
            p.box(m,(0,side*4.242,z),(10.02,.019,h))
            p.box(m,(side*5.022,0,z),(.019,8.50,h))
        for j in range(-5,6):
            p.box('prep_grey',(.84*j,side*4.245,1.56),(.009,.013,3.12))
    p.box('prep_grey',(0,0,3.195),(10.22,8.6,.09))
    for j in range(-6,7):
        p.box('prep_steel',(.712*j,0,3.142),(.018,8.56,.021))
    for j in range(-5,6):
        p.box('prep_steel',(0,.712*j,3.135),(10.18,.018,.021))
    p.layer='strip'
    for x in (-2.4,0.,2.4):
        for y in (-2.25,-.38,1.34,3.27):
            p.box('prep_pad',(x,y,3.125),(1.83,.36,.11))
            p.box('diffuser',(x,y,3.058),(1.78,.296,.038))
    p.layer='lining'
    # A bank of storage behind the cradles. Narrow reveal lines, latches,
    # vent slots and task rail keep the repeat count modest on Low.
    for j in range(-6,7):
        x=j*.694
        p.box('prep_pad',(x,3.85,1.03),(.691,.66,2.06))
        for z,h in [(.432,.66),(1.405,1.27)]:
            roundbox(p,'prep_ivory' if j%4 else 'prep_grey',(x,3.503,z),(.681,.048,h),.012)
            p.box('prep_black',(x+.24,3.47,z),(.085,.016,.132))
            p.box('alloy',(x+.24,3.459,z-.033),(.067,.018,.027))
            for k in range(4 if detail else 2):
                p.box('prep_pad',(x-.154,3.476,z+.5*h-.065-.023*k),(.206,.015,.007))
    for s in (-1,1):
        p.box('prep_ink',(4.953*s,0,1.18),(.15,1.45,2.36))
        p.box('prep_teal',(4.856*s,0,1.132),(.062,1.31,2.25))
        p.box('prep_pad',(4.82*s,0,1.615),(.04,.53,.65))
        p.box('lift_panel',(4.789*s,0,1.615),(.023,.48,.61))
        p.box('prep_steel',(4.763*s,.47,1.07),(.18,.034,.41))
    p.layer='aisle'
    for k in (-1,1):
        x=4.154*k
        roundbox(p,'prep_steel',(x,-1.124,.43),(.605,1.56,.817),.027)
        roundbox(p,'prep_ivory',(x,-1.124,.86),(.674,1.684,.075),.022)
        for j in range(4):
            p.box('prep_teal',(x-.307*k,-1.124,.197+.175*j),(.022,1.46,.164))
            p.box('alloy',(x-.329*k,-1.124,.21+.175*j),(.029,.441,.037))
    parts=[room]
    for i in range(3):
        x=2.40*(i-1)
        p.socket('bay'+str(i+1),(x,0,0))
        p.layer='mat'
        roundbox(p,'prep_mat',(x,.051,.002),(1.922,1.843,.004),.002)
        for s in (-1,1):
            p.box('prep_grey',(x+.925*s,.051,.0044),(.012,1.768,.001))
            p.box('prep_grey',(x,.051+.888*s,.0044),(1.865,.012,.001))
            p.box('prep_steel',(x+1.02*s,.075,2.63),(.071,2.01,.078))
            p.rod('alloy',(x+1.02*s,.922,2.665),(x+1.02*s,.922,3.14),.013)
        p.box('prep_steel',(x,-.93,2.63),(2.12,.079,.078))
        p.layer='label'
        roundbox(p,'prep_blue',(x,2.13,1.27),(2.355,.104,2.54),.014)
        p.box('prep_teal',(x,2.071,.52),(2.35,.032,.63))
        p.box(BANDS[i],(x,2.064,.876),(2.35,.045,.045))
        # Original orbit sweeps behind individual station markings.
        for k,(r,m) in enumerate(((.37,'prep_teal'),(.28,'alloy'),(.21,'prep_strip'))):
            line=[]
            count=60 if detail else 24
            for j in range(count+1):
                a=tau*j/count
                v=.841*cos(a)
                w=r*sin(a)
                line.append((x+.10+v*.887-w*.461,2.056-k*.007,1.592+w*.887+v*.461))
            cable(p,m,line,.004 if k==2 else .006,n=5)
        for j in range(6):
            centre=(x+.104+.092*cos(j*pi/3),2.033,1.59+.092*sin(j*pi/3))
            p.rod('prep_ivory',centre,(centre[0],2.025,centre[2]),.018,n=9)
        numbers(p,'prep_ivory',x-.87,2.048,1.955,'0'+str(i+1),.22)
        p.layer='kit'
        roundbox(p,'prep_teal',(x+.616,.443,.205),(.244,.253,.396),.026)
        p.rod('nickel',(x+.619,.443,.39),(x+.619,.443,.43),.049)
        cable(p,'prep_ink',[(x+.55,.443,.39),(x+.55,.443,.494),(x+.69,.443,.494),(x+.69,.443,.39)],.013)
        for j in range(6):
            p.box('prep_blue',(x+.616,.313,.156+.022*j),(.158,.02,.009))
        rig=seat(detail,i,knees)
        parts.extend((rig,apparatus(rig,detail,i),hose(detail,i),underlayer(detail,i),blind(detail,i)))
    return parts
