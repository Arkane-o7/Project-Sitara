"""CE20 family reconstruction for CY. See research/geometry.md and G175–179.

The exit stays at the simulated thrust origin. The photographed article
has no published G1 section. Dimensions and assembly details are proxies.
"""
from math import cos, sin, tau
from mathutils import Vector
from geometry import polar

EXIT=21.47
# Height above the exit, outer radius and inner radius in metres. The
# opening to throat area ratio follows the full nozzle in G177 / G178.
WALL=(
    (0,.728,.690),(.020,.728,.687),(.032,.710,.685),(.080,.698,.677),
    (.21,.679,.660),(.40,.643,.626),(.67,.583,.566),(.83,.541,.524),
    (.98,.489,.472),(1.12,.437,.420),(1.22,.395,.378),(1.35,.337,.320),
    (1.51,.257,.239),(1.60,.216,.197),(1.66,.183,.164),(1.73,.139,.120),
    (1.78,.105,.088),(1.82,.092,.072),(1.845,.090,.069),(1.87,.094,.073),
    (1.918,.127,.106),(1.97,.173,.149),(2.02,.181,.155),(2.26,.181,.155))


def line(p,material,points,radius,layer='feed'):
    """Sweep closed tubing with eased elbows and parallel-transport frames."""
    route=[Vector(v) for v in points]
    path=[route[0]]
    for a,b,c in zip(route,route[1:],route[2:]):
        reach=min((b-a).length*.42,(c-b).length*.42,radius*2.9)
        lo=b+(a-b).normalized()*reach
        hi=b+(c-b).normalized()*reach
        for t in ((0.,.33,.67,1.) if p.detail else (0.,.5,1.)):
            path.append(lo.lerp(b,t).lerp(b.lerp(hi,t),t))
    path.append(route[-1])
    steps=[(b-a).normalized() for a,b in zip(path,path[1:])]
    axes=[steps[0]]+[(a+b).normalized() for a,b in zip(steps,steps[1:])]+[steps[-1]]
    verts=[]
    faces=[]
    count=10 if p.detail else 6
    right=axes[0].orthogonal().normalized()
    for j,(point,axis) in enumerate(zip(path,axes)):
        right=(right-axis*right.dot(axis)).normalized()
        up=axis.cross(right)
        for i in range(count):
            a=tau*i/count
            verts.append(point+radius*(right*cos(a)+up*sin(a)))
            if j:
                k=(j-1)*count+i
                m=(j-1)*count+(i+1)%count
                faces.append((k,m,m+count,k+count))
    faces.extend([tuple(reversed(range(count))),tuple(range(len(verts)-count,len(verts)))])
    p.geo(material,verts,faces,layer)


def nozzle(p):
    p.lathe("burnish",[(EXIT+z,r) for z,r,_ in WALL]+
            [(EXIT+z,r) for z,_,r in reversed(WALL)],layer="bell")
    # Narrow seam, shallow clamp ears and fittings. No transport cover.
    p.band("seam",EXIT+.006,.730,.009,depth=.004,layer="engine")
    for i in range(6):
        a=.31+i*tau/6
        p.box("steel",polar(a,.731,EXIT+.021),(.029,.043,.035),a,layer="engine")
        if p.detail:
            p.beam("alloy",polar(a,.741,EXIT+.022),polar(a,.693,EXIT+.097),.016,layer="engine")
            p.rod("alloy",polar(a,.710,EXIT+.063),polar(a,.752,EXIT+.063),
                  .011,n=8,layer="engine")
    if p.detail:
        p.band("seam",EXIT+.669,.584,.004,depth=.005,layer="engine")
        for i in range(12):
            a=tau*i/12
            for h,r in ((.19,.683),(.404,.643),(.667,.584),(.977,.490),(1.219,.396)):
                p.box("seam",polar(a,r,EXIT+h),(.005,.012,.011),a,layer="engine")
    # Interrupted stiff collars and thrust chamber. The narrow throat
    # remains open through both sections to the recessed injector.
    for z,r,h in ((1.558,.247,.036),(1.735,.151,.028),(2.06,.202,.028),(2.223,.223,.06)):
        p.band("steel",EXIT+z,r,h,depth=.034,layer="engine")
    p.rod("gunmetal",(0,0,EXIT+2.244),(0,0,EXIT+2.327),.162,.228,n=p.n,layer="engine")
    p.rod("alloy",(0,0,EXIT+2.296),(0,0,EXIT+2.493),.252,.153,n=p.n,layer="engine")
    p.rod("steel",(0,0,EXIT+2.46),(0,0,EXIT+2.771),.128,.109,n=24,layer="engine")
    p.rod("alloy",(0,0,EXIT+2.751),(0,0,EXIT+2.80),.232,n=p.n,layer="engine")
    if p.detail:
        for i in range(24):
            a=tau*i/24
            p.rod("steel",polar(a,.203,EXIT+2.74),polar(a,.203,EXIT+2.755),
                  .012,n=6,layer="engine")
    p.socket("nozzle",(0,0,EXIT))


