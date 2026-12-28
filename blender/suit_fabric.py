"""Pressure garment construction and offline, short-range fabric occlusion."""
from math import cos, sin, sqrt, tau
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from geometry import Part
from marine import shell, cable


class GarmentPart(Part):
    """Bake each articulated segment separately so its shading follows the joint."""
    bake=True

    def finish(self):
        info=super().finish()
        if not self.bake:
            return info
        verts,faces=[],[]
        targets=[]
        for obj in self.nodes:
            if obj.type!='MESH':
                continue
            mesh=obj.data
            offset=len(verts)
            verts.extend(v.co.copy() for v in mesh.vertices)
            faces.extend([offset+j for j in f.vertices] for f in mesh.polygons)
            if obj['surface'] in ('torso','sleeve','hood','lap','leg','glove','crew','boot'):
                targets.append(mesh)
        tree=BVHTree.FromPolygons(verts,faces)
        # Fixed cosine-weighted hemisphere, 45 mm falloff. No directional
        # light or shadows from the chairs are baked into the fabric.
        samples=20
        rays=[]
        for j in range(samples):
            u=(j+.5)/samples
            a=j*2.39996323
            rays.append(Vector((cos(a)*sqrt(u),sin(a)*sqrt(u),sqrt(1-u))))
        for mesh in targets:
            tint=mesh.color_attributes.new(name="Cloth",type='FLOAT_COLOR',domain='POINT')
            mesh.color_attributes.active_color=tint
            values=[]
            for v in mesh.vertices:
                n=v.normal
                q=n.to_track_quat('Z','Y')
                start=v.co+n*.00075
                loss=0.
                for ray in rays:
                    d=tree.ray_cast(start,q@ray,.045)[3]
                    if d is not None:
                        loss+=(1-d/.045)**1.4
                values.append(max(.27,1-1.02*loss/samples))
            # One pass of edge-aware smoothing avoids pepper noise on faces.
            total=[3*x for x in values]
            weight=[3]*len(values)
            for e in mesh.edges:
                a,b=e.vertices
                total[a]+=values[b]
                total[b]+=values[a]
                weight[a]+=1
                weight[b]+=1
            for i,v in enumerate(tint.data):
                v.color=(*([total[i]/weight[i]]*3),1.)
        return info


def pleat(t,a,seed,folds):
    """Offset an unrolled panel along oblique compression folds."""
    phase=t*tau*folds+seed
    q=phase+1.37*sin(2*a+.45*seed+5*t)+.81*cos(a+seed)+.45*cos(t*13+seed)
    gather=.55+.45*sin(3*a+seed+6*t)**2
    ridge=.077*sin(q)-.044*cos(2*q+.42)+.015*sin(3*q+.6)
    bias=.032*cos(4*a+seed+6*t)+.021*sin(9*a+phase*.63)
    return (ridge*gather+bias)*min(1,9*t,9*(1-t))


def chest(x,y):
    """Front of the reinforced panel shared by the cloth and sewn patches."""
    return .149-.28*(y-.35)-1.58*x*x


def jacket(p,i):
    # Tailor individual front and back sections beneath the double V closure.
    knots=[(-.094,0,.109,.077),(-.036,.004,.159,.101),(.027,.009,.166,.111),
           (.088,.019,.156,.126),(.132,.022,.161,.118),(.173,.019,.159,.126),
           (.203,.022,.169,.126),(.244,.022,.17,.129),(.29,.019,.181,.133),
           (.35,.017,.184,.134),(.418,.008,.203,.124),(.451,.009,.204,.105),
           (.486,.012,.161,.094),(.51,.016,.116,.077)]
    rows=[]
    n=42 if p.detail else 18
    count=65 if p.detail else 26
    for j in range(count+1):
        u=(len(knots)-1)*j/count
        k=min(len(knots)-2,int(u))
        y,z,w,h=[a+(b-a)*(u-k) for a,b in zip(knots[k],knots[k+1])]
        row=[]
        for m in range(n):
            a=m*tau/n
            # Wrinkles fan from the waist and taper into the chest panel.
            gather=.76 if y<.31 else .39
            # Compression along the two webbing runs limits the tall waist
            # folds without smoothing the fabric between the straps.
            if 0<a<tau/2:
                off=abs(abs(w*cos(a))-(.4*y-.008))
                gather*=1-.9*max(0.,min(1.,(.079-off)/.048,(y-.07)/.045))
            f=1+gather*pleat(j/count,a+.28*cos(y*10),i+3,9)
            x=w*f*cos(a)
            front=z+h*f*sin(a)
            if 0<a<tau/2:
                t=max(0.,min(1.,(y-.286)/.037,(.466-y)/.034,(.174-abs(x))/.041))
                front+=(chest(x,y)-front)*t*t*(3-2*t)
            row.append((x,y,front))
        rows.append(row)
    shell(p,"pressure",rows)
    v,f,_=p.data["torso"]
    cloth=BVHTree.FromPolygons(v,f)
    def surface(x,y):
        hit=cloth.ray_cast((x,y,.25),(0,0,-1))[0]
        if hit is None:
            raise ValueError(f"Jacket missing below strap at {x}, {y}")
        # The outer edge rides up over the shoulder cap.
        shoulder=1-((abs(x)-.201)/.081)**2-((y-.409)/.091)**2
        return max(hit.z,.034+.083*sqrt(max(0.,shoulder)))
    return surface


