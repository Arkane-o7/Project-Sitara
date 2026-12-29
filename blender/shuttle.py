"""Original final-approach shuttle, in metres from the rear contact centre.

G129/G130 size class. G132–134 panel and window proportions. The equipment,
passenger layout and orange and teal paint scheme are rehearsal choices.
"""
from math import pi,tau,cos,sin
from mathutils import Vector,Matrix
from geometry import Part,FINISH
from marine import cable,ellipse,roundbox,shell


SRC=['G129','G130','G131','G132','G133','G134','G140','G141','synthetic']
FINISH.update({
    'v_pearl':('e5e9e7',.16,.28),'v_trim':('222932',.08,.46),
    'v_clear':('67818a',.07,.115),'v_edge':('adb6bb',.49,.31),
    'v_black':('11181f',.015,.71),'v_blue':('174354',.19,.26),
    'v_orange':('ed731e',.05,.34),'v_green':('128577',.11,.27),
    'v_lamp':('f4efe0',.32,.14),'v_red':('b82020',.13,.22),
    'v_amber':('ff9325',.18,.16),'v_cloth':('40566a',0.,.89),
    'v_face':('8c5436',.03,.72),'v_head':('1c1717',.0,.54),
    'v_silver':('bdc5c9',.7,.21),'v_step':('525762',.08,.79),
})


def wheel(detail,i):
    s=1 if i%2 else -1
    x,y,z=s*.797,3.488 if i>=2 else 0.,.345
    p=Part('REC.Wheel'+('LR','RR','LF','RF')[i],'Shuttle wheel '+str(i+1),(x,y,z),SRC,detail)
    p.layer='tyre'
    # Profile of a 195 mm tyre around a 15 inch rim. No tessellated
    # tread bolts on Low. Rotate about X to advance the contact patch.
    profile=[(-.078,.189),(-.0975,.232),(-.0975,.282),(-.092,.318),
             (-.084,.34),(-.067,.345)]
    if detail:
        for d in [-.043,0.,.043]:
            profile.extend([(d-.005,.345),(d-.004,.339),(d+.004,.339),(d+.005,.345)])
    profile+=[(.067,.345),(.084,.34),(.092,.318),(.0975,.282),(.0975,.232),(.078,.189)]
    def ring(mat,shape):
        n=40 if detail else 20
        sections=[[(x+d,y+r*cos(tau*k/n),z+r*sin(tau*k/n)) for d,r in shape] for k in range(n)]
        m=len(shape)
        # Closed radial section. The axial/radial contour above goes
        # clockwise, so the cross product points away from the tread.
        p.geo(mat,[v for row in sections for v in row],
              [(k*m+j,(k+1)%n*m+j,(k+1)%n*m+(j+1)%m,k*m+(j+1)%m)
               for k in range(n) for j in range(m)])
    ring('v_trim',profile)
    p.layer='rim'
    ring('v_silver',[(-.088,.166),(-.091,.193),(-.085,.203),(.085,.203),(.091,.193),(.088,.166)])
    p.rod('v_black',(x-.067,y,z),(x+.067,y,z),.182,n=24)
    p.rod('v_edge',(x+.065*s,y,z),(x+.088*s,y,z),.115,.096,n=24)
    p.rod('v_silver',(x+.087*s,y,z),(x+.101*s,y,z),.064,n=20)
    for j in range(10):
        a=tau*j/10
        ray=Vector((0.,cos(a),sin(a)))
        c=Vector((x+.078*s,y,z))
        p.box('v_edge',c+.137*ray,(.019,.106,.032),rotation=Matrix.Rotation(a,3,'X'))
        if detail and j%2:
            pin=c+.083*ray
            p.rod('v_trim',pin,pin+Vector((s*.014,0,0)),.014,n=6)
    return p


def breadth(z):
    return .9525-max(0.,z-1.10)*.094-max(0.,.63-z)*.063


def panel(p,s,mat,yz,lip=0.,depth=.03,layer=None):
    """Press the contour through a tapered side wall, winding outwards."""
    points=[(s*(breadth(z)+lip-t),y,z) for t in (0.,depth) for y,z in yz]
    n=len(yz)
    area=sum(y*yz[(i+1)%n][1]-z*yz[(i+1)%n][0] for i,(y,z) in enumerate(yz))
    faces=[list(range(n)),list(reversed(range(n,2*n)))]
    faces+=[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)]
    if area*s<0:faces=[tuple(reversed(f)) for f in faces]
    p.geo(mat,points,faces,layer=layer)