def bypass(p):
    # Off-axis outlet in G22 and G176. Approximate clocking, size and
    # routing. No distinct simulated engine, steering, mass or telemetry.
    x,y=.085,-.558
    a=EXIT+1.345
    p.lathe("alloy",[(a,.101),(a+.02,.101),(a+.166,.069),(a+.402,.069),
                      (a+.402,.057),(a+.166,.057),(a+.012,.090),(a,.090)],
            x,y,n=24 if p.detail else 12,layer="turbine")
    p.socket("turbine",(x,y,a))
    for i in (0,1,2):
        p.band("steel",a+.19+i*.081,.076,.013,x,y,n=20 if p.detail else 10,layer="turbine")
    p.rod("steel",(x,y,a+.398),(x,y,a+.469),.083,.15,n=24,layer="turbine")
    p.rod("gunmetal",(x,y,a+.464),(x,y,a+.62),.154,.13,n=24,layer="turbine")
    p.band("alloy",a+.54,.16,.028,x,y,n=24,layer="turbine")
    p.rod("alloy",(x,y,a+.61),(x,y,a+.691),.134,.082,n=24,layer="turbine")
    line(p,"alloy",[(x,y,a+.656),(x,y,a+.79),(.258,-.42,a+.85),(.339,-.237,a+.85)],
         .066,"turbine")
    for sign in (-1,1):
        p.beam("steel",(x+sign*.07,y,a+.476),(sign*.132,-.14,EXIT+2.116),
               .032,layer="turbine")


def unions(p,x,y,z,radius,count):
    # A bolted pump flange, bosses, and two banded couplings.
    for h,r,d,mat in ((-.061,1.02,.017,"alloy"),(.102,1.,.017,"alloy"),
                      (.199,.66,.018,"steel"),(.235,.685,.011,"alloy")):
        p.band(mat,z+h,r*radius,d,x,y,n=20,depth=.024,layer="manifold")
    for i in range(count):
        a=tau*i/count
        p.rod("alloy",polar(a,1.021*radius,z+.055,x,y),polar(a,1.021*radius,z+.079,x,y),
              .008,n=6,layer="manifold")


