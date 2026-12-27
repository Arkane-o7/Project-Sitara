#pragma once
#include "sitara/flight.hpp"

namespace sitara {
// SLP reconstruction 2. Anchor and endpoint checks live in tests/pad.py.
// All plan coordinates are in metres above the launch pedestal, local ENU.
struct Access {
    static constexpr double rise=37.53;
    static constexpr Tick doors=ticks(1), travel=ticks(22), cycle=2*doors+travel;
    Vec3 feet{0,4.25,0};
    double heading{-1};
    Tick elapsed{};
    int direction{};
    bool upstairs{};
    // Two sequential two-second travels. The shroud cover opens first.
    static constexpr Tick stroke=ticks(2);
    static constexpr unsigned seats=7; // one bit per station, starting at the left
    Tick hatch{}, buckleTimer{};
    int door{};
    unsigned restraints{}, assist{};
    bool manual{};
    void followEgress(const Egress& e) {
        restraints=seats&~e.unbelted;
        if(e.opening<0) return;
        door=e.moving()?1:0;
        hatch=stroke+static_cast<Tick>(e.travel*stroke+.5);
    }
    bool sealed() const { return hatch==0 && !door; }
    bool ready() const { return sealed() && restraints==seats; }
    Vec3 cover(bool outer) const;
    int operateDoor(Flight& f);
    int fasten(Flight& f,unsigned seat);
    double gate() const;
    bool inside() const;
    bool atHatch() const;
    const char* zone() const;
    static bool floor(double x,double y,bool upper);
    int move(double angle);
    int use(Flight& f,unsigned seat);
    void step(Flight& f);
};
}
