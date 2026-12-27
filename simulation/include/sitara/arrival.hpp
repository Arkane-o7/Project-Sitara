#pragma once
#include "rig.hpp"
#include "shore.hpp"

namespace sitara {
struct Footpoint {
    double lat{},lon{}; // radians, east positive
    Surface chart;
    double level{}; // Estimated height above the spherical datum, zero at sea.
};
Footpoint footpoint(Vec3 position,double world);
// Cheap broad phase. A positive grid sample can extend over the coastline.
double terrainCandidate(Vec3 position,double world);

struct Arrival {
    Footpoint site;
    double duration{},cover{},down{}; // elapsed seconds since entry, downward speed in m/s
    bool valid() const { return site.chart.kind!=SurfaceKind::Unknown; }
};
// Pre-burn estimate with ideal trim, lift up and nominal openings. No mutation.
Arrival predictArrival(State interfaceState,double world,double kg,const DescentAir& air,
                       unsigned refinement=1);
}
