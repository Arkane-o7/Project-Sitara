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
struct Flight;
// During controlled entry, propagate the turn before assuming steady bank.
Arrival predictTouchdown(const Flight& live,double requested);
// Ideal trim and nominal openings. Pre-burn estimates default to lift up.
Arrival predictArrival(State interfaceState,double world,double kg,const DescentAir& air,
                       unsigned refinement=1);
}
