"""Second Pad service entrance. See G142 front, G143 oblique and G15.
The lower flights and fittings are estimates. Coordinates in the pad frame.
"""
from lightning import BASE


def flight(p,x,y0,z0,y1,z1,n,layer,posts):
    # Half a rise at each landing, for contact with the mean walking grade.
    dz=(z1-z0)/n
    dy=(y1-y0)/n
    edge=1 if dy>0 else -1
    for i in range(n):
        z=z0+dz*(i+.5)
        y=y0+dy*(i+.5)
        p.box("green",(x,y,z-.023),(1.09,abs(dy),.046),layer=layer)
        if p.detail:
            p.box("alloy",(x,y-edge*(abs(dy)/2-.013),z-.003),
                  (1.087,.023,.009),layer="nosing")
    for side in (-1,1):
        xx=x+side*.565
        p.beam("wall",(xx,y0,z0-.081),(xx,y1,z1-.081),.077,.203,layer="stringer")
        # G143 shows the red top and intermediate lengths supported by
        # vertical balusters, with open gaps between individual treads.
        for i in range(posts+1):
            u=i/posts
            y,z=y0+u*(y1-y0),z0+u*(z1-z0)
            p.rod("guard",(xx,y,z-.079),(xx,y,z+1.055),.024,n=6,layer="handrail")
        for h in (.53,1.055):
            p.rod("guard",(xx,y0,z0+h),(xx,y1,z1+h),.025,n=8,layer="handrail")


def service_stair(p,mount,rails):
    def slab(mat,a,b,c,d,top,depth,layer):
        p.box(mat,((a+b)/2,(c+d)/2,top-depth/2),(b-a,d-c,depth),layer=layer)

    # The bright return is solid above a narrow portal (G142). The leaf
    # folds back to the right. The grey flank is unbroken in G15 and G143.
    west,east=-9.525,-6.845
    outer,inner=-8.815,-7.505
    left,right=outer-.54,outer+.54
    front,back=-16.255,-16.108
    slab("chalk",west,left,front,back,-3.036,3.964,"portal")
    slab("chalk",right,east,front,back,-3.036,3.964,"portal")
    slab("chalk",left,right,front,back,BASE+3.964,1.54,"lintel")
    # Use the actual threshold for the floor datum, including the junction
    # with the concrete apron. The transporter travels north of y=-9.89.
    slab("concrete",west,east,-16.26,-9.918,BASE,.09,"threshold")
    slab("wall",west,west+.096,back,-9.918,-3.087,3.913,"stair-wall")
    slab("portal",west-.027,west,-16.24,-9.918,BASE+.19,.19,"flashing")
    slab("frost",right+.018,right+1.09,-16.349,-16.302,BASE+2.377,2.35,"panel")
    for i in range(4):
        z=BASE+.041+.776*i
        p.box("chalk",(right+.554,-16.368,z),(1.073,.045,.048),layer="braces")
        if i<3:
            p.beam("chalk",(right+.034,-16.368,z+.741),(right+1.077,-16.368,z+.031),
                   .046,.044,layer="braces")
            p.box("alloy",(right+.021,-16.29,z+.195),(.044,.108,.138),layer="hinge")
    for x in (left,right):
        p.box("frost",(x,-16.264,BASE+1.22),(.05,.06,2.44),layer="jamb")
    p.box("frost",(outer,-16.264,BASE+2.425),(1.13,.06,.058),layer="jamb")

    flight(p,outer,-15.86,BASE,-11.48,-4.85,12,"lower",4)
    slab("green",west+.072,-6.867,-11.48,-9.918,-4.85,.086,"turn")
    rails(p,(west+.13,-10.01),(-6.954,-10.01),-4.85,2,layer="handrail")
    flight(p,inner,-11.48,-4.85,-13.95,-3.,11,"return",3)

    # G15 and G143. Retain the turning well over the inner flight.
    slab("green",west,east,-16.255,-13.95,-3.,.093,"green")
    slab("green",west,west+.14,-13.95,-9.918,-3.,.093,"verge")
    rails(p,(west+.064,-16.155),(-6.929,-16.155),-3.,3,layer="handrail")
    rails(p,(west+.064,-16.155),(west+.064,-13.95),-3.,2,layer="handrail")
    flight(p,outer,-13.95,-3.,-10.59,0.,17,"exposed",5)
    slab("green",west+.058,-8.17,-10.59,-9.918,0,.083,"head")
    for x in (outer-.565,outer+.565):
        p.box("wall",(x,-10.003,-2.465),(.088,.12,4.91),layer="stanchion")
        rails(p,(x,-10.59),(x,-9.986),0,1,layer="handrail")
        rails(mount,(x,-9.815),(x,-9.49),0,1,layer="handrail")
    slab("deck",west+.058,-8.17,-9.921,-9.905,0,.082,"lip")
    mount.box("deck",(outer,-9.817,-.036),(1.293,.134,.072),layer="stair-sill")

    for y,z in ((-13.74,-.97),(-13.19,-2.32)):
        p.rod("wall",(east,y,z),(east-.069,y,z),.18,n=12,layer="vents")
        p.rod("shade",(east-.069,y,z),(east-.078,y,z),.14,n=12,layer="vents")
    if p.detail:
        for y,z in ((-14.7,-3.146),(-10.25,-.157)):
            p.box("steel",(outer,y,z),(1.02,.164,.116),layer="well-light")
            p.box("lamp",(outer,y,z-.065),(.941,.117,.035),layer="well-light")
