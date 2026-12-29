"""Original, gimballed work lamp for the fictional night rehearsal.

The casing and bracket envelope follow G154. Head internals, the pan
drive, two rows of optics and the boat attachment are interpretations.
"""
from math import cos, pi, sin
from marine import shell, cable


def work_lamp(p):
    x,y,z=.32,-2.13,1.885
    p.socket("lampPivot",(x,y,z))
    p.socket("beamOrigin",(x,y+.033,z))
    n=16 if p.detail else 8
    p.layer="fittings"
    # Fixed clamp on the stern beam. Cable enters through the pan axis.
    p.rod("gunmetal",(x-.061,y,1.58),(x+.061,y,1.58),.036,n=n)
    for side in (-1,1):
        a=x+side*.048
        p.rod("alloy",(a-.005,y,1.58),(a+.005,y,1.58),.039,n=n)
    p.rod("steel",(x,y,1.602),(x,y,z-.077),.022,.018,n)
    p.rod("seal",(x,y,z-.09),(x,y,z-.053),.027,.032,n)
    p.rod("alloy",(x,y,z-.053),(x,y,z-.044),.032,n=n)
    p.rod("gunmetal",(x,y,z-.044),(x,y,z-.0405),.023,n=n)
    if p.detail:
        cable(p,"seal",[(x-.013,y,1.626),(x-.068,y,1.652),
              (x-.076,y,1.781),(x-.052,y,1.812),(x,y,1.818)],.004,6)
    # Bracket with two bolt centres 120 mm apart. Rotate in azimuth.
    p.layer="floodBracket"
    p.box("steel",(x,y-.012,z-.039),(.154,.030,.003))
    for side in (-1,1):
        a=x+side*.07575
        p.box("steel",(a,y-.0105,z-.01875),(.0025,.025,.0375))
        p.rod("gunmetal",(x+side*.071,y,z),(x+side*.077,y,z),.007,n=n)
        a=x+side*.060
        p.rod("alloy",(a,y-.012,z-.0376),(a,y-.012,z-.0345),.0038,n=6)
    # The rotating head is lofted along local +Y. A narrow aft housing
    # clears the bent tabs as the wider front rim tilts downward.
    p.layer="floodHead"
    def section(at,w,h,r):
        ring=[]
        q=5 if p.detail else 2
        for j,(u,v) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
            for k in range(q+1):
                t=(j+k/q)*pi/2
                ring.append((x+u*(w*.5-r)+r*cos(t),y+at,z+v*(h*.5-r)+r*sin(t)))
        return ring
    def casing(mat,*sections):
        shell(p,mat,[section(*s) for s in sections])
    casing("gunmetal",(-.025,.132,.035,.009),(-.018,.144,.044,.012),
           (.011,.146,.047,.013),(.020,.147,.050,.012))
    casing("black",(.0198,.161,.052,.013),(.023,.170,.055,.014),
           (.029,.170,.055,.014),(.032,.167,.053,.012))
    casing("alloy",(.032,.163,.050,.011),(.03224,.161,.048,.009))
    casing("glass",(.03224,.159,.046,.009),(.03245,.157,.045,.008))
    if p.detail:
        for i in range(-6,7):
            a=x+.009*i
            p.box("steel",(a,y-.022,z),(.0024,.006,.038))
        for side in (-1,1):
            for top in (-1,1):
                a=x+side*.078
                b=z+top*.019
                p.rod("steel",(a,y+.031,b),(a,y+.0327,b),.0015,n=6)
    # G159 shows a broad diffuser with vertical flutes. Keep a continuous
    # lit area at both distances. The number of optical cells is estimated.
    p.layer="floodOptics"
    for row in (-1,1):
        for i in range(8):
            a=x+(i-3.5)*.0192
            rings=[]
            for at,w,h in ((.03236,.019,.0207),(.03267,.0187,.0204),(.033,.0178,.0195)):
                rim=section(at,w,h,.003 if i in (0,7) else .0015)
                rings.append([(px+a-x,py,pz+row*.01055) for px,py,pz in rim])
            shell(p,"flash",rings)
            if p.detail:
                for slot in (-1,0,1):
                    centre=(a+slot*.0054,y+.032985,z+row*.01055)
                    p.box("alloy",centre,(.00026,.00008,.019),layer="floodHead")
    p.layer="fittings"