def strip(p,s,mat,a,b,h,k,lip=0.,depth=.03,layer=None):
    panel(p,s,mat,[(a,h),(b,h),(b,k),(a,k)],lip,depth,layer)


def gasket(p,s,yz):
    # Rounded rubbers around the actual opening.
    n=4 if p.detail else 2
    points=[]
    for i,corner in enumerate(yz):
        c=Vector(corner)
        a=c+(Vector(yz[i-1])-c).normalized()*.061
        b=c+(Vector(yz[(i+1)%len(yz)])-c).normalized()*.061
        for j in range(n+1):
            t=j/n
            y,z=a*(1-t)**2+c*2*t*(1-t)+b*t**2
            points.append((s*(breadth(z)-.006),y,z))
    p.layer='trim'
    cable(p,'v_trim',points+[points[0]],.024,8 if p.detail else 5)
    panel(p,s,'v_clear',yz,-.008,.006,'glazing')


def paint(p,s,a,b):
    for mat,h,k in [('v_orange',1.031,1.102),('v_blue',.856,1.018),('v_green',.805,.843)]:
        strip(p,s,mat,a,b,h,k,.003,.006,'trim')


def access(p,s,a,b,entry=False):
    p.layer='skin'
    h=.342
    if entry:
        strip(p,s,'v_pearl',a,b,h,1.272)
        strip(p,s,'v_trim',a,b,h,h+.042,.004,.012,'trim')
    strip(p,s,'v_pearl',a,b,1.272,1.31)
    strip(p,s,'v_pearl',a,a+.078,1.31,1.954)
    strip(p,s,'v_pearl',b-.078,b,1.31,1.954)
    strip(p,s,'v_pearl',a,b,1.954,2.022)
    gasket(p,s,[(a+.078,1.31),(b-.078,1.31),(b-.078,1.954),(a+.078,1.954)])
    if entry:
        paint(p,s,a,b)
        p.box('v_trim',(s*.944,b-.142,1.19),(.018,.146,.042))
        p.rod('v_edge',(s*.973,b-.2,1.197),(s*.973,b-.085,1.197),.012,n=8)
        for u in (a,b):
            cable(p,'v_trim',[(s*breadth(z),u,z) for z in (.35,.65,1.1,2.02)],.005)

def flanks(p,s):
    # The lower side closes around the wheel, leaving space for steering.
    p.layer='skin'
    ranges=[(-.992,.995,[0.]),(2.145,4.28,[3.488])] if s<0 else [(-.992,4.28,[0.,3.488])]
    n=18 if p.detail else 10
    for a,b,centres in ranges:
        outline=[(a,.317)]
        for y in centres:
            arc=[(y-.409*cos(t),.365+.409*sin(t)) for t in (pi*i/n for i in range(n+1))]
            outline.extend([(y-.409,.317),*arc,(y+.409,.317)])
            start=(s*(breadth(.317)-.014),y-.409,.317)
            cable(p,'v_trim',[start]+[(s*min(.9345,breadth(z)-.008),u,z) for u,z in arc]+[(start[0],y+.409,.317)],.018,8)
            # Dark inner mudguard spanning the tyre cavity.
            for (y0,z0),(y1,z1) in zip(arc,arc[1:]):
                p.geo('v_trim',[(s*x,u,z) for u,z in [(y0,z0),(y1,z1)] for x in ((.622 if y>1 else .676),.93)],
                      [(0,1,3,2),(0,2,3,1)],'arch')
        end=[(b,.317),(b,.807),(3.737,1.272)] if b>4 else [(b,.317),(b,1.272)]
        panel(p,s,'v_pearl',outline+end+[(a,1.272)])
        paint(p,s,a,min(b,3.884))
    access(p,s,-.992,.995)
    if s>0:access(p,s,.995,2.145)
    p.layer='skin'
    strip(p,s,'v_pearl',2.145,2.249,1.272,2.022)
    panel(p,s,'v_pearl',[(2.249,1.272),(3.737,1.272),(3.682,1.31),(2.249,1.31)])
    strip(p,s,'v_pearl',2.249,3.,1.954,2.022)
    panel(p,s,'v_pearl',[(3.579,1.31),(3.682,1.31),(3.,2.022),(2.901,1.954)])
    gasket(p,s,[(2.249,1.31),(3.579,1.31),(2.901,1.954),(2.249,1.954)])
    p.layer='trim'
    x=s*.949
    # Driver and attendant doors, rub strips and folding mirrors.
    cable(p,'v_trim',[(s*(breadth(z)+.005),2.19,z) for z in (.334,.63,1.105,2.01)],.0055)
    cable(p,'v_trim',[(s*(breadth(z)+.005),y,z) for y,z in [(3.133,.38),(3.09,.8),(3.12,1.118),(3.40,1.30)]],.005)
    p.box('v_trim',(x,2.338,1.191),(.023,.157,.041))
    p.rod('v_edge',(s*.969,2.275,1.195),(s*.969,2.4,1.195),.009,n=8)
    p.rod('v_trim',(x,3.433,1.286),(s*1.036,3.401,1.365),.021,n=9)
    roundbox(p,'v_trim',(s*1.037,3.412,1.456),(.181,.102,.224),.029)
    roundbox(p,'v_edge',(s*1.037,3.355,1.456),(.158,.016,.204),.012)
    p.rod('v_silver',(s*.953,.51,.277),(s*.953,2.994,.277),.023,n=12)
    p.box('v_trim',(s*.827,1.741,.274),(.22,2.51,.046))
    for y in ([.983,2.141] if s<0 else [.9,1.4,1.9]):
        p.box('v_step',(s*.752,y,.244),(.438,.062,.069))
    # A short original service mark and three seating bars.
    for i in range(3):
        u=-.762+.118*i
        panel(p,s,'v_pearl',[(u,.872),(u+.062,.872),(u+.146,1.004),(u+.084,1.004)],.006,.004)
    if s<0:
        strip(p,s,'v_edge',-.58,.991,1.19,1.227,.008,.018)
        strip(p,s,'v_trim',-.55,.988,1.197,1.21,.012,.008)
    p.box('v_amber',(s*.956,3.831,.877),(.018,.113,.046))


