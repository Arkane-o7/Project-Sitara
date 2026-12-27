#include "sitara/scalar.hpp"
#include "sitara/orbit.hpp"

namespace sitara {

Vec3 gravity(Vec3 r, double mu) {
    const double d2 = r.dot(r);
    return r * (-mu / (d2 * std::sqrt(d2)));
}

Elements elements(State s, double mu, double radius) {
    const auto h = s.r.cross(s.v);
    const double r = s.r.length();
    Elements e;
    e.energy = s.v.dot(s.v)*0.5 - mu/r;
    e.eccentricity = (s.v.cross(h)/mu - s.r/r).length();
    e.periapsis = h.dot(h)/(mu*(1+e.eccentricity)) - radius;
    e.intersects = e.periapsis <= 0;
    e.planeDefined = h.length() > 1e-10;
    if (e.planeDefined) e.inclination = scalar::atan2(scalar::hypot(h.x,h.y), h.z);
    // Circular equatorial motion has no well-defined node or periapsis angle.
    // Radial or unbound motion has no usable orbital period.
    e.bound = e.energy < 0 && e.planeDefined && e.eccentricity < 1;
    if (e.bound) {
        const double a = -mu/(2*e.energy);
        e.apoapsis = a*(1+e.eccentricity) - radius;
        e.period = tau*a*std::sqrt(a/mu);
    }
    return e;
}

bool Orbit::advance(double available, double event) {
    const double grid = (tick_ + 1)*step_;
    const double next = std::min(grid, event);
    if (!(next > time_ && next <= available)) return false;
    state_ = rk4(state_, time_, next-time_, [this](State s, double) {
        return State{s.v, gravity(s.r, mu_)};
    });
    time_ = next;
    if (time_ == grid) ++tick_;
    return true;
}

} // namespace sitara
