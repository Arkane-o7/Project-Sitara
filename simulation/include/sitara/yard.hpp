#pragma once
#include "sitara/rail.hpp"
#include "sitara/mechanics.hpp"
#include "sitara/tick.hpp"

namespace sitara {
struct Flight;
enum class Job : unsigned {
    Off, Second, Liquid, Upper, Orbital, Tower, Doors, Lift, Outbound, Points, Inbound, Anchor, Withdraw,
    Connect, CoreFill, Chill, Cryo, Verify, Complete
};

struct Yard {
    Job job{Job::Off};
    Tick began{-1},worked{},finished{-1};
    Tick quarters{};  // fractional actuator ticks at the selected drive setting
    unsigned inspected{},released{},setting{4};
    bool running{},stopped{},automatic{};
    double travel{}, retreat{}, speed{}, acceleration{}, delivered{}, vented{}, flow{}, loss{};

    bool live() const {return job>Job::Off && job<Job::Complete;}
    bool hauling() const {return job==Job::Outbound || job==Job::Inbound || job==Job::Withdraw;}
    unsigned index() const {return static_cast<unsigned>(job);}
    unsigned flag() const {return live()?1u<<(index()-1):0;}
    bool approved() const {return (inspected&flag())!=0;}
    unsigned segment() const;
    unsigned payload() const;
    Tick span() const;
    double fraction() const;
    double stroke() const;
    double gate() const;
    double jack() const;
    double liftRate() const;
    double ram() const;
    static constexpr Stores incoming() {
        auto stores=inventory();
        stores[LC]=stores[CY]=0.;
        return stores;
    }
    double onHook() const;
    double lowering() const;
    bool adjustable() const;
    double feed() const {return .25*setting;}
    double limit() const;
    const char* title() const;
    const char* detail() const;
    Vec3 suspended() const;
    bool allows(const Flight& flight,unsigned command) const;
    bool order(Flight& flight,unsigned command);
    void advance(Flight& flight);
private:
    double strokeRate() const;
    bool clear(const Flight& flight) const;
    bool drive(double& distance,double target);
};
} // namespace sitara
