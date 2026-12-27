"""Conformal vehicle paint. ISRO device credit and terms in assets/credits.csv."""
from math import asin, ceil, cos, floor, pi, sin, tau
from escape import SHOULDER


def project(p,angle,x,z,offset):
    """Project in the axial view, accounting for the actual facets of either LOD."""
    r = 2.
    if p.id=="ES":
        for (lo,a),(hi,b) in zip(SHOULDER,SHOULDER[1:]):
            if lo<=z<=hi:
                r = a+(b-a)*(z-lo)/(hi-lo)
                break
        else:
            raise ValueError("Paint outside ogive")
    half = pi/p.n
    normal = (2*floor(asin(x/r)/(2*half))+1)*half
    depth = (r*cos(half)+offset-x*sin(normal))/cos(normal)
    return (depth*cos(angle)-x*sin(angle),depth*sin(angle)+x*cos(angle),z)


def strip(p,angle,mat,top,bottom):
    """Tessellate a trapezoid so wide stripes stay on the curved skin."""
    x0,x1,z0 = top
    x2,x3,z1 = bottom
    nx = max(1,ceil(max(x1-x0,x3-x2)/.068))
    nz = max(1,ceil((z0-z1)/.06))
    # Break at every profile slope change to avoid cutting through the skin.
    rows = {i/nz for i in range(nz+1)}
    if p.id=="ES":
        rows.update((z0-z)/(z0-z1) for z,_ in SHOULDER if z1<z<z0)
    verts,faces = [],[]
    for j,f in enumerate(sorted(rows)):
        for i in range(nx+1):
            t = i/nx
            x = ((1-t)*x0+t*x1)*(1-f)+((1-t)*x2+t*x3)*f
            k = len(verts)
            verts.append(project(p,angle,x,z0+(z1-z0)*f,.007))
            if i and j:
                faces.append((k-1,k,k-nx-1,k-nx-2))
    p.geo(mat,verts,faces,"paint")


def tricolour(p):
    z,half = 41.51,.795
    h = half*4/9
    def point(a,r):
        return project(p,-pi/2,r*cos(a),z+r*sin(a),.014)
    for i,mat in enumerate(("saffron","white","india_green")):
        strip(p,-pi/2,mat,(-half,half,z+(1.5-i)*h),(-half,half,z+(.5-i)*h))
    for i in range(24):
        a,b = tau*i/24,tau*(i+1)/24
        p.geo("chakra",[point(a,.152),point(b,.152),point(b,.138),point(a,.138),
                        point(a,.022),point(a-.082,.065),point(a,.139),point(a+.082,.065),
                        point(b,.022),point(a,0)],
              [(0,1,2,3),(4,5,6,7),(9,4,8)],"paint")


def agency(p,angle,centre,width):
    """Draw the bilingual ISRO identifier in bands on the shoulder or core."""
    scale = width/312
    blue,orange = "isro_blue","isro_orange"
    def band(mat,top,bottom):
        def local(row):
            l,r,y = row
            return ((l-201)*scale,(r-201)*scale,centre+(150-y)*scale)
        strip(p,angle,mat,local(top),local(bottom))
    def rect(mat,x,y,w,h):
        band(mat,(x,x+w,y),(x,x+w,y+h))
    def curve(mat,*rows):
        for a,b in zip(rows,rows[1:]):
            band(mat,a,b)

    # Ascending arrow, panels and the two baselines.
    curve(orange,(207,208,2),(160,208,101))
    curve(orange,(160,184,101),(123,124,175))
    curve(orange,(184,208,101),(207,208,298))
    for x,y in [(116,46),(145,53),(223,71),(252,78)]:
        # Parallelograms with the same pitch on both sides of the arrow.
        curve(blue,(x,x+.2,y),(x-3,x+24,y+6),(x-6,x+20,y+14),(x+17,x+17.5,y+19))
    rect(orange,46,182,138,6)
    rect(blue,216,182,140,6)
    # इसरो
    rect(orange,76,188,9,12)
    curve(orange,(62,76,190),(53,85,195),(50,54,204))
    curve(orange,(63,76,204),(50,84,210),(53,63,214))
    curve(orange,(74,84,210),(79,87,215),(77,86,221),(69,79,227))
    curve(orange,(54,62,217),(60,71,227),(71,81,238))
    rect(orange,125,188,9,39)
    for x in (90,140):
        curve(orange,(x+8,x+17,188),(x+13,x+21,198),(x+11,x+20,207),(x+6,x+13,214))
        curve(orange,(x+3,x+6,202),(x,x+10,206),(x+13,x+22,227))
    curve(orange,(119,125,202),(109,125,207),(110,120,212))
    rect(orange,169,188,9,39)
    curve(orange,(158,164,164),(155,171,170),(167,177,178),(169,178,183))
    # isro
    rect(blue,221,194,9,33)
    curve(blue,(224,227,168),(220,231,172),(221,230,177),(224,227,179))
    curve(blue,(253,266,188),(243,275,194),(238,247,200),(234,242,209))
    curve(blue,(257,265,194),(267,275,196),(266,269,201))
    curve(blue,(238,256,201),(234,268,209),(260,274,213),(264,270,219))
    band(blue,(241,270,219),(234,261,227))
    rect(blue,280,194,9,33)
    curve(blue,(298,305,194),(289,312,200),(289,312,203),(305,313,205),(305,306,214))
    rect(blue,319,194,33,8)
    rect(blue,319,219,33,8)
    for x in (319,344):
        rect(blue,x,202,8,17)
