#pragma once
#include "sitara/flight.hpp"

namespace sitara {
// Ground engineer. Coordinates in metres relative to the SLP deck and
// FLP.Trench origin, respectively. The FLP tower is parked for this survey.
// These are optional training positions, not operational launch procedures.
struct Field {
    struct Mark {
        const char* name;
        Vec3 stand, target;
    };
    static constexpr Mark marks[]={
        {"Left spray bar",{-3.92,-14.30,-.01},{-3.92,-10.12,1.48}},
        {"Right spray bar",{3.92,-14.30,-.01},{3.92,-10.12,1.48}},
        {"Booster axis",{8.10,-4.48,0.},{3.92,0.,0.}},
        {"Near trench post",{1.30,-18.,.015},{4.92,-14.,.54}},
        {"Trench mouth",{9.80,-29.25,.015},{9.80,-26.76,0.}},
        {"Tower rail",{19.30,-15.10,.015},{19.30,-9.55,.16}}
    };
    static constexpr unsigned count=sizeof(marks)/sizeof(*marks);
    struct Patch { bool first; double x0,y0,x1,y1; };
    // Standable centres, with a margin for body width and edge fixtures.
    // Both the walk and the pocket plan consume this exact boundary.
    static constexpr Patch ground[]={
        {false,-6.2,-15.5,6.2,-13.05}, // header apron
        {false,-.65,-14.3,.65,-8.5},   // joint
        {false,-8.82,-8.82,8.82,-4.02},
        {false,-8.82,-6.1,-7.10,5.6},{false,7.10,-6.1,8.82,5.6},
        {true,-18.,-30.25,3.94,-11.1},{true,15.86,-30.25,30.,-11.1},
        {true,3.94,-30.25,15.86,-27.92} // around the end of the duct
    };
    static constexpr double speed=1.31;
    static constexpr double reach=1.20;
    // The last selected destination defines the pad and the home view.
    unsigned at{},logged{};
    double readings[count]{};
    Vec3 feet{};
    double heading{-1};
    bool first() const { return at>3; }
    void leave(){at=0;heading=-1;}
    int visit(Flight& f,unsigned stop);
    int move(double angle);
    int measure(Flight& f);
    void step();
    unsigned nearest() const;
    double distance(Vec3 p) const;
    static bool floor(bool first,double x,double y);
};
}
