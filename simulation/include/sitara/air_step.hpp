#pragma once
#include "mechanics.hpp"

namespace sitara {
// Integrate translation on the caller's clock. Thrust, flow and the drag
// area are held over one step. Pressure, wind, gravity and mass are sampled
// again at every RK4 stage. extra supplies the additional lunar acceleration.
template<class Additional>
State airStep(State initial,double start,double span,Vec3 thrust,double mass,double flow,
              double area,double wind,Additional extra) {
    return rk4(initial,0,span,[&](State at,double offset) {
        auto force=thrust;
        const double height=at.r.length()-data::radius;
        if(height<1000000) {
            const auto v=at.v-spin.cross(at.r)-windAt(at.r,start+offset,wind);
            force=force+drag(atmosphere(height),v,area);
        }
        const auto a=attraction(at.r,data::j2)+force/(mass-flow*offset);
        return State{at.v,a+extra(at.r,start+offset)};
    });
}
} // namespace sitara
