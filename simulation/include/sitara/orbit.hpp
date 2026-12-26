#pragma once

#include "math.hpp"
#include <cstdint>

namespace sitara {

struct Elements {
    double energy{}, eccentricity{}, periapsis{}, apoapsis{}, period{}, inclination{};
    bool bound{}, planeDefined{}, intersects{};
};

Vec3 gravity(Vec3 r, double mu);
Elements elements(State s, double mu, double radius);

// Preserve the original tick grid even when an event splits a step.
// Absolute presentation times never cause arbitrary partial integration steps.
class Orbit {
public:
    Orbit(State initial, double mu, double step) : state_(initial), mu_(mu), step_(step) {}
    bool advance(double available, double event);
    const State& state() const { return state_; }
    double time() const { return time_; }
    std::uint64_t ticks() const { return tick_; }
private:
    State state_;
    double mu_, step_, time_{};
    std::uint64_t tick_{};
};

} // namespace sitara
