"""Independent rehearsal capsule. G29–31 inform the shape, not the moving mechanism."""
from math import atan2,asin,cos,pi,sin,sqrt,tau
from mathutils import Matrix,Vector
from geometry import Part, polar
from escape import SHOULDER

BASE=36.70
PORT=38.095
WINDOW=38.33
RACK=Matrix.Rotation(.775,3,"X")


def radius(z):
    return 1.742-.278*(z-37.075)


def pierced(p,layer,mat,start,end,radii,ports):
    """Closed, double-surface frustum with exact through-openings.

    Keep the outside curved even directly above and below an opening.
    Each row has the same number of segments. Stitch the boundary edges once
    through the material thickness, also around the lip of each cutout.
    """
    extra=[(z,z2) for _,z,z2,_,_ in ports]
    zs=sorted({start,end,*[z for span in extra for z in span]})
    rings=[]
    span=8 if p.detail else 4
    counts=[]
    for inner in (0,1):
        rows=[]
        for z in zs:
            r=radii(z)[inner]
            points=[]
            for az,a,b,lower,upper in ports:
                t=min(1,max(0,(z-a)/(b-a)))
                half=(lower*(1-t)+upper*t)*.5
                points.append((az-asin(half/r),az+asin(half/r)))
            row=[]
            for i,(lo,hi) in enumerate(points):
                nxt=points[i+1][0] if i+1<len(points) else points[0][0]+tau
                if not rows and not inner:
                    counts.append(max(5,round((nxt-hi)*p.n/tau)))
                row.extend(polar(lo+(hi-lo)*k/span,r,z) for k in range(span))
                row.extend(polar(hi+(nxt-hi)*k/counts[i],r,z) for k in range(counts[i]))
            rows.append(row)
        rings.extend(rows)
    n=len(rings[0])
    shift=n*len(zs)
    edges={}
    faces=[]
    for j,z in enumerate(zs[:-1]):
        first=0
        for i,(_,a,b,_,_) in enumerate(ports):
            for k in range(first,first+counts[i]+span):
                if k<first+span and a<=z<b:
                    continue
                base=j*n
                x,y=base+k,base+(k+1)%n
                face=(x,y,y+n,x+n)
                faces.extend((face,tuple(t+shift for t in reversed(face))))
                for u,v in zip(face,face[1:]+face[:1]):
                    if (v,u) in edges:
                        del edges[v,u]
                    else:
                        edges[u,v]=True
            first+=counts[i]+span
    for u,v in edges:
        faces.append((v,u,u+shift,v+shift))
    p.geo(mat,[pos for ring in rings for pos in ring],faces,layer)


def outline(z,width,top,height,rounding,n=5):
    # A rounded trapezoid in the transverse/elevation plane.
    points=[]
    for i,(sx,sz) in enumerate(((1,-1),(1,1),(-1,1),(-1,-1))):
        x=sx*((top if sz==1 else width)/2-rounding)
        v=sz*(height*.5-rounding)
        for j in range(n+1):
            a=(i-1+j/n)*pi*.5
            points.append((x+rounding*cos(a),z+v+rounding*sin(a)))
    arc=[]
    for a,b in zip(points,points[1:]+points[:1]):
        count=1+int(max(abs(a[0]-b[0]),abs(a[1]-b[1]))/.09)
        arc.extend(tuple(u+(v-u)*k/count for u,v in zip(a,b)) for k in range(count))
    return arc


def panel(p,mat,path,point,depth,layer):
    # Subdivide both faces before bending. A chord across the full
    # width could leave the middle of the plate buried in the shell.
    n=len(path)
    count=5 if p.detail else 3
    centre=sum(z for _,z in path)/n
    verts=[]
    faces=[]
    for side in (0,1):
        offset=len(verts)
        verts.append(point(0,centre,side*depth))
        for j in range(1,count+1):
            r=j/count
            start=len(verts)
            verts.extend(point(x*r,centre*(1-r)+z*r,side*depth) for x,z in path)
            for i in range(n):
                a,b=start+i,start+(i+1)%n
                face=(offset,a,b) if j==1 else (a-n,a,b,b-n)
                faces.append(tuple(reversed(face)) if side else face)
    low=1+n*(count-1)
    high=len(verts)-n
    for i in range(n):
        j=(i+1)%n
        faces.append((low+i,high+i,high+j,low+j))
    p.geo(mat,verts,faces,layer)