def top(p):
    p.layer='roof'
    # Rounded eaves and a high glass-fibre roof. Keep the rear corners
    # tapered, with a rising front cap above the raked windscreen.
    rows=[]
    for y,r,f in [(-1.,.78,.13),(-.973,.84,.725),(-.91,.864,.938),
                  (-.811,.866,1.),(-.48,.866,1.),(.5,.866,1.),(1.65,.866,1.),
                  (2.35,.866,1.),(2.505,.866,.968),(2.614,.866,.866),
                  (2.86,.866,.32),(2.971,.861,.012)]:
        profile=[(-r,2.013),(-r*.963,2.013+.168*f),(-r*.902,2.013+.336*f),
                 (-r*.857,2.013+.391*f),(-r*.797,2.013+.424*f),(-r*.64,2.013+.444*f),
                 (0,2.013+.466*f)]
        mirror=[(-x,z) for x,z in reversed(profile[:-1])]
        outer=profile+mirror
        inner=[(x*.946,2.013+(z-2.013)*.914) for x,z in reversed(outer)]
        rows.append([(x,y,z) for x,z in outer+inner])
    shell(p,'v_pearl',rows,True)
    for s in [-1,1]:
        cable(p,'v_edge',[(s*.863,-.95,2.016),(s*.875,.34,2.016),(s*.875,2.93,2.016)],.016,n=8)
        cable(p,'v_trim',[(s*.783,-.94,2.118),(s*.861,-.96,2.035),(s*.856,-.96,1.924)],.012)
    # Inner headliner with its own normals and cabin lighting fixtures.
    p.layer='seat'
    # The interior must reach the specified headroom above the floor.
    p.box('v_cloth',(0,.81,2.420),(1.374,3.51,.043))
    for k in range(3):
        y=-.22+k*1.16
        roundbox(p,'v_lamp',(0,y,2.39),(.463,.083,.027),.007)
    p.layer='trim'
    roundbox(p,'v_edge',(0,.338,2.47),(1.11,1.62,.053),.021)
    roundbox(p,'v_pearl',(0,.338,2.569),(1.097,1.59,.20),.083)
    for j in range(7 if p.detail else 4):
        y=-.245+j*.079
        p.box('v_trim',(0,y,2.669),(.788,.025,.002))
    if p.detail:
        for x in (-.54,-.272,0,.272,.54):
            p.rod('v_edge',(x,1.21,2.482-.077*x*x),(x,2.382,2.482-.077*x*x),.012,n=8)

