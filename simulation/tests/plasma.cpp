// Physically separate occultation and equipment availability. Start a
// fixture above a visible station with hypersonic speed and real density.
#include "../src/control.hpp"
#include "sitara/api.h"
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)
int main() {
    Flight f;
    Control ground;
    Access a;
    auto& n=ground.network;
    f.launched=0;
    f.phase=Phase::Entry;
    f.home.entry=0;
    f.attached=bit(CM);
    const auto pad=launchFrame(f.world());
    const auto above=pad.up*(data::radius+80000.);
    f.primary.s={above,pad.east*7200.-pad.up*250.+spin.cross(above)};
    f.steering.mode=Pointing::Shield;
    f.primary.att=f.commandFrame();
    n.observe(f);
    ground.acquire(f,a);
    CHECK(f.radioLive() && ground.contact && n.station==1 && n.stations[0].visible());
    CHECK(n.request(f,1)==SI_OK && n.stage==Exchange::Uplink);
    CHECK(n.transit.tick==0 && n.due>1);
    f.step();
    n.observe(f);
    ground.step(f,a);
    CHECK(f.entry.blackout && f.habitat.radioLive() && !f.radioLive());
    CHECK(n.stations[0].visible() && !n.station && !ground.contact);
    CHECK(n.transit.tick==-1 && ground.transit.tick==-1 && n.latest.tick==-1);
    CHECK(n.interruptions==1 && n.stage==Exchange::Queued && n.due==-1);
    // An instructor change of initial airspeed at this snapshot isolates
    // the loss threshold. Do not change the geometry or the transmitter.
    f.primary.s.v=pad.east*2200.+spin.cross(f.primary.s.r);
    f.step();
    n.observe(f);
    ground.step(f,a);
    CHECK(!f.entry.blackout && f.radioLive() && n.station==1 && n.stage==Exchange::Uplink);
    while (f.tick<30) {
        f.step();
        n.observe(f);
        ground.step(f,a);
    }
    CHECK(ground.contact && ground.latest.tick>1 && n.latest.tick>1 && n.stage==Exchange::Readback);
    CHECK(f.entry.lostTicks==1 && f.entry.loss==1 && f.entry.clear==2);
    std::puts("Visible receiver stays above the horizon through blackout. Both queues clear and retry uses new data.");
}
