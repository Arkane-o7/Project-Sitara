#pragma once

#include "sitara/data.hpp"
#include "orbit.hpp"
#include "scalar.hpp"
#include <array>

namespace sitara {

constexpr double g0 = 9.80665;
constexpr Vec3 spin = Z*(tau/data::sidereal_day);
constexpr Vec3 product(Vec3 a, Vec3 b) { return {a.x*b.x,a.y*b.y,a.z*b.z}; }

// Unit Hamilton quaternion [w,x,y,z], active rotation body -> inertial.
// Body +X toward HS.2, +Y toward the ingress arm at zero yaw, +Z up the stack.
struct Quaternion {
    double w{1};
    Vec3 u{};
    constexpr Quaternion operator+(Quaternion b) const { return {w+b.w,u+b.u}; }
    constexpr Quaternion operator*(double s) const { return {w*s,u*s}; }
    constexpr Quaternion operator*(Quaternion b) const {
        return {w*b.w-u.dot(b.u),u*b.w + b.u*w + u.cross(b.u)};
    }
    constexpr Quaternion inverse() const { return {w,-u}; }
    constexpr double norm2() const { return w*w+u.dot(u); }
    Quaternion unit() const { return *this*(1/std::sqrt(norm2())); }
    constexpr Vec3 apply(Vec3 v) const { return v + u.cross(v*w+u.cross(v))*2; }
    constexpr Vec3 back(Vec3 v) const { return inverse().apply(v); }
    static Quaternion about(Vec3 axis, double angle) {
        return {scalar::cos(angle/2),axis*scalar::sin(angle/2)};
    }
};
struct Attitude {
    Quaternion q;
    Vec3 rate; // angular velocity in body frame, rad/s
    constexpr Attitude operator+(Attitude b) const { return {q+b.q,rate+b.rate}; }
    constexpr Attitude operator*(double a) const { return {q*a,rate*a}; }
};
struct Rigid {
    State s;
    Attitude att;
};
struct Basis {
    Vec3 east, north, up;
    Quaternion rotation() const;
    Vec3 local(Vec3 v) const { return {east.dot(v),north.dot(v),up.dot(v)}; }
    Vec3 global(Vec3 v) const { return east*v.x + north*v.y + up*v.z; }
};

Basis geographic(double latitude, double longitude);
Basis launchFrame(double seconds);
// Body-to-inertial at restraint. Keep local ENU geographic for weather,
// headings and chart positions. This rotation is only the installation.
Quaternion installation(const Basis& enu);
struct Sun {
    Vec3 direction;
    double distanceAU;
};
Sun solar(double seconds);
Vec3 attraction(Vec3 r, double j2);
Attitude rotate(Attitude a, Vec3 inertia, Vec3 torque, double dt);
struct Air {
    double rho{}, pressure{}, kelvin{}, sound{};
};
Air atmosphere(double height, double densityScale=1);
Vec3 windAt(Vec3 point, double time, double surface);
// Metres above the reference sphere. The cirrus estimate is regional (G196).
inline constexpr double cirrusHeight=14500;
Vec3 cloudDeck(double time,double surface,double height=6000);
Vec3 drag(Air air, Vec3 relative, double areaCd);

enum Part : unsigned { HS1, HS2, LC, CY, SM, CM, ES, Count };
constexpr std::array<const char*, Count> partName{"HS.1","HS.2","LC","CY","SM","CM","ES"};
constexpr unsigned bit(Part p) { return 1u << p; }
constexpr unsigned allParts = (1u<<Count)-1, boosters = bit(HS1)|bit(HS2);
constexpr unsigned module = bit(SM)|bit(CM);
using Stores = std::array<double,Count>;
constexpr Stores inventory() {
    return {data::booster_load+data::ejection_load,data::booster_load+data::ejection_load,data::core_load,
            data::upper_load,data::service_load,data::cm_load,data::escape_load};
}
constexpr Vec3 station(unsigned i) { return {data::offsets[i],0,data::stations[i]}; }
struct Mass {
    double kg{};
    Vec3 centre, inertia;
};
Mass aggregate(const Stores& stores,unsigned mask);
// Body-frame resultant of the six separation motors. Momentum flux is
// relative to the booster. The exhaust is no longer part of the tracked mass.
struct MotorLoad {
    Vec3 force, torque;
};
MotorLoad ejection(unsigned part, double flow);
double ejectionRate(double age);
double ejectionSpent(double age);
struct Piece {
    Rigid body;
    unsigned mask{};
};
struct Split {
    std::array<Piece,Count> pieces;
    unsigned count{};
};
// Element zero is the remaining assembly. Release symmetrical pairs together.
// Relative kicks applied along lines through mass centres preserve angular momentum.
Split separate(const Rigid& body,const Stores& stores,unsigned parent,unsigned release,double kick);

} // namespace sitara
