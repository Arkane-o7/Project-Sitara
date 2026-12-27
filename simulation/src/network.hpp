#pragma once
#include "sitara/forecast.hpp"

namespace sitara {

// One-based station IDs match the route selector. 0 means no current link
// or, for a request, automatic routing via the next available receiver.
struct RadioPacket {
    Tick tick{-1}, received{-1};
    unsigned station{};
    double air{}, co2{}, charge{}, temperature{}, load{};
    unsigned warnings{};
    static RadioPacket sample(const Flight& f);
};
struct Look {
    double range{}, up{}, east{}, north{};
    Tick edge{-1};
    bool visible() const { return up>0.; }
};
enum class Exchange { Idle, Queued, Uplink, Readback, Stored, Downlink, Received };
const char* name(Exchange stage);
struct Network {
    static constexpr Tick cadence=10;
    static constexpr double propagation=299792458.;
    static Tick delay(double distance);
    std::array<Look,sites.size()> stations{};
    unsigned station{}, route{}, via{}, completed{}, interruptions{}, passes{}, missed{};
    bool active{};
    Tick planned{-1};
    Phase plannedPhase{Phase::Pad};
    Exchange stage{Exchange::Idle};
    Tick queued{-1}, sent{-1}, asked{-1}, due{-1}, acquired{-1}, lost{-1};
    RadioPacket transit, latest, stored, report;
    bool fresh(Tick now) const;
    bool attending(Tick now) const;
    void observe(Flight& f);
    void switched(Flight& f);
    int request(Flight& f,double id);
    int cancel(Flight& f);
    int answer(Flight& f);
private:
    void sampleTick(const Flight& f);
    void forecastPasses(const Flight& f);
    void service(Flight& f);
    void routeSignal(Flight& f);
};
} // namespace sitara