def tape(p,mat,centres,width,edge,surface):
    """Flat bias binding with separate raised edges."""
    sections=[]
    path=[]
    for start,end in zip(centres,centres[1:]):
        steps=max(1,round((end[1]-start[1])/.012))
        path.extend(Vector(start).lerp(Vector(end),k/steps) for k in range(steps))
    path.append(Vector(centres[-1]))
    for i,c in enumerate(path):
        tangent=path[min(i+1,len(path)-1)]-path[max(i-1,0)]
        side=Vector((tangent.y,-tangent.x,0)).normalized()
        row=[]
        for k,d in [(-.5,-.003),(-.5,.004),(0,.005),(.5,.004),(.5,-.003)]:
            q=c+side*(k*width)
            if .08<q.y<.467:
                q.z=surface(q.x,q.y)
            row.append(q+Vector((0,0,d)))
        sections.append(row)
    shell(p,mat,sections,reverse=True)
    if p.detail:
        for j in (1,3):
            cable(p,edge,[r[j] for r in sections],.00145,5)


def clasp(p,s,x,y,surface):
    # Bridge the cloth with a rigid keeper. The outer shoulder is higher
    # than the centre of the web, so fit the plane across its whole width.
    slope=(surface(s*(x+.019),y)-surface(s*(x-.019),y))/.038
    z=max(surface(s*(x+a),y+b)-slope*a for a in (-.019,-.01,0,.01,.019)
          for b in (-.012,0,.012))+.006
    def at(a,b,d=0):
        return (s*(x+a),y+b,z+d+slope*a)
    for sign in (-1,1):
        p.rod("nickel",at(sign*.019,-.012),at(sign*.019,.012),.0033,n=8)
        p.rod("nickel",at(-.021,sign*.012),at(.021,sign*.012),.0033,n=8)
    p.rod("steel",at(-.02,0),at(.02,0),.003,n=7)
    if p.detail:
        p.rod("alloy",at(0,-.012,.003),at(0,.003,.004),.0026,n=5)


def knee(p,x,s):
    """A gusset spanning the shin and lower thigh, gathered at each side."""
    n=26 if p.detail else 12
    m=18 if p.detail else 8
    rows=[]
    for j in range(m+1):
        t=j/m
        a=(t-.5)*3.125
        r=(.05+.95*cos(a)**.67)
        row=[]
        for k in range(n):
            u=k*tau/n
            ridge=.0036*sin(23*t+1.5*cos(2*u)+s)+.0022*sin(8*u-7*t)
            row.append((x+(.078+ridge)*r*cos(u),.082*sin(a),
                        (.079+ridge)*r*sin(u)+.003))
        rows.append(row)
    shell(p,'pressure',rows)
    # Curved transverse seam over the front, not a separate hard knee cup.
    for sign in (-1,1):
        points=[]
        for j in range(11):
            u=(j/10-.5)*2.4
            y=.034*sign+.011*cos(u)
            r=.082*(1-(y/.084)**2)**.34
            points.append((x+r*sin(u),y,.003+r*cos(u)))
        cable(p,'gusset',points,.0026,5)


def instrument(p,s,b,c):
    # Left sleeve dial and right wrist mirror. Dimensions are illustrative.
    axis=(c-b).normalized()
    front=Vector((0,0,1))
    normal=(front-axis*front.dot(axis)).normalized()
    across=axis.cross(normal)
    centre=b.lerp(c,.45)+normal*.06
    for r,d,mat in [(.029,-.009,"tape"),(.024,.003,"nickel"),
                    (.021,.006,"ivory" if s>0 else "chrome")]:
        p.rod(mat,centre+normal*(d-.004),centre+normal*d,r,n=20 if p.detail else 10)
    if s>0 and p.detail:
        def mark(a,r):
            return centre+.007*normal+r*(cos(a)*axis+sin(a)*across)
        for j in range(15):
            a=2+j*.38
            p.rod("tape",mark(a,.014),mark(a,.019),.0008,n=4)
        p.rod("guard",mark(4,.005),mark(4,.016),.0014,n=5)


