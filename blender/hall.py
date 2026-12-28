"""Training hall based on the four SHAR banks. X right, Y to the wall, Z up."""
from pathlib import Path
import json
from math import atan,sqrt,pi,cos,sin,tau
import sys
import bpy
from mathutils import Matrix,Vector
sys.path.insert(0,str(Path(__file__).parent))
from assembly import export
from geometry import FINISH
from marine import cable,roundbox
from hall_light import Interior,fixtures,HALF_WIDTH,FLARE,SLOPE
from hall_staff import operator,portrait,seat

FINISH.update(dict(
    birch=("bb9e7e",0.,.77), veneer=("c6ab8c",.0,.72),
    oak=("8f6548",.01,.74), fibre=("755037",.01,.84),
    trough=("473426",.01,.82), plinth=("30231e",.02,.76),
    doorwood=("523b33",0.,.68), gridline=("535862",.04,.83),
    tile=("858991",.01,.67), ceiling=("d9d8d5",.02,.76),
    blade=("474343",.05,.59), housing=("a6a4a0",.1,.51),
    worktop=("b6b7ba",.0,.73), enamel=("a6a6a3",.04,.6),
    shadow=("272933",.03,.89), shroud=("665e59",.04,.69),
    darkLCD=("101823",0.,.54), scarlet=("782324",.0,.90),
    cherry=("7c4732",0.,.58), keypad=("343840",.02,.69),
    page=("dedad2",0.,.9), electric=("4d818d",.11,.47),
))
SOURCE="G49, F28-30. Four rows and monitor diagonal documented. Training dimensions estimated."
# The G49 drawing scale assumes a 4:3 rear projection picture, 150 inches.
DIAGONAL=150*.0254
SCREEN_W,SCREEN_H=DIAGONAL*.8,DIAGONAL*.6
SPAN=1.970
AISLE=.98
PITCH=3.207
FRONT=6.04
LEVEL=1.284
SIDE=HALF_WIDTH
FAN=FLARE
ROOF=SLOPE
CHAIR_Y=-1.388


def stations():
    for r in range(4):
        count=2 if not r else 3
        for i in range(-count-2,count+2):
            x=(i+.5)*SPAN+(-AISLE if i<-2 else AISLE if i>1 else 0.)
            yield (x,-FRONT-r*PITCH,0.)