def bonnet(p):
    p.layer='front'
    # Shallow point on the scuttle, stepped nose and laminated screen.
    def section(y,z,w,c):
        return [(x*w,y+c*(1.-x*x),z) for x in (-1.,-.8,-.5,0,.5,.8,1.)]
    stations=[(4.286,.323,.931,.026),(4.291,.588,.944,.031),
              (4.288,.781,.95,.031),(4.252,.84,.948,.032),
              (3.723,1.273,.932,.034),(3.646,1.309,.926,.029)]
    rows=[section(*s) for s in stations]
    for sides,mat in [(rows,'v_pearl'),([section(y-.041,z,w,c) for y,z,w,c in stations],'v_trim')]:
        for j in range(len(sides)-1):
            for k in range(6):
                v=[sides[j][k],sides[j+1][k],sides[j+1][k+1],sides[j][k+1]]
                p.geo(mat,v,[(0,1,2,3) if mat=='v_pearl' else (3,2,1,0)])
    def wind(a,t):
        return (a*(.926-.068*t),3.646-.675*t+(.029+.022*t)*(1-a*a),1.309+t*.71)
    n=10 if p.detail else 4
    p.layer='glazing'
    for j in range(n):
        a,b=-1+2*j/n,-1+2*(j+1)/n
        face=[wind(a,0),wind(a,1),wind(b,1),wind(b,0)]
        p.geo('v_clear',face,[(0,1,2,3)])
    p.layer='front'
    for t in (0.,1.):
        cable(p,'v_trim',[wind(-1+2*j/n,t) for j in range(n+1)],.027)
    for s in (-1,1):
        cable(p,'v_pearl',[wind(s,0.),wind(s,1.)],.044)
        cable(p,'v_trim',[wind(s*.948,0.),wind(s*.948,1.)],.022)
        # Screen wiper arms, lower seal and rain lip.
        lo=Vector(wind(s*.48,0.))
        high=Vector(wind(s*.48-.173,.142))+Vector((0,.026,.01))
        p.rod('v_trim',lo,high,.01,n=7)
        p.rod('v_black',high-Vector((.247,0,0)),high+Vector((.247,0,0)),.011,n=6)
        lamp=s*.733
        roundbox(p,'v_trim',(lamp,4.308,.672),(.408,.075,.223),.026)
        p.layer='beam'
        roundbox(p,'v_lamp',(lamp,4.346,.684),(.344,.038,.159),.013)
        p.layer='front'
        roundbox(p,'v_amber',(s*.893,4.353,.684),(.058,.046,.157),.009)
        if p.detail:
            for j in range(6):
                p.box('v_edge',(lamp+(j-2.5)*.046,4.367,.684),(.004,.004,.133))
        p.box('v_black',(s*.742,4.402,.351),(.269,.037,.087))
        p.rod('v_lamp',(s*.789,4.402,.351),(s*.789,4.419,.351),.038,n=12)
    # Original badge and slatted grille, no conversion bull bar.
    roundbox(p,'v_trim',(0.,4.34,.652),(1.074,.074,.26),.023)
    for j in range(4):
        p.box('v_black',(0,4.378,.588+j*.044),(.998,.005,.028))
        p.box('v_edge',(0,4.385,.588+j*.044),(.998,.014,.006))
    p.rod('v_silver',(0,4.38,.66),(0,4.399,.66),.074,n=18)
    p.rod('v_blue',(0,4.399,.66),(0,4.401,.66),.061,n=18)
    p.beam('v_orange',(-.036,4.405,.631),(.034,4.405,.689),.018)
    roundbox(p,'v_trim',(0,4.269,.419),(1.881,.296,.268),.067)
    p.box('v_black',(0,4.417,.369),(.931,.003,.132))
    p.box('v_edge',(0,4.418,.488),(.431,.004,.099))
    # Project the grille lip and registration recess clear of the bumper.
    for j in range(5):
        p.box('v_trim',((j-2)*.04,4.4205,.488),(.014,.001,.046))
    for s in (-1,1):
        cable(p,'v_edge',[(s*.799,4.312,.801),(s*.794,4.23,.893),
                          (s*.78,3.793,1.248),(s*.758,3.748,1.28)],.009)
    for j in range(5):
        y=3.776+j*.037
        z=1.273-(y-3.723)*.818+.042
        p.box('v_trim',(-.249,y,z),(.44,.029,.027),rotation=Matrix.Rotation(-.684,3,'X'))


