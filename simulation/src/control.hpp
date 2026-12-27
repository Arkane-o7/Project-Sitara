#pragma once
#include "access.hpp"
#include "network.hpp"
#include <deque>

namespace sitara {

// One local receive station. All fields are actual sampled quantities.
// Source time and delivery time are distinct even during countdown holds.
struct Packet {
    Tick tick{-1},received{-1};
    double met{},altitude{},velocity{},dynamic{},mass{},thrust{},wind{},flow{};
    double crewArm{},serviceArm{};
    unsigned firing{},belts{},checks{};
    bool sealed{},checked{};
};
struct Control {
    static constexpr unsigned crew=1,vehicle=2,interfaces=4,weather=8,telemetry=16,all=31;
    static constexpr Tick cadence=Network::cadence, span=1200, maxAge=30;
    static constexpr double windLimit=12.; // Illustrative gameplay envelope, m/s.
    Network network;
    Packet transit,latest;
    std::deque<Packet> plot;
    bool contact{},manual{},veto{},active{},resolved{};
    unsigned round{},answered{},approved{};
    Tick started{-1},vetoAt{-1},heldSince{-1};
    bool fresh(Tick now) const;
    bool canReview(Tick now) const;
    bool cleared(Tick now) const;
    static unsigned checks(const Flight& flight,const Access& access,bool linked);
    void acquire(const Flight& flight,const Access& access);
    void step(Flight& flight,const Access& access);
    int poll(Flight& flight);
    int report(Flight& flight,bool clear);
};
} // namespace sitara
