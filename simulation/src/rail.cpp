#include "sitara/rail.hpp"
#include "sitara/scalar.hpp"
#include <algorithm>

namespace sitara::rail {
namespace {
constexpr double r=data::rail_radius;
constexpr double padYaw=data::rail_yaw;
constexpr double longYaw=padYaw+lengths[1]/r;
constexpr double hallYaw=longYaw+lengths[4]/r;
Vec3 unit(double a) { return {scalar::cos(a),scalar::sin(a),0}; }
Vec3 arc(double a,double b) { return unit(.5*(a+b))*(2.*r*scalar::sin(.5*(b-a))); }
}

// Physical wheel travel does not change the signs of body axes when
// the hauler reverses. Climb the small rise gradually on the tangent.
Pose pose(double s) {
    static const Vec3 east=unit(padYaw),north=unit(longYaw),inward=unit(hallYaw);
    static const Vec3 tangent=east*(-lengths[0]);
    static const Vec3 south=tangent-arc(padYaw,longYaw);
    static const Vec3 fork=south-north*(junction-mainBend)-Z*data::rail_grade;
    static const Vec3 corner=fork+arc(longYaw,hallYaw);

    if (s<=bay) return {corner+inward*(bay-s),-inward,hallYaw,0.,-1};
    if (s<spur) {
        const double yaw=longYaw+(spur-s)/r;
        return {fork+arc(longYaw,yaw),-unit(yaw),yaw,-1./r,-1};
    }
    if (s<=reverse) return {fork-north*(s-spur),-north,longYaw,0.,-1};
    const double left=distance-s;
    // Both routes share a rail-top datum across the entire set of points.
    constexpr double level=junction-data::rail_level;
    if (left>=level) return {fork-north*(left-junction),north,longYaw,0.,1};
    if (left>=mainBend) {
        // At each end use a cubic slope with zero first derivative.
        // Its integral is an eighth of the rise over a fifth of the run.
        constexpr double span=level-mainBend;
        constexpr double steepest=1.25*data::rail_grade/span;
        const double x=(left-mainBend)/span;
        const double t=5.*std::min(x,1.-x);
        const double end=.25*t*t*t*(1.-.5*t);
        const double drop=t>=1. ? (x-.1)*1.25 : x<.5 ? end : 1.-end;
        const double height=-data::rail_grade*drop;
        const double slope=steepest*(t>=1. ? 1. : t*t*(3.-2.*t));
        return {south-north*(left-mainBend)+Z*height,north+Z*slope,longYaw,0.,1};
    }
    if (left>lengths[0]) {
        const double yaw=padYaw+(left-lengths[0])/r;
        return {tangent-arc(padYaw,yaw),unit(yaw),yaw,-1./r,1};
    }
    return {-east*left,east,padYaw,0.,1};
}

// Put each truck pivot over its own rail pair and solve the fore-aft
// constraint against the rigid crosshead. The slight sideways motion is
// taken up in the model bearing. Only two independent angles per end.
// The common tail extends past the stopping marker. Even a leading wheel
// beyond that marker must remain on the same straight until reversal.
Truck truck(double s,unsigned i) {
    const Pose root=pose(s);
    const auto xAxis=unit(root.yaw);
    const auto yAxis=Z.cross(xAxis);
    const double end=((i&2) ? .5 : -.5)*data::carrier[0];
    const double side=((i&1) ? .5 : -.5)*data::rail_pair[0];
    const double station=s<=reverse?-s:s-2.*reverse;
    double d=end;
    Vec3 local;
    Pose path;
    for (unsigned j=0;j<4;++j) {
        const double at=s+d*root.direction;
        if ((s<=reverse && at>reverse) || (s>reverse && at<reverse)) {
            path=pose(reverse);
            path.enu=path.enu-unit(longYaw)*std::abs(reverse-at);
        } else path=pose(at);
        const auto offset=path.enu-root.enu+Z.cross(unit(path.yaw))*side;
        local={offset.dot(xAxis),offset.dot(yAxis),offset.z};
        d+=end-local.x;
    }
    // Integral of (1 - signed curvature * side offset) ds along that rail.
    // Stopping, reversing or revisiting a saved tick cannot advance a wheel.
    const double length=station+d-end-side*(path.yaw-hallYaw);
    return {local,path.yaw-root.yaw,2.*length/data::carrier[3],path.tangent.z*path.direction};
}
} // namespace sitara::rail