def connections(p):
    # Reinforced service-port surrounds, captive dust covers and short leads.
    for s in (-1,1):
        x,y=s*.134,.139
        axis=Vector((s*.61,0,.79))
        centre=Vector((x,y,.098))
        for r,h,mat in [(.032,.004,"tape"),(.026,.012,"nickel"),
                        (.022,.02,"collar"),(.015,.025,"gunmetal")]:
            p.rod(mat,centre+axis*(h-.013),centre+axis*h,r,n=18 if p.detail else 10)
        path=[centre+axis*.023,Vector((s*.17,.135,.133)),Vector((s*.18,.113,.13)),
              Vector((s*.178,.088,.11)),Vector((s*.166,.075,.085)),Vector((s*.148,.071,.06))]
        cable(p,"cuff",path,.011,8)
        if p.detail:
            for a,b in zip(path,path[1:]):
                for j in range(4):
                    p.rod("wrist",a.lerp(b,j/4),a.lerp(b,(j+.35)/4),.0118,n=8)


def placket(p):
    # The overlapping front below the belly fastener is drawn in around
    # the waist, with a gusset that travels with the hip section.
    rows=[]
    for j in range(11):
        t=j/10
        y=-.039+.109*t
        w=.026+.082*t
        z=.106+.049*t
        rows.append([(u*w,y,z-.021*t*u*u+.002*cos(16*t+3*u)) for u in
                     ((k/6-1) for k in range(13))])
    # Front surface, outward +Z.
    p.geo("gusset",[v for row in rows for v in row],
          [(i,i+1,i+14,i+13) for j in range(10) for i in range(j*13,j*13+12)])
    for side in (-1,1):
        cable(p,'pressure',[row[0 if side<0 else -1] for row in rows],.006)
        cable(p,'tape',[(side*.025,-.022,.119),(side*.037,.055,.152)],.005)
        if p.detail:
            for j in range(5):
                t=.19+j*.132
                y=-.039+.109*t
                w=.02+.019*t
                z=.113+.049*t
                p.rod('nickel',(side*w,y,z-.006),(side*w,y,z),.0045,n=8)
                cable(p,'lace',[(side*w,y,z),(0,y+.006,z+.003),(-side*(w+.002),y+.014,z+.006)],.002,5)
    for s in (-1,1):
        cable(p,"tape",[(0,.069,.149),(s*.098,.067,.134),(s*.151,.068,.081),
                        (s*.163,.066,.011),(s*.131,.065,-.058)],.014)
        p.box('wrist',(s*.046,.066,.16),(.022,.033,.009))
        p.box('tape',(s*.046,.066,.166),(.012,.024,.005))


def sole(p,x,s):
    """Rounded tread, leather welt and heel reinforcement, local up +Y."""
    outline=[(-.04,-.076),(-.056,-.065),(-.062,-.032),(-.054,.017),(-.056,.055),
             (-.065,.098),(-.064,.147),(-.052,.177),(-.035,.19),(-.008,.196),
             (.027,.192),(.05,.177),(.064,.152),(.065,.102),(.053,.047),
             (.06,-.023),(.056,-.056),(.042,-.076),(0,-.08)]
    # Loop is clockwise in XZ. Both feet share exactly the same bearing height.
    rows=[]
    for y,f in ((-.465,.94),(-.46,1),(-.446,1),(-.441,.98),(-.436,.94)):
        rows.append([(x+s*f*u,y,.06+(v-.06)*f) for u,v in outline])
    shell(p,"palm",rows,s>0)
    cable(p,"ash",rows[-2]+rows[-2][:1],.0026,5)
    for j in range(0,9,1 if p.detail else 4):
        width=.093 if j in (0,8) else .106
        p.box("comfort",(x,-.468,-.052+.026*j),(width,.009,.011 if p.detail else .024))
    if p.detail:
        for side in (-1,1):
            cable(p,"ash",[(x+side*.04,-.445,-.064),(x+side*.061,-.406,-.012),
                           (x+side*.058,-.377,.043),(x+side*.055,-.411,.142)],.0035,6)
            for j in range(3):
                y=-.400-.005*j
                p.rod("wrist",(x+side*.053,y,.082+.022*j),
                      (x+side*.064,y,.082+.022*j),.005,n=7)