def hatch(p,shroud):
    mat="ceramic" if shroud else "chalk"
    size=1. if not shroud else 1.31
    w,t,h=.82*size,.744*size,.604*size
    layer="hatch"
    def point(x,z,d=0):
        r=2.22 if shroud else radius(z)
        return Vector((x,sqrt(r*r-x*x)+d,z))
    # Removable panel and compression seal. The pressure liner defines
    # the clear bore, the outside panel laps over a larger cut.
    for surface,delta,raise_by,depth,thick in [
            ("carbon",.114,.09,.004,.009),("seam",.108,.086,.013,.009),(mat,.074,.006,.022,.008)]:
        path=outline(PORT,w+delta,t+delta,h+raise_by,.113*size)
        panel(p,surface,path,lambda x,z,d:point(x,z,d+depth),thick,layer)
    for pad,metal,rad in [(.172,"seam",.016),(.216,"seam",.016)]:
        path=outline(PORT,w+pad,t+pad,h+pad-.024,.129*size)
        for a,b in zip(path,path[1:]+path[:1]):
            p.rod(metal,point(*a,.013),point(*b,.013),rad,n=8,layer="rim")
    for side in (-1,1):
        for dy in (-.153,.153):
            x,z=.346*size*side,PORT+(dy-.014)*.70*size
            p.rod("shade",point(x,z,.029),point(x,z,.036),.031,n=14,layer=layer)
            p.rod("alloy",point(x,z,.036),point(x,z,.038),.015,n=6,layer=layer)
        if p.detail:
            for i in range(9):
                z=PORT+(.05*i-.2)*size
                x=side*(.393*size+.09-(z-PORT)*.063)
                p.rod("steel",point(x,z,.027),point(x,z,.031),.009,n=8,layer="rim")
    if not shroud:
        p.box("navy",point(0,PORT-.139,.032),(.073,.006,.019),layer=layer)
        return
    # Illustrative lift bar on the outer cover.
    for side in (-1,1):
        x=side*.115
        p.rod("alloy",point(x,PORT,.013),point(x,PORT,.074),.024,n=10,layer=layer)
    p.rod("rail",point(-.12,PORT,.074),point(.12,PORT,.074),.017,n=12,layer=layer)
    for i in range(3):
        p.box("navy",point(0,PORT+.12+i*.023,.028),(.16-i*.018,.008,.013),layer=layer)


def viewport(p):
    for sign in (-1,1):
        # Opposed lateral viewports are illustrative. Leave the glazing
        # optically clear. Do not put a blind blue cap across the aperture.
        def point(y,z,extra=0.):
            return Vector((sign*(sqrt(radius(z)**2-y*y)+extra),y,z))
        for d,mat,scale in ((.01,"carbon",.432),(-.151,"seal",.445)):
            path=outline(WINDOW,scale,scale,scale,.092,6)
            for a,b in zip(path,path[1:]+path[:1]):
                p.rod(mat,point(*a,d),point(*b,d),.036,n=10,layer="viewport")
            if p.detail:
                for i in range(12):
                    a=tau*i/12
                    k=.22/max(abs(cos(a)),abs(sin(a)))
                    p.rod("alloy",point(k*cos(a),WINDOW+k*sin(a),d),
                          point(k*cos(a),WINDOW+k*sin(a),d+(.042 if d>0 else -.042)),.011,n=6,layer="viewport")
        p.socket("portR" if sign>0 else "portL",point(0,WINDOW,-.35))


