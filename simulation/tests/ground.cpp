#include "sitara/flight.hpp"
#include <cstdio>
#include <cstdlib>
using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

int main() {
    Flight f;
    CHECK(!f.ready() && !f.start() && !f.hold(true) && !f.scrub());
    CHECK(f.board() && !f.board() && f.ready() && !f.ready());
    CHECK(f.start() && !f.start());
    for (int i=0;i<ticks(28);i++) f.step();
    CHECK(f.arm>0 && f.arm<1 && f.hold(true));
    const auto before=f;
    auto cancellation=f;
    CHECK(cancellation.scrub() && !cancellation.hold(false));
    for (int i=0;i<ticks(90);i++) { f.step(); cancellation.step(); }
    CHECK(f.arm==before.arm && before.remaining==f.remaining && f.grounded());
    CHECK(f.stores==inventory() && cancellation.tick==before.tick);
    CHECK((f.primary.s.r-before.primary.s.r).length()>40000);
    f.poll=false;
    CHECK(!f.hold(false));
    f.poll=true;
    CHECK(f.hold(false) && !f.hold(false));
    const Tick release=f.tick+f.remaining;
    while (f.tick < release) {
        CHECK(f.grounded() && f.read().engine.thrust==0);
        f.step();
    }
    CHECK(f.arm==1 && f.launched==release && !f.hold(true));
    CHECK(f.read().engine.firing==boosters && !f.start());
    unsigned last=f.attached;
    while (f.met()<830 && !f.terminal()) {
        f.step();
        CHECK((last & f.attached)==f.attached);
        double mass=f.read().mass.kg;
        for (unsigned i=0;i<Count;i++) {
            const auto& e=f.detached[i];
            CHECK((e.released>=0)==!(f.attached&(1u<<i)));
            mass+=e.mass;
            if (e.released>=0) CHECK(std::abs(e.body.att.q.norm2()-1)<1e-8);
            if (e.landed>=0) CHECK(std::abs(e.body.s.r.length()-data::radius)<0.1);
        }
        double sum=0;
        for (unsigned i=0;i<Count;i++) sum+=data::dry[i]+f.stores[i];
        CHECK(std::abs(mass-sum)<1e-7);
        last=f.attached;
    }
    CHECK(f.phase==Phase::Transfer && f.attached==module);
    CHECK(f.detached[HS1].landed>0 && f.detached[HS2].landed>0);
    CHECK((f.detached[HS1].body.s.r-f.detached[HS2].body.s.r).length()>100);
    CHECK(f.detached[CY].landed<0 && (f.primary.s.r-f.detached[CY].body.s.r).length()>20);
    std::puts("Pad, scrub, poll interlock, hold, arm, staging, detached tracks and stores passed.");
}
