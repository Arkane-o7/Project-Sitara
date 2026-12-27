// Recheck actual entry relative to the preview through different parts
// of an orbit. Keep the same 2 km interface budget at every ignition.
#include "sitara/flight.hpp"
#include <cmath>
#include <cstdio>

using namespace sitara;
int main() {
    Flight f;
    if (!f.board() || !f.ready() || !f.start()) return 1;
    while (!f.terminal() && f.phase!=Phase::Orbit && f.tick<ticks(12000)) f.step();
    if (f.phase!=Phase::Orbit || !f.armReturn()) return 2;
    const Tick deadline=f.tick+ticks(260);
    while (f.steering.locked<0 && f.tick<deadline) f.step();
    if (f.steering.locked<0) return 3;
    const Tick start=f.tick;
    double worst=0,maxRcs=0;
    for (int delay:{0,19,48,120,700,1390,2200,2800,3600,4200,4900,5540}) {
        while (f.tick<start+ticks(delay) && !f.terminal()) f.step();
        if (f.terminal()) return 4;
        auto turn=f;
        if (!turn.commitReturn()) return 4;
        const auto p=turn.home.plan;
        while (turn.phase!=Phase::Entry && !turn.terminal() && turn.tick-f.tick<ticks(2500)) turn.step();
        if (turn.phase!=Phase::Entry) return 5;
        const auto site=geographic(p.lat,p.lon+spin.z*turn.world());
        const auto target=site.up*(data::radius+data::entry_level);
        const double miss=(turn.primary.s.r-target).length();
        const double rcs=turn.steering.spent-f.steering.spent;
        if (!std::isfinite(miss) || !std::isfinite(rcs) || rcs<0) return 6;
        worst=std::max(worst,miss);
        maxRcs=std::max(maxRcs,rcs);
        std::printf("delay %4d s   entry miss %7.2f m   dt %+.3f s   service jets %.4f kg\n",
            delay,miss,seconds(turn.tick-turn.home.start)-p.flight,rcs);
    }
    std::printf("Maximum miss %.2f m, most propellant %.4f kg\n",worst,maxRcs);
    return worst<2000 && maxRcs<data::return_margin?0:6;
}
