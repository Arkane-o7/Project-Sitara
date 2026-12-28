"""First Pad transfer corridor for scenery. Independent of Gaganyaan controls.

Angles from grid east in EPSG:32644. Measurements, evidence and remaining
uncertainty in research/first-pad.md. Local zero is the published G19 proxy.
"""
from math import cos, sin, radians

FLP_E, FLP_N = 501.983802216, 1447.29808457
# A08 rounded to a metre and half a degree. Retain the discrepancies to
# A09 and the two older routes in the survey. R is the observed band.
EAST, NORTH = -125., -238.
RADIUS = 264.
START, END = radians(-7.5), radians(130.)
ARC = (END-START)*RADIUS
HALL = -640.
PAD = ARC+125.


def at(station,offset=0.):
    """Metres relative to G19, counterclockwise tangent. Zero at first bend."""
    t=max(0.,min(station,ARC))
    angle=START+t/RADIUS
    along=station-t
    side=offset-RADIUS
    c,s=cos(angle),sin(angle)
    return EAST+c*along-s*side,NORTH+s*along+c*side,angle