def valves(p):
    # G176, off-centre block and the pair of rising branches. Leave the
    # hard stand, protective nozzle apparatus and transport covers behind.
    z=EXIT
    p.box("steel",(-.452,-.208,z+1.98),(.139,.143,.34),-.20,layer="manifold")
    p.box("alloy",(-.489,-.283,z+2.02),(.124,.061,.316),-.20,layer="manifold")
    line(p,"alloy",[(-.442,-.256,z+2.138),(-.449,-.328,z+2.391),
                     (-.218,-.407,z+2.515),(-.111,-.12,z+2.476)],.031)
    line(p,"alloy",[(-.495,-.222,z+1.878),(-.541,-.12,z+1.752),
                     (-.464,.27,z+1.613),(-.307,.38,z+1.909),(-.298,.18,z+2.16)],.029)
    line(p,"chalk",[(.049,-.555,z+1.745),(.323,-.527,z+1.743),
                     (.44,-.465,z+1.812),(.413,-.288,z+2.153)],.045)
    if not p.detail:
        return
    for i in range(3):
        a=z+1.90+i*.094
        p.rod("steel",(-.504,-.293,a),(-.504,-.347,a),.037,n=14,layer="manifold")
        p.rod("seam",(-.504,-.343,a),(-.504,-.356,a),.029,n=12,layer="manifold")
        line(p,"alloy",[(-.439,-.29,a),(-.397,-.394,a),(-.245,-.313,a-.06),
                       (-.132,-.164,a-.025)],.013)
        x=.18+i*.064
        y=-.555+(x-.049)*.102
        p.rod("seam",(x,y,z+1.744),(x+.015,y+.002,z+1.744),.046,n=16,layer="manifold")
    for i in range(3):
        y=-.36-i*.03
        line(p,"alloy",[(-.345,-.021,z+2.095+.034*i),(-.285,y,z+2.22),(-.25,y-.02,z+2.431),
                         (.09,y,z+2.455),(.319,y,z+2.34),(.323,-.19,z+2.189+.034*i)],.011)
    # Small flange plenum below the pump, return elbows alongside it.
    p.rod("steel",(-.31,-.372,z+1.64),(-.31,-.202,z+1.64),.082,n=20,layer="manifold")
    p.rod("alloy",(-.31,-.373,z+1.64),(-.31,-.35,z+1.64),.091,n=20,layer="manifold")
    line(p,"copper",[(-.321,-.216,z+1.645),(-.284,-.178,z+1.835),
                      (-.455,-.10,z+1.88),(-.424,-.035,z+2.097)],.02)
    for i in range(2):
        a=z+1.926+i*.081
        line(p,"alloy",[(.073,.131,a),(.034,.348,a),(.31,.379,a+.026),
                         (.443,.331,a+.07),(.401,.013,a+.157),(.381,-.114,a+.169)],.017)


def machinery(p):
    # G22 describes separate pumps. G175–176 show unequal housings,
    # curved pipes and a small auxiliary duct. Routes are illustrative.
    for sign,radius,z,y in ((1,.144,2.184,-.156),(-1,.169,2.118,.087)):
        x=.354*sign
        a=EXIT+z
        for mat,lo,hi,r,s in (("steel",-.218,-.138,.62,1.),("alloy",-.142,.119,1.,.92),
                              ("steel",.115,.186,.93,.59),("alloy",.18,.25,.59,.59)):
            p.rod(mat,(x,y,a+lo),(x,y,a+hi),r*radius,s*radius,
                  n=24 if p.detail else 12,layer="manifold")
        if p.detail:
            unions(p,x,y,a,radius,12)
        for h in (-.135,.034):
            p.band("steel",a+h,1.058*radius,.03,x,y,n=24 if p.detail else 12,
                   depth=.03,layer="manifold")
        p.beam("alloy",(x,y,a+.075),(0,0,EXIT+2.337),.064,layer="manifold")
        line(p,"chalk",[(x,y,a+.225),(x,y,a+.32),(.57*sign,y+.197,EXIT+2.497),
                         (.723*sign,.28+.073*sign,EXIT+2.552),
                         (.821*sign,.358+.12*sign,EXIT+2.699)],.058)
        line(p,"copper",[(x,y,a-.166),(x+.126*sign,y,a-.19),(.54*sign,.286,EXIT+2.28),
                           (.348*sign,.37,EXIT+2.46),(.078*sign,.144,EXIT+2.385)],.037)
        line(p,"steel",[(x,y,a-.14),(x,y,EXIT+1.794),(.265*sign,.205,EXIT+1.66),
                         (.114*sign,.142,EXIT+1.632)],.04)
    line(p,"alloy",[(-.337,.051,EXIT+2.03),(-.56,-.064,EXIT+1.91),
                     (-.543,-.27,EXIT+1.658),(-.368,-.355,EXIT+1.546),
                     (-.091,-.22,EXIT+1.577)],.023)
    if not p.detail:
        return
    for i in range(3):
        a=EXIT+1.693+.038*i
        line(p,"alloy",[(.353,-.181,EXIT+2.037+.038*i),(.577,-.223,EXIT+1.936+.038*i),
                         (.569,-.34,a),(.4,-.436,a-.037),(.124,-.558,a-.037)],.011)
    for i in range(11):
        angle=.13*i+.57
        a=polar(angle,.213,EXIT+2.071)
        b=polar(angle,.258,EXIT+2.338)
        p.rod("alloy",a,b,.015,n=8,layer="manifold")
        p.rod("steel",polar(angle,.223,EXIT+2.142),polar(angle,.233,EXIT+2.179),
              .021,n=8,layer="manifold")
    for i in range(4):
        k=i*.035
        line(p,"alloy",[(-.28,.08+k,EXIT+2.194),(-.48,.203+k,EXIT+2.38),
                        (-.304,.41+k,EXIT+2.587),(.019,.182,EXIT+2.363)],.009)