def aft(p):
    p.layer='rear'
    roundbox(p,'v_trim',(0,-.928,.415),(1.89,.218,.258),.048)
    p.box('v_pearl',(0,-.964,.907),(1.831,.073,.732))
    p.box('v_pearl',(0,-.962,1.991),(1.716,.067,.075))
    for s in (-1,1):
        p.box('v_pearl',(s*.826,-.966,1.615),(.157,.059,.691))
        p.box('v_trim',(s*.39,-.972,1.291),(.74,.057,.052))
        p.box('v_trim',(s*.39,-.972,1.938),(.74,.057,.052))
        p.box('v_trim',(s*.748,-.972,1.61),(.034,.057,.66))
        p.box('v_clear',(s*.384,-.961,1.61),(.744,.013,.653),layer='glazing')
        roundbox(p,'v_trim',(s*.84,-.995,.827),(.122,.058,.457),.018)
        for j,mat in enumerate(('v_red','v_lamp','v_red','v_amber')):
            p.box(mat,(s*.84,-1.027,.655+j*.114),(.096,.016,.092),
                  layer=('tail','rear','stop','rear')[j])
        p.box('v_trim',(s*.137,-1.01,1.14),(.151,.028,.037))
    p.box('v_trim',(0,-.964,1.607),(.058,.074,.701))
    for mat,z,h in [('v_blue',.937,.162),('v_orange',1.068,.071),('v_green',.824,.038)]:
        p.box(mat,(0,-1.003,z),(1.54,.009,h))
    p.box('v_trim',(0,-1.007,1.265),(.014,.014,1.43))
    p.box('v_edge',(0,-1.023,.702),(.391,.019,.103))

def seats(p):
    p.layer='floor'
    p.box('v_step',(0,1.56,.455),(1.216,4.998,.08))
    p.box('v_step',(0,1.73,.442),(1.828,2.526,.106))
    for s in [-1,1]:
        p.box('v_step',(s*.759,-.705,.459),(.309,.479,.072))
        p.box('v_step',(s*.759,4.07,.459),(.309,.263,.072))
    for x,y in [(-.46,1.066),(.46,1.066),(.46,2.206)]:
        p.box('v_trim',(x,y,.500),(.368,.291,.010),layer='seat')
    p.layer='trim'
    p.box('v_black',(0,1.511,.293),(1.16,4.53,.226))
    for cy in (0,3.488):
        p.rod('v_trim',(-.79,cy,.345),(.79,cy,.345),.079)
        # Enclose the two arch tops without bridging the aisle.
        inner=.622 if cy else .676
        for s in (-1,1):
            p.box('v_trim',(s*(inner-.015),cy,.575),(.03,.824,.398))
            p.box('v_step',(s*(inner+.91)*.5,cy,.786),(.91-inner+.052,.849,.034))
    p.box('v_trim',(-.857,1.569,.402),(.153,1.14,.148))
    p.box('v_amber',(-.943,1.569,.477),(.018,1.059,.033))
    p.box('v_blue',(0,-.862,.978),(1.561,.102,.944))
    for i,(x,y,z) in enumerate([(-.46,.52,.935),(.46,.52,.935),(.46,1.66,.935),(.463,2.775,.943)]):
        p.layer='seat'
        if i<3:p.socket('hip'+str(i+1),(x,y,z))
        roundbox(p,'v_trim',(x,y+.109,.63),(.45,.43,.261),.049)
        roundbox(p,'v_cloth',(x,y+.118,.798),(.543,.47,.106),.05)
        roundbox(p,'v_blue',(x,y+.113,.739),(.558,.485,.044),.014)
        tilt=Matrix.Rotation(.139,3,'X')
        p.box('v_cloth',(x,y-.176,1.135),(.528,.085,.721),rotation=tilt)
        p.box('v_blue',(x,y-.235,1.144),(.525,.036,.708),rotation=tilt)
        p.box('v_edge',(x,y-.213,1.499),(.215,.021,.125))
        roundbox(p,'v_cloth',(x,y-.23,1.606),(.332,.154,.212),.052)
        # Tapes at the seat edges show the individual belts and latches.
        for s in (-1,1):
            p.rod('v_trim',(x+s*.245,y+.074,.748),(x+s*.223,y-.017,.925),.019,n=8)
            p.box('v_red',(x+s*.223,y-.017,.933),(.044,.052,.022))
            if p.detail:
                p.rod('v_edge',(x+s*.263,y-.166,.807),(x+s*.263,y-.228,1.469),.013,n=8)
        if i<3:
            cable(p,'v_trim',[(x-.222,y,.867),(x-.16,y+.069,.998),
                  (x,y+.091,1.039),(x+.16,y+.069,.998),(x+.222,y,.867)],.019,7)
    p.layer='trim'
    # Centre aisle and cabin controls.
    p.box('v_blue',(-.084,1.745,.499),(.39,2.174,.006))
    for x in (-.27,.102):
        p.box('v_edge',(x,1.745,.502),(.011,2.165,.003))
    roundbox(p,'v_trim',(0,3.589,1.108),(1.757,.274,.238),.069)
    p.box('v_edge',(0,3.452,1.146),(1.601,.022,.026))
    for x in (-.726,-.189,.092,.731):
        p.box('v_black',(x,3.435,1.147),(.111,.023,.079))
        if p.detail:
            for j in range(3):
                p.box('v_edge',(x,3.419,1.123+j*.021),(.103,.009,.004))
    roundbox(p,'v_black',(.436,3.507,1.233),(.43,.271,.142),.039)
    for x in (.36,.506):
        p.rod('v_edge',(x,3.379,1.232),(x,3.365,1.232),.063,n=14)
        p.rod('v_black',(x,3.364,1.232),(x,3.359,1.232),.057,n=14)
    p.rod('v_trim',(.463,3.571,1.02),(.463,3.243,1.19),.052)
    hub=Vector((.463,3.243,1.19))
    def spoke(phi):
        return hub+Vector((.195*cos(phi),.114*sin(phi),.158*sin(phi)))
    cable(p,'v_black',[spoke(i*tau/24) for i in range(25)],.018,7)
    for a in (pi,0,pi*1.5):
        p.beam('v_trim',hub,spoke(a),.03,.049)
    ellipse(p,'v_trim',hub,(.093,.05,.069))