def architecture(p):
    p.layer="floor"
    # Grey raised floor panels. No seam around a step between the banks.
    p.sheet("parquet","tile",(-19,-20.6,0),(38,0,0),(0,20.8,0),106,56)
    for i in range(-30,31):
        p.box("gridline",(.60*i,-10.2,-.004),(.009,20.6,.010))
    for j in range(1,35):
        p.box("gridline",(0,-j*.60,-.004),(37.,.009,.010))
    p.layer="wall"
    p.box("fibre",(0,.066,3.15),(2*SIDE+.3,.16,6.45))
    for i in range(16):
        x=(i-7.5)*SIDE/8
        for j,(z,h) in enumerate(((1.14,2.28),(4.245,3.88))):
            w=SIDE/8-.026
            p.sheet("acoustic","birch" if (i+j)%4 else "veneer",
                    (x-w*.5,-.0555,z-h*.5),(w,0,0),(0,0,h),4,10)
    p.box("trough",(0,-.068,2.29),(2*SIDE,.038,.036))
    p.box("plinth",(0,-.071,.085),(2*SIDE,.025,.17))
    for d in (-1,1):
        angle=atan(d*FAN)
        m=sqrt(1+FAN*FAN)
        def block(mat,y,z,w,depth,h,inset=0):
            x=d*(SIDE+FAN*y-inset)
            p.box(mat,(x,-y,z),(depth,w*m,h),angle)
        for k in range(15):
            i=(k+.5)*1.32
            block("plinth",i,6,1.33,.16,12,-.11)
            h=6.52+ROOF*(i+.65)
            for z,t in [(1.14,2.28),(3.24,1.84),((h+4.19)/2,h-4.19)]:
                u=i-.649*d
                p.sheet("acoustic","veneer" if k%4 else "birch",
                        (d*(SIDE+FAN*u-.0497),-u,z-t*.5),(FAN*1.298,-1.298*d,0),(0,0,t),4,10)
            block("trough",i+.647,5.14,.018,.077,10.3,.021)
            block("plinth",i,.083,1.32,.13,.166)
            if k%3==1:
                block("oak",i+.47,5.1,.052,.106,4.86)
            if k in (3,9,13):
                # Camera yokes and return air grilles.
                block("enamel",i,3.71,.81,.38,.26,.14)
                block("shadow",i,3.58,.37,.24,.20,.37)
                block("trough",i,1.69,.46,.08,.62,.07)
                for j in range(7 if p.detail else 3):
                    block("fibre",i,1.43+j*(.08 if p.detail else .18),.46,.07,.028,.13)
        for y in (7.80,16.65):
            block("fibre",y,1.16,1.77,.12,2.32,.088)
            for j in (-1,1):
                block("doorwood",y+j*.406,1.11,.8,.10,2.22,.126)
                block("alloy",y+j*.077,1.02,.034,.053,.33,.217)
            block("housing",y,2.42,.36,.145,.14,.097)
        block("trough",9.6,2.3,19.2,.07,.047,.06)
        block("trough",9.6,4.185,19.2,.067,.046,.06)
        # Red steps either side of the recessed observation bay.
        for i in range(10):
            p.box("scarlet",(d*12.4,-15.1-.32*i,.084*(i+1)),(1.94,.32,.168*(i+1)))
        for x in (11.4,13.4):
            for i in (0,3,6,9):
                p.rod("steel",(d*x,-15.1-.32*i,.166*(i+1)),(d*x,-15.1-.32*i,1+.168*(i+1)),.032,n=7)
            p.rod("alloy",(d*x,-15.,1.12),(d*x,-18.1,2.74),.043,n=10)
    p.box("oak",(0,-18.72,.84),(36.,1.65,1.68))
    p.box("scarlet",(0,-18.72,1.68),(36.,1.65,.038))
    p.layer="gallery"
    p.box("trough",(0,-19.52,5.6),(38.,.085,11.8))
    for i in range(-8,9):
        p.box("glass",(1.92*i,-19.446,3.5),(1.867,.065,2.87))
    p.layer="lights"
    rotation=Matrix.Rotation(-atan(ROOF),3,"X")
    length=sqrt(1+ROOF**2)
    p.sheet("ceiling","ceiling",(-19,0,6.22),(38.,0,0),(0,-20,20*ROOF),112,60)
    for r in range(1,20):
        y=1.005*r
        h=6.22+ROOF*y
        p.box("housing",(0,-y,h-.004),(18.+2*FAN*y,.013,.015),rotation=rotation)
    for i in range(-10,11):
        p.box("housing",(1.33*i,-10,6.212+10*ROOF),(.012,20*length,.013),rotation=rotation)
    for x,ny,h in fixtures():
        p.box("housing",(x,ny,h+.028),(.669,.669,.066),rotation=rotation)
        p.box("flood",(x,ny,h-.004),(.617,.62,.026),rotation=rotation)
        if p.detail:
            for dx in (-.148,.148):p.box("housing",(x+dx,ny,h-.017),(.006,.625,.011),rotation=rotation)
        p.box("blade",(x+1.10,ny+.13,h+.009),(.31,.285,.026),rotation=rotation)
        p.box("housing",(x+1.10,ny+.13,h-.015),(.25,.22,.026),rotation=rotation)


def room(detail):
    p=Interior("MCC.Hall","Mission control hall",(0,0,0),SOURCE,detail)
    architecture(p)
    for i in range(5):
        x=(i-2)*3.26
        z=2.862+SCREEN_H/2
        p.layer="frame"
        p.box("carbon",(x,-.082,z),(SCREEN_W+.102,.084,SCREEN_H+.105))
        p.layer="panel"+str(i)
        p.box("darkLCD",(x,-.129,z),(SCREEN_W,.018,SCREEN_H))
        p.socket("Wall"+str(i),(x,-.145,z))
    p.layer="clocks"
    for i,x in enumerate((-7.46,-5.60,-4.24,-2.30,2.30,4.24,5.60,7.46)):
        p.box("plinth",(x,-.095,5.4),(1.32,.17,.357))
        p.box("blade",(x,-.098,5.69),(.73,.116,.125))
        p.socket("Clock"+str(i),(x,-.193,5.4))
    for i,pos in enumerate(stations(),1):p.socket("Station%02d"%i,pos)
    return p