def cabin_stowage(p):
    # Paired sectors clear the ingress prism, display racks and viewport
    # tunnels. Soft cargo, bound seams and straps are a reconstruction
    # informed by G149–150. No inferred contents or operational markings.
    for s in (-1,1):
        for column in (0,1):
            # Both outboard bags clear the window sightline from the
            # rail. Keep the neighbouring sector at its original rib.
            angle=(40 if column else 22.6)*pi/180
            centre=angle if s>0 else pi-angle
            span=.121
            for row,z in enumerate((38.095,38.535)):
                h=.201 if row==0 else .219
                if column==1 and row==0:
                    # Keep space behind the side headrests.
                    continue
                thick=.239+.018*column+.011*row
                sections=9 if p.detail else 5
                surface="stowage"
                def wrap(mat,a,b,profile):
                    p.lathe(mat,[(z+dz,radius(z+dz)-inset) for dz,inset in profile],
                            arc=(centre+a,centre+b),n=sections,layer=surface)
                # The centre of each pocket bows between its restraint tapes.
                cross=[(-h,.163),(h,.163),(h,thick-.05),(h-.013,thick-.025),
                       (h-.036,thick-.009),(h*.62,thick)]
                if p.detail:
                    cross.extend([(h*.37,thick+.008),(h*.19,thick+.003),(.004,thick+.011),
                                  (-h*.32,thick+.008)])
                cross.extend([(-h*.62,thick),(-h+.036,thick-.009),
                              (-h+.013,thick-.025),(-h,thick-.05)])
                wrap("liner" if row else "piping",-span,span,cross)
                for sign in (-1,1):
                    zt=sign*h*.61
                    strip=[(zt-.018,thick-.006),(zt+.018,thick-.006),
                           (zt+.018,thick+.008),(zt-.018,thick+.008)]
                    wrap("webbing",-span-.012,span+.012,strip)
                    # Compression tab and keeper sit on the outside of the tape.
                    a=centre-s*.052
                    def trim(mat,r,u,w,hh):
                        p.box(mat,polar(a,radius(z+zt)-r,z+zt), (u,w,hh),a,layer=surface)
                    trim("alloy",thick+.011,.009,.058,.043)
                    trim("seal",thick+.016,.007,.038,.028)
                    if p.detail:
                        trim("webbing",thick+.019,.006,.026,.026)
                        edge=sign*(h-.025)
                        wrap("seal",-span,span,[(edge-.004,thick-.024),(edge+.004,thick-.024),
                                             (edge+.004,thick-.011),(edge-.004,thick-.011)])
                        for a in (centre-span+.004,centre+span-.004):
                            p.rod("piping",polar(a,radius(z+zt)-thick-.004,z+zt),
                                  polar(a,radius(z)-thick-.008,z),.006,n=6,layer=surface)
                if p.detail:
                    wrap("fabric",-.044,.044,[(-.033,thick+.003),(.033,thick+.003),
                                               (.033,thick+.013),(-.033,thick+.013)])
                    wrap("piping",-.036,.036,[(-.025,thick+.012),(.025,thick+.012),
                                               (.025,thick+.014),(-.025,thick+.014)])


