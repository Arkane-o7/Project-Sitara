"""First Pad transfer corridor for scenery. Independent of Gaganyaan controls.

Angles from grid east in EPSG:32644. Measurements, evidence and remaining
uncertainty in research/first-pad.md. Local zero is the published G19 proxy.
"""
from math import atan2, cos, hypot, sin, radians

FLP_E, FLP_N = 501.983802216, 1447.29808457
# A08 rounded to a metre and half a degree. Retain the discrepancies to
# A09 and the two older routes in the survey. R is the observed band.
EAST, NORTH = -125., -238.
RADIUS = 264.
START, END = radians(-7.5), radians(130.)
ARC = (END-START)*RADIUS
HALL = -640.
PAD = ARC+125.
# F11 image 1 shutter plane. The leading bogie projects about 6 m
# ahead of it. Keep the approach limit at the nose of the bogie.
FACE = PAD-9.8


def at(station,offset=0.):
    """Metres relative to G19, counterclockwise tangent. Zero at first bend."""
    t=max(0.,min(station,ARC))
    angle=START+t/RADIUS
    along=station-t
    side=offset-RADIUS
    c,s=cos(angle),sin(angle)
    return EAST+c*along-s*side,NORTH+s*along+c*side,angle


# Inferred from the C56 ground projection, checked separately in C60.
# Placement and height do not describe an operational safety system.
MASTS=((-103.,31.),(43.,-70.),(55.,107.))
# Keep the original clearance boxes pinned. The three structural centres
# are the nearest 180 m equilateral triangle to the C56 base observations.
LATTICES=((-105.299,30.438),(43.420,-70.967),(56.879,108.529))
# Distinguish the paved run-out limit from the retracted blue shutter
# face. F19/F21 constrain the latter. Retain clear ground to the former.
RETRACTED=PAD+156.5
# Separate short work-light standards, based on F09, F11 and F20.
FLOODS=((27.5,94.),(49.,-65.5),(-91.5,-23.))
LIGHT_BASES=tuple(at(PAD+x,y)[:2] for x,y in FLOODS)
PARK=PAD+200.
TURN_IN=at(0.)
TURN_OUT=at(ARC)


def straight(x,y,tangent,lo,hi):
    e,n,a=tangent
    c,s=cos(a),sin(a)
    along=(x-e)*c+(y-n)*s
    side=(y-n)*c-(x-e)*s
    return hypot(side,along-max(lo,min(hi,along)))


def corridor(e,n):
    d=min(straight(e,n,TURN_IN,HALL-35.,0.),
          straight(e,n,TURN_OUT,0.,PARK+44.-ARC))
    a=atan2(e-EAST,NORTH-n)
    if START<=a<=END:
        d=min(d,abs(hypot(e-EAST,n-NORTH)-RADIUS))
    return d


# Reserve just the equipment footprints and a vehicle-width approach.
# The distance is also used for the continuous grade under these areas.
APRON=tuple((x,y,w) for (x,y,_),w in ((at(HALL),44.),(at(PAD),50.),(at(PARK),26.)))
FOOTPRINTS=APRON+tuple((x,y,14.) for x,y in MASTS)+tuple((x,y,8.5) for x,y in LIGHT_BASES)


def clearance(grid_e,grid_n):
    """Signed horizontal margin to the nearest estimated apron or road."""
    e,n=grid_e-FLP_E,grid_n-FLP_N
    if not -1040<e<380 or not -720<n<440:
        return 500.
    d=corridor(e,n)-10.
    for x,y,w in FOOTPRINTS:
        d=min(d,max(abs(x-e),abs(y-n))-w)
    return d
