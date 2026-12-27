#pragma once

#include "mechanics.hpp"
#include "tick.hpp"

namespace sitara {
// Positions in this module are directions fixed to the rotating Earth.
// Convert through the simulation epoch when interacting with the CM.
double seaRange(Vec3 a,Vec3 b);
Vec3 displace(Vec3 here,Vec3 tangentMetres);
Vec3 towards(Vec3 here,Vec3 there);
Basis seaAxes(Vec3 up);

struct ShipRoute {
    Vec3 origin,destination;
    Tick start{-1},stop{-1};
    double length{},ramp{};
    Vec3 at(Tick now) const;
    double speed(Tick now) const;
    bool sail(Vec3 goal,Tick now,Tick deadline);
};

enum class Source {None,Estimate,Radio,Flash,Direct};
struct Observation {
    Vec3 up{};
    Tick measured{-1},received{-1};
    double radius{};
    Source source{Source::None};
    double uncertainty(Tick tick) const;
    bool valid() const {return measured>=0 && received>=measured;}
};

struct Recovery {
    ShipRoute ship;
    Observation estimate,radio,optical,pending;
    Tick predicted{-1},enabled{-1},first{-1},lastSent{-1},overdue{-1};
    unsigned requested{},fault{};
    bool training{},flash{},assigned{};
    void withdraw() {estimate={};predicted=-1;assigned=false;}
    void resetSite(bool alternate);
    Observation latest(Tick tick) const;
    unsigned working() const {return requested & ~fault & 3u;}
};
} // namespace sitara