def cabin(p):
    # Heads toward local north (+yaw), feet south, semi-supine per G29.
    # Skin depth, hinges, consoles, colour, footrests and eye are estimates.
    p.rod("deck",(0,0,37.08),(0,0,37.16),1.545,n=p.n,layer="deck")
    for y in (-.512,.53):
        p.box("alloy",(0,y,37.198),(2.26,.06,.076),layer="deck")
    for index in range(3):
        x=(index-1)*.68
        name="seat"+str(index+1)
        p.socket(name,(x,.19,37.553))
        p.socket("eye"+str(index+1),(x,.578,38.022))
        # Relief of the occupied cushions from both exported pressure
        # suits. See tests/mobility_fit.py. G29 constrains orientation
        # and the shell envelope, not these reconstructed contact points.
        profile=[(-.876,37.515),(-.66,37.504),(-.414,37.644),
                 (-.014,37.402),(.36,37.518),(.65,37.738),(.804,37.824)]
        for side in (-1,1):
            a=x+side*.238
            for y in (-.512,.53):
                p.rod("gunmetal",(a,y,37.168),(a,y,37.519),.039,n=10,layer=name)
                p.rod("alloy",(a,y,37.324),(a,y,37.595),.027,n=10,layer=name)
            for pip,qip in zip(profile,profile[1:]):
                p.rod("alloy",(a,*pip),(a,*qip),.026,n=8,layer=name)
            # Offset the grips to clear the inside thigh on either
            # outer station. A short angled shank joins the armrest.
            grip=x+side*.27
            p.beam("seal",(a,-.084,37.615),(a,.414,37.727),.094,.11,layer=name)
            p.rod("alloy",(a,-.085,37.616),(grip,-.061,37.805),.029,n=10,layer=name)
            p.rod("rubber",(grip,-.062,37.779),(grip,-.044,37.898),.043,n=10,layer=name)
            p.rod("orange",(grip,-.046,37.895),(grip,-.041,37.907),.026,n=10,layer=name)
        for i,(a,b) in enumerate(zip(profile,profile[1:])):
            dy,dz=b[0]-a[0],b[1]-a[1]
            length=sqrt(dy*dy+dz*dz)
            rot=Matrix.Rotation(atan2(dz,dy),3,"X")
            centre=Vector((x,(a[0]+b[0])/2,(a[1]+b[1])/2))
            p.box("gunmetal",centre,(.494,length+.002,.048),rotation=rot,layer=name)
            p.box("fabric",centre+rot@Vector((0,0,.061)),(.426,length-.009,.082),rotation=rot,layer=name)
            if p.detail:
                for side in (-1,1):
                    p.box("piping",centre+rot@Vector((.18*side,0,.102)),
                          (.003,length-.019,.003),rotation=rot,layer=name)
        p.box("seal",(x,.746,37.88),(.343,.156,.156),rotation=Matrix.Rotation(.68,3,'X'),layer=name)
        for side in (-1,1):
            anchor=(x+side*.166,.492,37.754)
            clasp=(x+side*.024,.043,37.549)
            p.beam("webbing",anchor,clasp,.049,.017,layer="harness")
            p.beam("webbing",(x+side*.236,-.054,37.582),clasp,.054,.016,layer="harness")
            p.rod("chrome",(x+side*.184,.461,37.712),(x+side*.184,.526,37.802),.033,n=8,layer="harness")
        p.rod("alloy",(x,.045,37.512),(x,.045,37.544),.056,n=16,layer="harness")
        p.rod("guard",(x,.045,37.546),(x,.045,37.562),.039,n=16,layer="harness")
        panel=Vector((x,.072,38.536))
        p.socket("panel"+str(index+1),panel)
        # A contrasting captive grip above each fascia, reachable from
        # the overhead passage. G200 informs function only. Its position,
        # size and finishes are estimates specific to this cabin.
        def bar(mat,start,end,r,n=14):
            p.rod(mat,(x+start,.301,38.687),(x+end,.301,38.687),r,n=n,layer="controls")
        bar("alloy",-.304,.304,.014)
        bar("orange",-.264,.264,.016,20)
        for side in (-1,1):
            px=x+side*.292
            p.rod("gunmetal",(px,.207,38.704),(px,.301,38.687),.017,n=12,layer="controls")
            p.rod("steel",(px,.205,38.705),(px,.226,38.701),.026,n=12,layer="controls")
            bar("rubber",side*.246,side*.275,.018)
            bar("steel",side*.231,side*.246,.0165)
            if p.detail:
                for j in range(4):
                    u=.207-j*.008
                    bar("seal",side*u,side*(u+.003),.0165,16)
        def box(mat,where,size):
            p.box(mat,panel+RACK@Vector(where),size,rotation=RACK,layer="controls")
        box("gunmetal",(0,0,.042),(.644,.458,.084))
        box("deck",(0,0,.001),(.637,.448,.012))
        box("seal",(0,.014,-.008),(.426,.271,.026))
        box("black",(0,.014,-.022),(.395,.234,.004))
        for side in (-1,1):
            for k in range(5):
                xk,yk=side*.235,.136-.061*k
                box("piping" if k!=2 else "rail",(xk,yk,-.014),(.029,.034,.026))
            for k in range(4):
                xk,yk=side*.281,.137-.078*k
                a,b=(panel+RACK@Vector((xk,yk,t)) for t in (-.008,-.039))
                p.rod("alloy",a,b,.019,n=12,layer="controls")
                box("black",(xk,yk,-.04),(.003,.026,.004))
        for j in range(7):
            box("black",((j-3)*.056,-.167,-.012),(.047,.046,.019))
            box(("guard" if j==0 else "rail" if j==6 else "piping"),
                ((j-3)*.056,-.164,-.029),(.035,.022,.019))
        for j in range(11):
            box("steel",((j-5)*.034,.183,-.009),(.027,.011,.012))
    for s in (-1,1):
        p.rod("alloy",(s*.862,-.032,38.68),(s*.748,.062,39.36),.035,n=10,layer="deck")
        for k in range(7):
            a=-pi/2+s*(.095+.158*k)
            b=a+s*.097
            p.band("liner" if k%2 else "piping",38.60,1.126,.37,depth=.054,
                   arc=(min(a,b),max(a,b)),n=5,layer="stores")
    cabin_stowage(p)
    for level in (37.42,38.76):
        p.band("seal",level,radius(level)-.15,.042,depth=.048,layer="deck")
    for j in range(-2,3):
        p.box("liner",(j*.316,0,39.265),(.308,1.064,.081),layer="headlining")
        if abs(j)==1:
            p.box("flood",(j*.316,0,39.217),(.067,.691,.023),layer="headlining")
    for i in range(18):
        a=tau*i/18
        if abs(cos(a))<.44 or abs(sin(a))<.26: continue
        # Parallel to the conical liner. Keep the full section inboard of
        # its faceted inner surface, including the cable ends at the crown.
        def rail(z,offset=0):
            return polar(a+offset,radius(z)-.182,z)
        p.beam("steel",rail(37.316),rail(39.248),.042,layer="deck")
        if p.detail:
            for offset in (-.038,.038):
                p.rod("seal",rail(37.316,offset),rail(39.248,offset),.012,n=8,layer="deck")
            for height in (37.514,37.924,38.272,38.686,39.078):
                p.box("alloy",rail(height),(.049,.148,.026),a,layer="clips")
                p.rod("gunmetal",rail(height),polar(a,radius(height)-.211,height),.009,n=6,layer="clips")


