#pragma once
#include "mechanics.hpp"

namespace sitara {

// Deployment runs in 20 Hz flight time. The tip and root angular speeds
// approach zero at the stops. Deflection from stow, in radians.
inline double opening(double travel) {
    return (tau/4)*(travel*travel*(3.-2.*travel));
}

struct WingPose {
    Vec3 offset;
    Quaternion rotation;
    Vec3 transform(Vec3 p) const { return offset+rotation.apply(p); }
};

// Each transformation operates on the original board vertices relative
// to SM's aft datum. Presentational axes remain the responsibility of the
// consumer. L and R each start with the yoke, then leaves 1 through 5.
inline std::array<WingPose,12> panels(double travel,double track) {
    std::array<WingPose,12> poses{};
    if (travel==0. && track==0.)return poses;
    const auto& layout=data::array_rig;
    const double hub=layout[0],z=layout[1],pitch=layout[2],step=layout[3];
    const double a=opening(travel);
    const auto roll=Quaternion::about(X,track);
    const double reach=pitch*std::sin(a)+step*std::cos(a);
    for (int side=0;side<2;++side) {
        const double s=side?1.:-1.;
        auto* chain=&poses[side*6];
        const Vec3 root{s*hub,0,z};
        const auto arm=roll*Quaternion::about(Z,s*a);
        chain[0]={root-arm.apply(root),arm};
        // Alternate pin offsets allow the boards to fold face to face.
        // At full travel every active normal is the same rotated +Y.
        for (int i=0;i<5;++i) {
            const auto orient=roll*Quaternion::about(Z,(i%2?s:-s)*a);
            const Vec3 stowed{s*(hub+step*(i+.5)),0,z};
            const auto centre=root+roll.apply({s*(.5*pitch*std::sin(a)+reach*(i+.5)),
                                                -.5*step*std::sin(a),0});
            chain[1+i]={centre-orient.apply(stowed),orient};
        }
    }
    return poses;
}
} // namespace sitara
