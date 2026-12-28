#pragma once
#include "access.hpp"
#include "dynamics.hpp"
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
    RadioPacket life{};
    double oxygen{};
    unsigned occupants{},switches{};
    bool reserve{},powered{};
    Tick reply{-1};
    WeatherSample weather;
};
struct GroundCamera {
    // Illustrative telescope for both players. See research/control.md.
    static constexpr Vec3 pier{-1630.,-715.,-4.}; // installed pad frame, m
    static constexpr double width=.016/5.; // full image width / focal length
    const char* state{};
    bool visible{};
    static GroundCamera observe(const Flight& f,const Basis& site,unsigned firing);
};

struct Control {
    static constexpr unsigned crew=1,vehicle=2,interfaces=4,weather=8,telemetry=16,all=31;
    static constexpr Tick cadence=Network::cadence, span=1200, maxAge=30;
    static constexpr double windLimit=12.; // Illustrative gameplay envelope, m/s.
    Network network;
    Dynamics dynamics;
    Packet transit,latest;
    std::deque<Packet> plot;
    bool contact{},manual{},active{},resolved{};
    unsigned objections{};
    Tick acquired{-1};
    Tick requestAt{-1},replyAt{-1},weatherAt{-1};
    unsigned round{},answered{},approved{};
    Tick started{-1},vetoAt{-1},heldSince{-1};
    bool fresh(Tick now) const;
    bool canReview(Tick now,unsigned station) const;
    bool needsReply() const { return (objections&crew) && replyAt<requestAt; }
    bool cleared(Tick now) const;
    static unsigned checks(const Flight& flight,const Access& access,bool linked);
    void loseRadio();
    void acquire(const Flight& flight,const Access& access);
    void step(Flight& flight,const Access& access);
    int poll(Flight& flight);
    int report(Flight& flight,unsigned station,bool clear);
    int reply(Flight& flight,const Access& access);
};
} // namespace sitara