def support(p):
    # Retain the CY skirt at the existing joint. A corrugated centre
    # carries the engine. Compare G22 and G179, with transport caps off.
    p.band("chalk",24.224,1.938,.062,depth=1.724,layer="mount")
    p.rod("steel",(0,0,24.253),(0,0,24.319),.23,.151,n=p.n,layer="mount")
    p.band("seam",23.528,1.953,.064,depth=.127,layer="mount")
    p.band("alloy",24.156,1.93,.11,depth=.145,layer="mount")
    p.lathe("alloy",[(23.992,.267),(24.025,.368),(24.222,.773),(24.24,.764),
                     (24.04,.356),(24.017,.254)],layer="mount")
    p.band("steel",24.182,.723,.025,depth=.069,layer="mount")
    p.band("alloy",23.983,.277,.048,depth=.063,layer="mount")
    for i in range(60 if p.detail else 20):
        a=tau*i/(60 if p.detail else 20)
        p.beam("chalk",polar(a,.355,24.022),polar(a,.753,24.211),.016,.023,layer="mount")
    for i in range(10):
        a=tau*i/10
        for s in (-1,1):
            p.beam("chalk",polar(a,1.88,23.55),polar(a+s*.294,1.85,24.196),
                   .055,.068,layer="mount")
    # Feed risers continue into the shield. The vessel interiors are
    # independent cutaway volumes, with no internal feed simulation.
    for k in (-1,1):
        line(p,"chalk",[(k*.836,.36+k*.11,24.204),(k*.997,.421,24.032),
                         (k*1.288,.384,24.072),(k*1.372,-.109,24.092),
                         (k*1.31,-.635,24.135),(k*1.18,-.719,24.194)],
             .082 if k==1 else .067,"mount")
        p.rod("steel",(k*.828,.358+k*.12,24.114),(k*.828,.358+k*.12,24.233),
              .103,n=16,layer="mount")
        p.rod("alloy",(k*1.19,-.716,24.142),(k*1.19,-.716,24.236),
              .117,n=16,layer="mount")
    if not p.detail:
        return
    for i in range(36):
        a=tau*i/36
        p.rod("alloy",polar(a,1.889,23.513),polar(a,1.889,23.536),
              .012,n=6,layer="mount")
    for i in range(3):
        a=-1.242-.21*i
        p.box("steel",polar(a,1.456,24.19),(.111,.196,.09),a,layer="mount")
        p.box("alloy",polar(a,1.458,24.134),(.081,.134,.052),a,layer="mount")
        p.rod("oxide",polar(a,1.46,24.093),polar(a,1.46,24.117),.019,n=8,layer="mount")
        line(p,"alloy",[polar(a,1.458,24.159),polar(a+.164,1.23,24.132),
                         polar(a+.14,1.087,24.117),polar(a,.84,24.152),
                         polar(a,.627,24.156)],.017,"mount")
    for i in range(4):
        angle=.977+i*.044
        line(p,"steel",[polar(angle,1.71,24.234),polar(angle,1.68,24.14),
                          polar(angle,1.35,24.112),polar(angle-.3,1.25,24.098),
                          polar(angle-.432,.933,24.092),polar(angle-.333,.634,24.176)],
             .013,"mount")


def cryogenic(p):
    nozzle(p)
    bypass(p)
    machinery(p)
    valves(p)
    support(p)
