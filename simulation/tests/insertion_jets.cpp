#include "sitara/flight.hpp"
#include <cstdio>
#include <cstdlib>
#include <cstring>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)
namespace {
Vec3 momentum(const Flight& f) {
    return f.primary.att.q.apply(product(f.bodyMass().inertia,f.primary.att.rate));
}

void coast(Flight a,Flight b) {
    a.options.atmosphere=b.options.atmosphere=0.;
    b.takeover(1);
    b.pilot.stick={1.,-.75,.65};
    double used=0;
    for (Tick i=0;i<ticks(35);++i) {
        if (i==ticks(7)) b.pilot.stick={};
        a.step();
        b.step();
        CHECK(a.phase==Phase::Transfer && b.phase==Phase::Transfer);
        CHECK((a.primary.s.r-b.primary.s.r).length()==0.);
        CHECK((a.primary.s.v-b.primary.s.v).length()==0.);
        const auto pulse=b.steering.pulse;
        CHECK(pulse.count%2==0 && pulse.count<=6);
        used+=pulse.count*100.*dt/(285.*g0);
        CHECK(std::abs(b.steering.spent-used)<1.e-11);
        CHECK(std::abs(a.stores[SM]-b.stores[SM]-used)<1.e-9);
    }
    CHECK(used>.1 && b.insertionError().settled());
    CHECK((a.primary.att.q.apply(X)-b.primary.att.q.apply(X)).length()>.02);
    std::printf("Vacuum coast identical through all 700 ticks. Jet mass %.9f kg\n",used);
}

void dry(Flight f,double residual) {
    f.takeover(2);
    f.pilot.stick={0.,0.,1.};
    CHECK(f.orderBurn(1) && f.orderBurn(2));
    f.stores[SM]=2200.*dt/(315.*g0)+residual;
    f.step();
    CHECK(std::abs(f.steering.spent-residual)<1.e-12);
    CHECK(f.stores[SM]<1.e-12);
    if (!f.terminal()) f.step();
    CHECK(f.phase==Phase::Failed && !std::strcmp(f.cause,"service-depleted"));
    CHECK(!f.pilot.mode && !f.steering.pulse.count && !f.insertionJets);
}

void lap(Flight f) {
    f.takeover(1);
    while (f.phase==Phase::Transfer) f.step();
    CHECK(f.phase==Phase::Circularize);
    const Tick start=f.tick;
    const auto spent=f.steering.spent, fuel=f.stores[SM];
    while (f.phase==Phase::Circularize) {
        if (f.insertion(f.read().orbit,f.bodyMass().kg).deltaV<.8)
            f.pilot.stick={0.,0.,1.};
        f.step();
    }
    const double main=2200.*seconds(f.tick-start)/(315.*g0);
    CHECK(f.phase==Phase::Qualify && !f.pilot.mode && f.pilot.stick.length()==0.);
    CHECK(f.steering.spent>spent && std::abs(f.steering.spent-spent+main+f.stores[SM]-fuel)<1.e-8);
    const auto initial=momentum(f);
    const auto left=f.stores[SM];
    CHECK(f.primary.att.rate.z>.005);
    while (f.phase==Phase::Qualify) {
        CHECK(!f.steering.pulse.count && !f.read().engine.totalFlow());
        f.step();
    }
    CHECK(f.phase==Phase::Orbit && !f.insertionJets && f.stores[SM]==left);
    const auto error=(initial-momentum(f)).length()/initial.length();
    std::printf("Qualification spin %.6f deg/s, relative angular momentum error %.3g\n",
                f.primary.att.rate.z/rad,error);
    CHECK(error<1.e-7);
}
}

int main() {
    Flight f;
    CHECK(f.board() && f.ready() && f.start());
    while (f.tick<60357 && !f.terminal()) f.step();
    CHECK(f.phase==Phase::Transfer);
    coast(f,f);
    auto empty=f;
    empty.takeover(1);
    empty.pilot.stick.z=1.;
    empty.stores[SM]=.0001;
    empty.step();
    CHECK(empty.phase==Phase::Failed && !std::strcmp(empty.cause,"service-depleted"));
    CHECK(std::abs(empty.steering.spent-.0001)<1.e-12 && empty.stores[SM]==0.);
    dry(f,0.);
    dry(f,100.*dt/(285.*g0));
    lap(f);
}
