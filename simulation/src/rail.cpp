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
    if (left>=junction) return {fork-north*(left-junction),north,longYaw,0.,1};
    if (left>=mainBend) {
        const double span=junction-mainBend;
        const double f=(left-mainBend)/span;
        const double height=-data::rail_grade*f*f*(3.-2.*f);
        const double slope=6.*data::rail_grade*f*(1.-f)/span;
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
    return {local,path.yaw-root.yaw,2.*length/data::carrier[3]};
}
} // namespace sitara::rail
