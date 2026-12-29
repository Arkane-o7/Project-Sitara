"""Rehearsal recovery assets. Metres, X starboard, Y ahead, Z up.

The horizontal boat pivot is the motion origin and Z=0 is the loaded
waterline. The profile and fittings are estimates, not a named RHB.
"""
from pathlib import Path
from math import sin,cos,tau,pi
import json
import sys
import bpy
from mathutils import Vector

sys.path.insert(0,str(Path(__file__).parent))
from assembly import export
from geometry import Part
from marine import shell,ellipse,cable,roundbox
from boat_light import work_lamp
from sea_crew import aboard,rescue_team
from recovery_ship import ship_parts
from transfer_crew import pressure_suits
from fitting import fitting
from shuttle import shuttle
from recovery_platform import landing,receivers


def inflatable(p):
    n=24 if p.detail else 12
    # Tapered cones aft. Constant section over the working length, rising
    # round bow. Station tangent points from starboard stern to port stern.
    side=[(-3.50,.016,.27),(-3.47,.095,.27),(-3.145,.29,.28),
          (-3.057,.315,.284),(-2.57,.315,.293),(-1.86,.315,.302),
          (-.82,.315,.319),(.26,.315,.353),(1.39,.315,.425),(2.22,.315,.532)]
    curve=[(.925,y,z,r,1.,0.) for y,r,z in side]
    k=20 if p.detail else 12
    for i in range(1,k):
        a=pi*i/k
        curve.append((.925*cos(a),2.22+.925*sin(a),.532+.134*sin(a),.315,cos(a),sin(a)))
    curve.extend([(-.925,y,z,r,-1.,0.) for y,r,z in side[::-1]])
    def point(station,t,g=0.):
        x,y,z,r,u,v=station
        return Vector((x+(r+g)*cos(t)*u,y+(r+g)*cos(t)*v,z+(r+g)*sin(t)))
    p.layer="sponson"
    shell(p,"tube",[[point(st,tau*i/n) for i in range(n)] for st in curve])
    for side in (-1,1):
        st=(side*.925,-3.089,.282,.317,side,0.)
        for y in (-3.086,-1.875,-.825,.265,1.39,2.203):
            station=min((row for row in curve if side*row[0]>.90),key=lambda c:abs(c[1]-y))
            a,b=[(st[0],y+dy,station[2],station[3]+.005,*st[4:]) for dy in (-.021,.021)]
            shell(p,"rib" if y<-3 else "nose",[[point(q,tau*i/n) for i in range(n)]
                                                 for q in ([a,b] if side==1 else [b,a])])
        if p.detail:
            for y,z in [(-2.36,.29),(-1.59,.30),(.09,.35),(1.60,.45)]:
                p.rod("strake",(side*1.15,y,z+.15),(side*1.215,y,z+.15),.046,n=12)
                p.rod("tube",(side*1.207,y,z+.15),(side*1.226,y,z+.15),.023,n=10)
    p.layer="rubrail"
    for t,thick in [(0,.036),(.175,.011)]:
        cable(p,"strake",[point(row,t,.004) for row in curve[1:-1]],thick)
    p.layer="ropes"
    for s in (-1,1):
        chain=[]
        for y in [-2.75,-1.88,-1.02,-.155,.69,1.56,2.295]:
            h=.302+.021*(y+2)+max(0.,y-.22)**2*.033
            a=(1.083*s,y,h+.277)
            pad=(1.083*s,y,h+.254)
            ellipse(p,"rib",pad,(.069,.119,.032))
            if chain:
                b=Vector(chain[-1])
                chain+=[b.lerp(Vector(a),u)+Vector((s*.103,0,-.119))*sin(u*pi)
                        for u in (.2,.4,.6,.8)]
            chain.append(a)
        cable(p,"rubber",chain,.018)
    # Bright grab hatches and paired rubbing patches at the bows.
    for s in (-1,1):
        a,b=(.925*s,1.96,.755),(.925*s,2.31,.818)
        cable(p,"seal",[a,(s*.953,2.044,.84),(s*.953,2.25,.863),b],.023)
        if p.detail:
            for y in (-2.70,-1.86,.265,1.39):
                z=.30+.02*(y+2)+max(y,0.)*.042
                roundbox(p,"rib",(.746*s,y,z+.25),(.106,.09,.07),.018)


