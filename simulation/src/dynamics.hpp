#pragma once
#include "network.hpp"
#include <deque>
#include <memory>

namespace sitara {

struct GroundFix {
    double latitude{},longitude{},altitude{};
    static GroundFix at(Vec3 position,Tick tick);
};

struct Departure {
    bool compared{};
    double radial{},transverse{},normal{},distance{},deltaV{},altitude{},speed{};
};

// One time-tagged ideal navigation solution. Its reference has the exact
// same epoch. No interpolation between receivers, tracks or predictions.
struct Fix {
    Tick tick{-1},received{-1};
    double met{};
    GroundFix ground;
    State state;
    Ballistic ballistic;
    double j2{};
    bool powered{},mayCoast{};
    Departure offset;
};

struct Receiver {
    Fix inbound,last;
    bool contact{};
    Tick acquired{-1};
    const char* loss{"waiting"};
    bool fresh(Tick now) const;
};

struct PathReport {
    Tick at{-1},source{-1},ack{-1};
    unsigned body{};
    double distance{},deltaV{};
};

struct Dynamics {
    static constexpr double limit=500.,speedLimit=12.; // rehearsal only, m and m/s
    static constexpr Tick span=ticks(60.),lookAhead=ticks(30.);
    unsigned body{};
    PathReport flag;
    std::array<Receiver,Count+1> channels;
    std::deque<Fix> plot;
    const Receiver& track() const { return channels[body]; }
    void step(const Flight& f);
    void acquire(const Flight& f,bool primaryLink);
    int select(Flight& f,unsigned index);
    bool canFlag(Tick now) const;
    int report(Flight& f,bool acknowledge);
    const char* project(Tick now,GroundFix& end) const;
private:
    // Checkpoints may share an immutable reference until a flight advances.
    std::shared_ptr<Flight> reference;
    void remember(const Fix& fix);
};

} // namespace sitara
