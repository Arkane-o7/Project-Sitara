#pragma once
#include "crew_trip.hpp"
#include <array>

namespace sitara {

// Optional ground exercise. G124–126 describe an analogue. Pressure is
// relative to the preparation room, never a medical or flight limit.
struct SuitCheck {
    enum class Step {Change, Donning, Gloves, Closing, Test, Charging, Relief, Refit, Fan, Starting, Portable};
    enum class Result {None, Pass, Leak, Stopped};
    static constexpr double roomPa=101325., startPa=.1*roomPa, goalPa=.35*roomPa;
    static constexpr Tick window=ticks(90);
    Step step=Step::Change;
    Result outcome=Result::None;
    static constexpr Tick reach=ticks(2.);
    Tick elapsed{}, duration{}, arms{}, timing=-1, measured=-1;
    double pressure{};
    bool leak{};
    unsigned trials{};

    int start(Flight& f,unsigned seat,int action);
    void advance(Flight& f,unsigned seat,bool automatic);
    int next() const;
    const char* name() const;
    const char* result() const;
    void begin(Step phase,Tick span=0);
};

struct Preparation {
    std::array<SuitCheck,3> suits{};
    Tick began{};
    CrewTrip trip;
    bool active{}, delegate{}, complete{};
    bool ready() const;
    int order(Flight& f,unsigned crew,int action);
    int fault(Flight& f,unsigned seat);
    void step(Flight& f,unsigned manualSeat);
};
}
