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
    double gate() const;
    bool inside() const;
    bool atHatch() const;
    const char* zone() const;
    static bool floor(double x,double y,bool upper);
    int move(double angle);
    int use(Flight& f);
    void step(Flight& f);
};
}
