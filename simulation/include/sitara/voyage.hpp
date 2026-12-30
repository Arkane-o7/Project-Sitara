#pragma once

#include "mechanics.hpp"
#include <iosfwd>
#include <string>
#include <vector>

namespace sitara::works {
struct Workshop;
constexpr double moonRadius=1737400.;
constexpr double moonMu=4.902800118e12;
constexpr double day=86400.;

struct Loose {
    State s{};
    Quaternion q{};
    Vec3 rate{};
    double kg{}, areaCd{}, centre{};
    int part{};  // Nonnegative is a lower stage. -1 .. -4 are strap-ons.
    double released{};
};
struct Drifting {
    Loose part;
    int tick{};
};
struct Encounter {
    int ticks{};
    double height{},speed{};
    Vec3 moon{},craft{};
    std::vector<Vec3> points;
};
struct Route {
    int delay{},forward{},up{};
    Encounter pass;
    void snapshot(std::ostream&) const;
};

// One short-arc integrator per flying launch. Sampling a partial interval
// never advances the anchor used to compute the next committed interval.
struct Voyage {
    bool active{},lunarImpact{},captured{};
    int epoch{},anchorTick{},closestTick{};
    double closest{},highest{};
    State anchor{};
    Attitude hold{};
    std::vector<Drifting> drifting;
    void begin(const Workshop&);
    void advance(Workshop&,int ticks);
    void snapshot(const Workshop&,std::ostream&) const;
};
State moonAt(double world);
Quaternion lunarFrame(double world);
Vec3 tides(Vec3 position,double world);
const char* plotMoon(const Workshop&,int altitude,int along,int up,Route&,Workshop& preview);
const char* lunarBrake(Workshop&,int requested);
const char* departMoon(Workshop&,int delay,int forward,int up);
}
