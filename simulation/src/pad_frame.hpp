#pragma once

#include "sitara/math.hpp"
#include "sitara/data.hpp"

namespace sitara {
// The renderers already supply nozzle locations and listening positions
// in ENU. Only fixed pad coordinates and local directions need this turn.
inline Vec3 installed(Vec3 v) {
    static const double c=std::cos(data::rail_yaw),s=std::sin(data::rail_yaw);
    return {v.x*c-v.y*s,v.x*s+v.y*c,v.z};
}

inline Vec3 inPedestal(Vec3 v) {
    const auto axis=installed(X);
    return {axis.x*v.x+axis.y*v.y,axis.x*v.y-axis.y*v.x,v.z};
}
}