def driver(p):
    """Anonymous seated operator looking ahead in the rehearsal."""
    p.layer='pilot'
    x=.463
    ellipse(p,'v_blue',(x,2.764,1.145),(.192,.108,.298))
    ellipse(p,'v_trim',(x,2.777,.947),(.159,.127,.111))
    cable(p,'v_edge',[(x+.173,2.692,1.424),(x+.112,2.873,1.323),
                      (x-.047,2.888,1.114),(x-.184,2.811,.933)],.022)
    p.rod('v_face',(x,2.792,1.364),(x,2.807,1.49),.058)
    ellipse(p,'v_face',(x,2.813,1.564),(.087,.102,.119))
    ellipse(p,'v_head',(x,2.777,1.612),(.094,.103,.084))
    ellipse(p,'v_face',(x,2.911,1.558),(.016,.023,.025))
    for s in (-1,1):
        ellipse(p,'v_face',(x+s*.087,2.809,1.559),(.014,.021,.033))
        ellipse(p,'v_trim',(x+s*.033,2.91,1.59),(.039,.009,.023))
        palm=(x+s*.183,3.279,1.24)
        elbow=(x+s*.215,2.947,1.119)
        shoulder=(x+s*.15,2.773,1.317)
        cable(p,'v_blue',[shoulder,elbow,palm],[.087,.057,.038],9)
        ellipse(p,'v_blue',elbow,(.058,.063,.062))
        ellipse(p,'v_face',palm,(.041,.041,.05))
        cable(p,'v_trim',[(x+s*.081,2.777,.956),(x+s*.089,3.146,.95),
                          (x+s*.104,3.221,.582)],[.089,.086,.057],10)
        ellipse(p,'v_black',(x+s*.104,3.286,.551),(.062,.12,.057))


def shuttle(detail):
    p=Part('REC.Van','Final approach shuttle',(0.,0.,0.),SRC,detail)
    p.socket('rear',(0.,0.,0.))
    p.socket('front',(0.,3.488,0.))
    p.socket('door',(-.953,1.57,.495))
    p.socket('windscreen',(-.463,2.878,1.624))
    for s in (-1,1):flanks(p,s)
    bonnet(p)
    aft(p)
    top(p)
    seats(p)
    driver(p)
    slide=Part('REC.Slide','Port sliding door',(0.,0.,0.),SRC,detail)
    access(slide,-1,1.,2.14,True)
    return [p,slide,*(wheel(detail,i) for i in range(4))]
