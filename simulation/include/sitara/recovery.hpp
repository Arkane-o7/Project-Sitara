#pragma once

#include "tow.hpp"
#include "tick.hpp"

namespace sitara {
// Positions in this module are directions fixed to the rotating Earth.
// Convert through the simulation epoch when interacting with the CM.
double seaRange(Vec3 a,Vec3 b);
Vec3 displace(Vec3 here,Vec3 tangentMetres);
Vec3 towards(Vec3 here,Vec3 there);
Basis seaAxes(Vec3 up);
Vec3 avoidHull(Vec3 ship,Vec3 here,Vec3 goal,bool& changed,double margin=7.);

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

enum class BoatOrder : unsigned {Berth,Track,Fix,Hold,Recall,Helm,Search,Tow};
const char* name(BoatOrder order);

struct Boat {
    // Earth-fixed radial direction, horizontal heading and velocity over ground.
    Vec3 up,heading,velocity,thrust,drag,normal;
    double kg{data::boat_mass},turn{},level{},travel{},work{},course{},limit{data::boat_speeds[0]};
    double surge{},trim{},heave{};
    double eyeHeight() const {return level+heave+.48;}
    void surface(const SeaPatch& patch,double now);
    Tick delay{},started{-1},seen{-1},lost{-1},steady{},alongside{-1};
    Observation local,assigned;
    Vec3 drift,goal;
    unsigned leg{};
    bool visible{},avoiding{};
    BoatOrder order{BoatOrder::Berth};
    bool out() const {return started>=0;}
    bool sight(Tick now) const;
    double range(Tick now) const;
    Vec3 project(Tick now) const;
    void propel(const SeaPatch& sea,double now,Vec3 command,Vec3 load={},double step=dt);
    bool lineOfSight(Vec3 target,const SeaPatch& sea,double now,bool day) const;
    void watch(Vec3 location,Tick now,bool inView,unsigned seed);
};

struct Recovery {
    Boat boat;
    Tow tow;
    ShipRoute ship;
    Observation estimate,radio,optical,pending;
    Tick predicted{-1},enabled{-1},first{-1},lastSent{-1},overdue{-1};
    unsigned requested{},fault{};
    bool training{},flash{},assigned{};
    void withdraw() {estimate={};predicted=-1;assigned=false;}
    void resetSite(bool alternate);
    Observation latest(Tick tick) const;
    Vec3 berth(Tick now) const;
    Vec3 steer(Tick now);
    unsigned working() const {return requested & ~fault & 3u;}
};
} // namespace sitara
