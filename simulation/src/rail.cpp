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
} // namespace sitara::rail
