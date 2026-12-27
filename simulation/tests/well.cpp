#include "sitara/forecast.hpp"
#include <cstdio>
#include <cstdlib>
using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

static Flight atGate() {
    Flight f;
    CHECK(!f.wellCommand(1) && f.placeShip(true) && f.board() && f.ready() && f.start());
    const auto step=[&](Tick t) {while(f.tick<t && !f.terminal()) f.step();CHECK(!f.terminal());};
    step(176596);CHECK(f.armReturn());
    step(193041);CHECK(f.commitReturn());
    step(246480);CHECK(f.orderBoat(BoatOrder::Track));
    step(250200);CHECK(f.sendSwimmer());
    step(250899);CHECK(f.beginTow());
    while(!f.terminal() && f.rescue.tow.arrived<0 && f.tick<275000) f.step();
    CHECK(!f.terminal() && f.rescue.tow.arrived>0);
    return f;
}
static void delivery(Flight f,int delay) {
    auto& w=f.well;
    const auto until=f.tick+ticks(delay);
    while(f.tick<until && !f.terminal()) f.step();
    CHECK(!f.wellCommand(2) && f.wellCommand(1) && !f.wellCommand(2));
    const auto start=f.tick;
    while(f.tick<start+ticks(55.) && !f.terminal() && w.clear<0) f.step();
    CHECK(w.clear>=0 && !f.wellCommand(4) && !f.wellCommand(5));
    CHECK(f.wellCommand(2));
    while(!f.terminal() && w.ready<0 && f.tick<start+ticks(460.)) {
        f.step();
        for(const auto& line:w.lines) {
            CHECK(line.tension>=0. && line.tension<=data::well_limit[0]+1.e-6);
            CHECK(std::abs(line.force.length()-line.tension)<1.e-5);
        }
    }
    std::printf("Delay %d, ready %.2f, entry %.2f, east %.2f, north %.2f, speed %.3f, clearance %.2f, peak %.1f N, %s.\n",
        delay,seconds(f.tick-start),seconds(w.entered-start),w.local.x,w.local.y,w.velocity.length(),w.tightest,w.peak,f.cause);
    CHECK(!f.terminal() && w.ready>=0 && w.entered>start && w.tightest>0.);
    CHECK(w.local.y<0 && w.velocity.length()<.25 && w.peak>0);
    CHECK(f.wellCommand(4) && !f.wellCommand(6) && f.wellCommand(5));
    while(!f.terminal() && w.closed<0 && f.tick<start+ticks(495.)) f.step();
    CHECK(f.wellCommand(6));
    while(!f.terminal() && w.dry<0 && f.tick<start+ticks(810.)) f.step();
    std::printf("Drain %.2fs, displaced %.3f m3, support %.1f N, height %.3f, speed %.4f, %s.\n",
        seconds(f.tick-w.drain),f.sea.now.hydro.volume,w.support,w.local.z,w.velocity.length(),f.cause);
    CHECK(f.phase==Phase::Deck && w.dry>0 && f.sea.now.hydro.volume<.001);
    CHECK(!f.rescue.working() && std::abs(w.volume-w.pumped)<.0001);
    CHECK(std::abs(w.support-f.bodyMass().kg*g0)<.03*w.support && w.velocity.length()<.01);
}
int main() {
    const auto f=atGate();
    delivery(f,0);
    delivery(f,120);
}