# G68 clean-room and G214 shaker views. The retained lower silver band
# stops below the removable skirt built by simulation/src/fabric.cpp.
# The sealed pressure and immersion profile are independent of this skin.
SHOULDER_SKIN=((38.658,1.314),(38.882,1.276),(39.008,1.249))


def skin_radius(z):
    for (a,r),(b,s) in zip(SHOULDER_SKIN,SHOULDER_SKIN[1:]):
        if a<=z<=b:return r+(s-r)*(z-a)/(b-a)
    raise ValueError(z)


def shoulder(p):
    p.lathe("satin",list(SHOULDER_SKIN)+[(39.008,1.198),(38.658,1.294)],layer="crown")
    # Six stations inferred by cross-projecting the two visible pairs.
    # Lengths, inaccessible side and the function of the fittings are open.
    for k in range(6):
        a=(k+.5)*tau/6
        def strip(mat,profile,half):
            p.lathe(mat,[(z,skin_radius(z)+d) for z,d in profile],
                    n=3,arc=(a-half,a+half),layer="anchors")
        strip("steel",[(38.849,.019),(38.868,.027),(39.004,.027),
                       (39.004,-.009),(38.849,-.009)],.058)
        strip("alloy",[(38.88,.031),(38.93,.044),(39.004,.038),
                       (39.004,.009),(38.88,.012)],.041)
        for sign in (-1,1):
            theta=a+sign*.134
            z=38.874
            r=skin_radius(z)
            p.rod("shade",polar(theta,r-.009,z),polar(theta,r+.006,z),
                  .016,n=8,layer="anchors")
            if p.detail:
                theta=a+sign*.088
                for j in range(8):
                    z=38.689+j*.043
                    r=skin_radius(z)
                    p.rod("steel",polar(theta,r-.006,z),polar(theta,r+.005,z),
                          .008,n=6,layer="anchors")
        if p.detail:
            angle=k*tau/6
            outer=[(z,r+.003) for z,r in SHOULDER_SKIN]
            inner=[(z,r-.005) for z,r in reversed(SHOULDER_SKIN)]
            p.lathe("steel",outer+inner,n=1,arc=(angle-.0018,angle+.0018),layer="straps")