def console(detail):
    p=Interior("MCC.Console","Three-bay console",(0,0,0),SOURCE,detail)
    p.layer="deck"
    p.box("worktop",(0,-.443,.716),(SPAN,1.014,.048))
    # Replace the top quad by a regular grid so nearby objects cast
    # short-range occlusion, including the phone, terminal and shelf.
    _,faces,finishes=p.data["deck"]
    assert faces[1]==(4,5,6,7)
    del faces[1],finishes[1]
    p.sheet("deskTop","worktop",(-SPAN/2,-.95,.74),(SPAN,0,0),(0,1.014,0),30,16)
    p.layer="frame"
    p.box("enamel",(0,-.18,.31),(SPAN-.04,.34,.62))
    p.box("shadow",(0,-.376,.302),(SPAN-.18,.048,.37))
    p.box("shroud",(0,-.09,1.008),(SPAN-.024,.10,.532))
    p.box("shroud",(0,-.188,LEVEL-.017),(SPAN,.489,.034))
    p.box("enamel",(0,-.939,.685),(SPAN-.014,.026,.078))
    for d in (-1,1):
        p.box("enamel",(d*.956,-.463,.338),(.038,.936,.676))
        p.box("enamel",(d*.961,-.19,1.002),(.033,.463,.533))
        p.box("blade",(d*.955,-.49,.033),(.049,.86,.066))
        p.box("alloy",(d*.93,-.542,.681),(.026,.75,.036))
        p.socket("Chair"+("L" if d<0 else "R"),(d*.478,CHAIR_Y,0.))
    p.layer="screens"
    for i,x in enumerate((-.627,0,.627)):
        p.box("keypad",(x,-.214,.761),(.288,.168,.04))
        p.box("blade",(x,-.17,.906),(.071,.085,.291))
        p.box("carbon",(x,-.256,1.02),(.571,.103,.401))
        p.box("darkLCD",(x,-.31,1.025),(.526,.01,.345))
        p.socket(("Left","TV","Right")[i],(x,-.319,1.025))
        if detail:
            p.box("keypad",(x,-.309,.839),(.162,.012,.012))
            p.box("aluminiumStatus",(x+.214,-.313,.839),(.022,.014,.005))
    p.layer="input"
    for d in (-1,1):
        x=d*.482
        p.box("carbon",(x,-.798,.755),(.391,.145,.026))
        for j in range(5):
            if detail:
                for i in range(13):
                    if j==0 and i in range(3,9):continue
                    p.box("keypad" if j else "blade",(x+(i-6)*.028,-.848+j*.025,.77),(.025,.022,.012))
                if not j:p.box("blade",(x-.013,-.848,.77),(.16,.022,.012))
            else:p.box("keypad",(x,-.848+j*.025,.77),(.367,.022,.011))
        p.box("shade",(x+.259,-.79,.744),(.096,.134,.008))
        roundbox(p,"shadow",(x+.263,-.802,.773),(.056,.088,.051),.018)
        # Rear edge field terminals angled toward the operator.
        q=Matrix.Rotation(-.84,3,"X")
        p.box("keypad",(x,-.498,.819),(.29,.026,.19),rotation=q)
        p.box("darkLCD",(x,-.510,.834),(.255,.013,.143),rotation=q)
        p.box("keypad",(x,-.436,.762),(.188,.128,.042))
        p.socket("Tablet"+("L" if d<0 else "R"),(x,-.517,.841))
    # Telephone, intercom and the selector. Only live devices receive pixels.
    p.layer="comms"
    p.box("alloy",(.106,-.486,.766),(.297,.207,.048))
    p.box("shadow",(.105,-.484,.794),(.244,.168,.019))
    for i in range(8):
        for j in range(2):
            p.box("blade" if j else "fibre",(.014+i*.026,-.525+j*.053,.808),(.023,.044,.012))
    p.box("blade",(-.174,-.499,.795),(.115,.258,.082),angle=.12)
    p.box("alloy",(-.174,-.51,.833),(.086,.225,.012),angle=.12)
    cable(p,"keypad",[(-.195,-.615,.847),(-.198,-.587,.88),(-.155,-.419,.88),(-.15,-.395,.846)],.026)
    if detail:
        for x,y in [(-.198,-.585),(-.15,-.417)]:
            roundbox(p,"carbon",(x,y,.85),(.083,.072,.038),.012)
        cable(p,"black",[(-.195,-.626,.842),(-.145,-.662,.755),(-.095,-.662,.751),
                         (-.086,-.617,.751),(-.094,-.544,.751),(-.131,-.52,.762)],.007,n=5)
        p.box("page",(-.771,-.576,.743),(.194,.297,.005),angle=-.074)
        for i in range(10):
            p.box("enamel",(-.771,-.471-i*.017,.746),(.152,.002,.001),angle=-.074)
    return p


def build(out):
    out.mkdir(exist_ok=True,parents=True)
    info=dict(schema=1,unit="m",axis="right forward up",tool=bpy.app.version_string,
              revision=1,files={},parts=[])
    FINISH["aluminiumStatus"]=("989897",.68,.36)
    for detail in (False,True):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.scene.unit_settings.system="METRIC"
        parts=[room(detail),console(detail),seat(detail)]
        for i in range(3):parts.extend((operator(detail,i),portrait(detail,i)))
        export(out,"hall.glb" if detail else "hall-low.glb",parts,info,detail)
    (out/"hall.json").write_text(json.dumps(info,indent=2)+"\n")


if __name__=="__main__":
    build(Path(sys.argv[sys.argv.index("--")+1]).resolve())
