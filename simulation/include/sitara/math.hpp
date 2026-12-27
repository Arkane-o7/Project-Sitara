#pragma once

#include <algorithm>
#include <cmath>
#include <numbers>

namespace sitara {

constexpr double pi = std::numbers::pi_v<double>;
constexpr double tau = 2 * pi;
constexpr double rad = pi / 180;

// Degrees from atan2, or a rounded compass control. A negative residual
// smaller than half an ulp at 360 can add back to exactly 360.
constexpr double compass(double degrees) {
    const double angle=degrees<0.?degrees+360.:degrees;
    return angle>=360. || angle==0. ? 0. : angle;
}

// Right-handed inertial metres. Z north, X through Greenwich at the epoch.
// Local geographic frames are ENU. Body +Z is the vehicle nose.
struct Vec3 {
    double x{}, y{}, z{};
    constexpr Vec3 operator+(Vec3 b) const { return {x+b.x, y+b.y, z+b.z}; }
    constexpr Vec3 operator-(Vec3 b) const { return {x-b.x, y-b.y, z-b.z}; }
    constexpr Vec3 operator-() const { return {-x, -y, -z}; }
    constexpr Vec3 operator*(double a) const { return {a*x, a*y, a*z}; }
    constexpr Vec3 operator/(double a) const { return {x/a, y/a, z/a}; }
    constexpr double dot(Vec3 b) const { return x*b.x + y*b.y + z*b.z; }
    constexpr Vec3 cross(Vec3 b) const {
        return {y*b.z-z*b.y, z*b.x-x*b.z, x*b.y-y*b.x};
    }
    double length() const { return std::sqrt(dot(*this)); }
    Vec3 unit() const {
        const double n = length();
        return n > 1e-15 ? *this / n : Vec3{};
    }
};
constexpr Vec3 X{1,0,0}, Y{0,1,0}, Z{0,0,1};
constexpr Vec3 operator*(double a, Vec3 v) { return v*a; }
constexpr Vec3 toThree(Vec3 enu) { return {enu.x, enu.z, -enu.y}; }
constexpr Vec3 toUnreal(Vec3 enu) { return {enu.y, enu.x, enu.z}; }
constexpr Vec3 toUnrealCm(Vec3 enu) { return toUnreal(enu) * 100; }
constexpr Vec3 axialToUnreal(Vec3 enu) { return -toUnreal(enu); }

struct State {
    Vec3 r, v;
    constexpr State operator+(State b) const { return {r+b.r, v+b.v}; }
    constexpr State operator*(double a) const { return {r*a, v*a}; }
};

template <class T, class Derivative>
T rk4(const T& s, double t, double dt, Derivative f) {
    const auto a = f(s, t);
    const auto b = f(s + a*(dt/2), t + dt/2);
    const auto c = f(s + b*(dt/2), t + dt/2);
    const auto d = f(s + c*dt, t + dt);
    return s + (a + (b+c)*2.0 + d)*(dt/6.0);
}

} // namespace sitara