def wall_joints(p):
    # The G1 wall has light seams with fasteners in pairs. Split the
    # access-side joint around the rehearsal door and its moving rim.
    angles=[(k+.5)*tau/6 for k in range(6) if k!=1]
    for a in angles+[pi/2-.448,pi/2+.448]:
        p.beam("chalk",polar(a,radius(37.106),37.106),
               polar(a,radius(38.635),38.635),.084,.014,layer="straps")
        if p.detail:
            for j in range(28):
                z=37.172+j*.052
                if abs(z-37.574)<.048 or abs(z-38.15)<.116:continue
                for sign in (-1,1):
                    b=a+sign*.027/radius(z)
                    p.rod("shade",polar(b,radius(z)+.004,z),
                          polar(b,radius(z)+.011,z),.008,n=6,layer="straps")
    for z in (37.123,37.574,38.618):
        r=radius(z)
        # At 32 sides, a chord sinks 1.65 mm under the tapered wall.
        # Keep the thin faces continuous on Low without adding rivets.
        p.lathe("chalk",[(z-.044,r+.019),(z+.044,r-.005),
                (z+.044,r-.029),(z-.044,r-.018)],n=max(64,p.n),layer="straps")
        if p.detail:
            count=round(tau*r/.052)
            for k in range(count):
                a=k*tau/count
                for b in ([z] if z<37.2 else [z-.026,z+.026]):
                    p.rod("shade",polar(a,radius(b)+.004,b),
                          polar(a,radius(b)+.011,b),.008,n=6,layer="straps")
    for a in angles:
        # Paired square interfaces on the white field. No carried-over
        # ground test hoses. Preserve the clear lateral window apertures.
        for mat,half,height,d in (("chalk",.097,.152,.02),("seam",.088,.135,.025)):
            z=38.15
            p.lathe(mat,[(h,radius(h)+offset) for h,offset in
                    [(z-height/2,d),(z+height/2,d),(z+height/2,d-.018),(z-height/2,d-.018)]],
                    n=4,arc=(a-half,a+half),layer="rim")
        for sign in (-1,1):
            b=a+sign*.054
            z=38.158
            p.rod("steel",polar(b,radius(z)+.016,z),polar(b,radius(z)+.042,z),
                  .033,n=10,layer="rim")
            p.rod("seal",polar(b,radius(z)+.039,z),polar(b,radius(z)+.044,z),
                  .019,n=8,layer="rim")