def craft(detail):
    p=Part("REC.Boat","Response craft",(0,0,0),["G11","G88","G96","G98","G100","G105","G106","G154","G155","G156","G157","G159"],detail)
    p.socket("eye",(0,0,.48))
    p.socket("lookout",(.31,-.26,1.65))
    p.socket("drive",(0,-2.82,-.27))
    p.socket("bow",(0,3.5,.666))
    p.socket("seat",(-.646,-1.135,.823))
    # A shallow deadrise bottom terminating in a finer forefoot. Flats
    # break the spray rail and the floor in the forward sections.
    p.layer="bottom"
    stations=[(-2.58,.951,-.381,.213),(-1.59,1.055,-.464,.213),
              (-.16,1.093,-.493,.213),(1.26,1.026,-.408,.235),
              (2.11,.884,-.25,.326),(2.70,.633,-.013,.447),
              (3.121,.322,.162,.524),(3.31,.058,.359,.565)]
    def section(y,x,z,t):
        a=[(.06,z),(.67,z+(t-z)*.27),(.86,z+(t-z)*.31),(1,t-.055),(.94,t)]
        return [(sign*u*x,y,v) for sign,side in [(1,a),(-1,a[::-1])] for u,v in side]
    shell(p,"rov",[section(*row) for row in stations])
    for s in (-1,1):
        for f in (.38,.65):
            pts=[(s*f*x,y,z+(t-z)*(.27*(f-.06)/.61)) for y,x,z,t in stations[:-1]]
            cable(p,"rib",pts,.023)
    p.layer="floor"
    roundbox(p,"antiskid",(0,-.4,.214),(1.62,4.38,.06),.025)
    for sign in (-1,1):
        p.box("rubber",(sign*.71,-.34,.253),(.035,4.19,.027))
        if p.detail:
            for j in range(7):
                p.box("rib",(sign*.389,-2.232+j*.59,.246),(.611,.016,.009))
    inflatable(p)
    p.layer="bow"
    roundbox(p,"ferry",(0,2.156,.446),(1.264,.704,.283),.095)
    roundbox(p,"rib",(0,2.153,.606),(1.24,.721,.064),.031)
    for s in (-1,1):
        p.box("steel",(.33*s,1.791,.489),(.094,.024,.055))
    # Tow connection is at the centre used by the point-craft force model.
    p.layer="tow"
    p.rod("gunmetal",(0,0,.224),(0,0,.456),.046,n=10)
    p.rod("alloy",(0,0,.451),(0,0,.492),.073,n=12)
    p.rod("steel",(-.086,0,.48),(.086,0,.48),.018,n=10)
    roundbox(p,"gunmetal",(0,0,.252),(.173,.164,.029))
    p.layer="controls"
    roundbox(p,"ferry",(.304,.246,.698),(.602,.422,.926),.061)
    roundbox(p,"shade",(.307,.002,1.094),(.477,.089,.204))
    p.box("visor",(.312,-.046,1.118),(.294,.014,.113))
    for i in range(3):
        p.rod(("beacon","green","lamp")[i],(.227+.08*i,-.047,1.026),(.227+.08*i,-.065,1.026),.011)
    # Hand wheel and guard hoop.
    hoop=[(.31+.154*cos(i*tau/24),.003,1.353+.154*sin(i*tau/24)) for i in range(25)]
    cable(p,"rubber",hoop,.017,7)
    p.rod("gunmetal",(.31,.162,1.127),(.31,0,1.353),.032)
    for pt in hoop[2:23:8]:
        p.rod("steel",(.31,0,1.353),pt,.009,n=6)
    p.layer="fittings"
    for x,y,z in [(.31,-.456,.82),(-.41,1.21,.768),(-.646,-1.135,.709)]:
        p.rod("steel",(x,y,.232),(x,y,z),.077,.059,n=10)
        roundbox(p,"seal",(x,y,z),(.362,.359,.089),.048)
    for s in (-1,1):
        # Stern gantry is a visual interpretation of the raised rail in G11.
        cable(p,"steel",[(s*.66,-2.37,.246),(s*.735,-2.12,1.26),(s*.73,-2.13,1.5),
                         (s*.65,-2.13,1.58),(s*.23,-2.13,1.58)],.029)
        p.rod("steel",(s*.669,-1.68,.302),(s*.724,-2.124,1.31),.019)
        p.rod("alloy",(s*.61,-2.13,1.58),(s*.61,-2.13,1.702),.023,n=8)
        p.rod("green" if s==1 else "guard",(s*.61,-2.13,1.702),(s*.61,-2.13,1.758),.046,n=8)
    p.rod("steel",(-.237,-2.13,1.58),(.237,-2.13,1.58),.029,n=10)
    p.rod("black",(-.381,-2.13,1.58),(-.381,-2.13,2.183),.009,.003,n=6)
    work_lamp(p)
    # Outboard, lower unit and rudder blade. No inferred power rating.
    p.layer="drive"
    roundbox(p,"gunmetal",(0,-2.703,.238),(.376,.422,.721))
    roundbox(p,"seal",(0,-2.887,.602),(.556,.612,.438),.149)
    roundbox(p,"rov",(0,-2.887,.689),(.565,.616,.041),.015)
    roundbox(p,"rov",(0,-2.828,-.134),(.211,.331,.615))
    p.rod("gunmetal",(0,-2.565,-.327),(0,-3.02,-.327),.032,.071,n=10)
    if detail:
        for i in range(5):
            p.box("strake",(0,-3.193,.632-.031*i),(.381,.013,.013))
        cable(p,"seal",[(.128,-2.776,.464),(.334,-2.566,.539),(.401,-2.133,.35)],.031)
        for j in range(3):
            a=tau*j/3
            p.beam("alloy",(0,-3.008,-.327),(.143*cos(a),-3.014,-.327+.143*sin(a)),.033,.082)
    aboard(p)
    return p


def build(out):
    out.mkdir(parents=True,exist_ok=True)
    info=dict(schema=1,unit="m",blender="starboard forward up",tool=bpy.app.version_string,parts=[],files={})
    for detail in (False,True):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.scene.unit_settings.system="METRIC"
        suits=pressure_suits(detail)
        knees={part.id:part for part in suits if part.id.startswith('REC.Knee')}
        parts=[craft(detail),*rescue_team(detail),*ship_parts(detail),*suits,
               landing(detail),*receivers(detail),*fitting(detail,knees),*shuttle(detail)]
        export(out,"recovery.glb" if detail else "recovery-low.glb",parts,info,detail)
    (out/"recovery.json").write_text(json.dumps(info,indent=2)+"\n")


if __name__=="__main__":
    build(Path(sys.argv[sys.argv.index("--")+1]).resolve())
