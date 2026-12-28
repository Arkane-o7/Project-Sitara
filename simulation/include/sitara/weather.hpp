#pragma once
#include "mechanics.hpp"
#include "tick.hpp"

namespace sitara {
struct Flight;

// Local crossing of one mature cell in the training scenario. Coordinates
// in metres east and north of the pad. No live weather or operational limits.
struct Squall {
    static constexpr double speed=15., approach=4500., exclusion=5000.;
    static constexpr Tick guard=ticks(240.);
    Tick onset{-1},lastFlash{-1};
    double offset{},charge{};
    unsigned flashes{};
    bool started() const { return onset>=0; }
    double east(Tick now) const { return approach-speed*seconds(now-onset); }
    double distance(Tick now) const;
    double overcast(Tick now) const;
    Tick remaining(Tick now) const;
    void advance(Flight& flight);
    Vec3 outflow(Tick now,double height) const;
    double extinction(Tick now,Vec3 local={}) const;
    double pathAverage(Tick now,Vec3 observer) const;
};
struct WeatherSample {
    double east{},north{},wind2km{},wind6km{},shear{},overcast{},range{-1};
    Tick lastFlash{-1},clearance{};
    unsigned flashes{};
    static WeatherSample observe(const Flight& f,const Basis& site);
};
Vec3 padWind(const Flight& f,const Basis& site,double height=data::deck+8.);
} // namespace sitara