def crew(detail):
    p=Part("CM","Crew module",(0,0,36.8),["G01","G08","G29","G30","G31","G68","G149","G150","G214"],detail)
    # G30 nominal envelope 3.50 diameter, 3.00 axial. Rounded heat shield
    # shoulder and upper transition constrained by the G31 abort article.
    p.rod("thermal",(0,0,36.70),(0,0,36.745),1.132,1.374,n=p.n,layer="shield")
    # The visible skirt is pale in both assembled G1 views. Keep a
    # separate recessed hot face. The colour under the skirt is estimated.
    p.lathe("ceramic",[(36.737,1.338),(36.778,1.547),(36.837,1.668),(36.922,1.732),
            (37.009,1.75),(37.075,1.742),(37.075,1.617),(36.845,1.32)],layer="shield")
    for k in range(6):
        a=k*tau/6
        p.rod("seal",polar(a,1.481,36.778),polar(a,1.485,36.758),
              .078,n=16 if detail else 10,layer="shield")
        if detail:
            for sign in (-1,1):
                b=a+sign*.195
                p.rod("steel",polar(b,1.478,36.777),polar(b,1.482,36.761),
                      .036,n=10,layer="shield")
    p.rod("steel",(0,0,36.744),(0,0,37.083),1.35,1.559,n=p.n,layer="base")
    def holes(delta):
        return [(0,WINDOW-.21,WINDOW+.21,.414,.414),
                (pi/2,PORT-.302-delta,PORT+.302+delta,.820+2*delta,.744+2*delta),
                (pi,WINDOW-.21,WINDOW+.21,.414,.414)]
    pierced(p,"shell","ceramic",37.075,39.047,lambda z:(radius(z),radius(z)-.042),holes(.009))
    pierced(p,"liner","liner",37.086,39.047,lambda z:(radius(z)-.107,radius(z)-.133),holes(0))
    p.lathe("ceramic",[(39.047,radius(39.047)),(39.133,1.162),(39.211,1.12),
            (39.289,1.049),(39.368,.96),(39.429,.839),(39.456,.735),(39.46,.453),
            (39.36,.453),(39.357,.829),(39.233,1.014),(39.144,1.106),
            (39.047,radius(39.047)-.042)],layer="crown")
    p.rod("steel",(0,0,39.333),(0,0,39.461),.758,.465,n=p.n,layer="crown")
    p.rod("gunmetal",(0,0,39.418),(0,0,39.666),.451,.47,n=p.n,layer="crown")
    # Retain the flange for the lifting fixture and the 3.00 m datum.
    # Bevel the lip so the curved moving cover clears the high point.
    p.lathe("carbon",[(39.641,.497),(39.654,.497),(39.666,.474),
            (39.685,.416),(39.685,.407),(39.641,.408)],layer="crown")
    p.rod("alloy",(0,0,39.661),(0,0,39.685),.416,n=p.n,layer="crown")
    p.rod("alloy",(0,0,39.682),(0,0,39.700),.41,.176,n=p.n,layer="crown")
    wall_joints(p)
    for side in (-1,1):
        p.box("seam",(side*.678,1.274,38.17),(.226,.05,.19),-.5*side,layer="rim")
        p.rod("alloy",(side*.678,1.267,38.17),(side*.704,1.324,38.17),.041,n=12,layer="rim")
    def cap_point(x,z,d):
        return Vector((x,sqrt(radius(z)**2-x*x)+d,z))
    for i,(mat,w,h) in enumerate((("seam",.49,.288),("steel",.365,.162))):
        panel(p,mat,outline(38.792,w,w-.055,h,.074),
              lambda x,z,d:cap_point(x,z,d+i*.013),.012,"rim")
    shoulder(p)
    hatch(p,False)
    viewport(p)
    p.socket("ingress",(0,radius(PORT),PORT))
    cabin(p)
    return p


def cover(p):
    pierced(p,"shell","ceramic",34.44,39.87,lambda z:(2.22,2.16),
            [(pi/2,PORT-.399,PORT+.399,1.077,.98)])
    p.lathe("ceramic",SHOULDER+[(z,r-.06) for z,r in reversed(SHOULDER)],layer="ogive")
    hatch(p,True)
    for z,mat,h in [(34.46,"steel",.043),(34.54,"chalk",.085),(37.57,"alloy",.036)]:
        p.band(mat,z,2.24,h)
        p.bolts(z+h/2,2.24,total=48)
    for i in range(4):
        a=i*tau/4+pi/4
        p.box("chalk",polar(a,2.221,36.10),(.056,.063,2.98),a)
    p.socket("ingress",(0,2.22,PORT))
