#include "sitara/flight.hpp"
#include <cstdio>
#include <cstdlib>
#include <cstring>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)
static int count(const Flight& f,const char* key) {
    int n=0;
    for(const auto& item:f.events) if(!std::strcmp(key,item.key)) ++n;
    return n;
}
static void advance(Flight& f,Tick n) {
    while (n-->0) {f.step(); CHECK(f.phase==Phase::Orbit);}
}

int main() {
    Flight f;
    CHECK(!f.point(Pointing::Track) && !f.trim(1));
    CHECK(f.board() && f.ready() && f.start());
    while(f.phase!=Phase::Orbit && !f.terminal()) f.step();
    CHECK(f.phase==Phase::Orbit && f.tick==176437);
    CHECK(f.events.back().tick==f.tick && f.sweep>=tau && f.steering.mode==Pointing::Drift);
    f.step(); // The control inputs in the API fixture begin on the following tick.
    CHECK(f.tick==176438 && f.phase==Phase::Orbit);
    CHECK(f.steering.mode==Pointing::Drift && !f.steering.spent);
    const double start=f.stores[SM];
    const auto inertia=f.read().mass.inertia;
    const auto l=f.primary.att.q.apply(product(inertia,f.primary.att.rate));
    auto coast=f;
    advance(coast,ticks(900.));
    CHECK(coast.stores[SM]==start && coast.steering.spent==0.);
    const auto lc=coast.primary.att.q.apply(product(inertia,coast.primary.att.rate));
    CHECK((lc-l).length()/l.length()<1.e-10);
    CHECK(!f.trim(1));
    auto original=f;
    CHECK(f.point(Pointing::Window));
    CHECK(f.stores[SM]==start && !f.steering.pulse.count);
    double expanded=0;
    for (Tick k=0;k<ticks(170.);++k) {
        auto remaining=f.stores[SM];
        advance(f,1);
        auto pulse=f.steering.pulse;
        CHECK(pulse.count%2==0 && pulse.count<=6);
        expanded+=pulse.count*100.*dt/(285.*g0);
        CHECK(std::abs(remaining-f.stores[SM]-pulse.kg)<1.e-10);
        CHECK(std::abs(f.read().engine.totalFlow()*dt-pulse.kg)<1.e-10);
    }
    CHECK(std::abs(f.steering.spent-expanded)<1.e-10);
    CHECK(f.steering.locked>=0 && f.steering.spent>0.);
    CHECK(count(f,"attitude-locked")==1 && f.steering.observed==-1);
    CHECK(f.windowView().steady && !f.windowView().daylight && f.habitat.light>.99);
    f.switchDevice(ScienceDevice,true);
    advance(f,ticks(20));
    CHECK(f.steering.observed<0 && f.steering.exposure==0);
    f.switchDevice(ScienceDevice,false);
    advance(f,ticks(3410));
    CHECK(f.windowView().steady && f.windowView().daylight && !f.steering.exposure);
    f.switchDevice(ScienceDevice,true);
    advance(f,ticks(data::observation_hold)-1);
    CHECK(f.steering.observed<0 && f.steering.exposure==ticks(data::observation_hold)-1);
    f.switchDevice(ScienceDevice,false);
    CHECK(!f.steering.exposure);
    f.switchDevice(ScienceDevice,true);
    advance(f,ticks(data::observation_hold));
    CHECK(f.steering.observed==f.tick && count(f,"earth-observed")==1);
    CHECK(f.steering.fix.hit && f.steering.fix.daylight && f.steering.fix.steady);
    const auto where=f.steering.fix;
    f.switchDevice(ScienceDevice,false);
    CHECK(f.steering.exposure==ticks(data::observation_hold));
    advance(f,ticks(5));
    CHECK(where.lon==f.steering.fix.lon && where.lat==f.steering.fix.lat);
    CHECK(std::abs(start-f.stores[SM]-f.steering.spent)<1.e-8);
    CHECK(f.read().engine.thrust==0 && f.read().engine.firing==0);
    std::printf("Right window tick %lld, lat %.5f lon %.5f sun %.3f range %.2f m fuel %.5f kg\n",
        static_cast<long long>(f.steering.observed),where.lat/rad,where.lon/rad,where.elevation/rad,
        where.distance,f.steering.spent);
    CHECK(f.point(Pointing::Hold) && f.trim(-3));
    advance(f,ticks(80));
    CHECK(f.steering.locked>=0 && count(f,"attitude-trim")==1);
    CHECK(f.point(Pointing::Sun));
    advance(f,ticks(10.));
    f.switchDevice(BusDevice,false);
    CHECK(f.steering.mode==Pointing::Drift && !f.point(Pointing::Window));
    auto before=f.stores[SM];
    advance(f,ticks(15));
    CHECK(f.stores[SM]==before);
    f.switchDevice(BusDevice,true);
    CHECK(f.steering.mode==Pointing::Drift);
    CHECK(f.point(Pointing::Sun));
    advance(f,ticks(180.));
    CHECK(f.steering.locked>=0 && f.habitat.incidence>.99);
    auto dry=original;
    dry.stores[SM]=.0003;
    CHECK(dry.point(Pointing::Retro));
    advance(dry,3);
    CHECK(dry.stores[SM]==0. && dry.steering.spent==.0003 && dry.steering.mode==Pointing::Drift);
    CHECK(!dry.point(Pointing::Track));
    CHECK(count(dry,"attitude-empty")==1);
    for(auto mode:{Pointing::Window,Pointing::Retro,Pointing::Track,Pointing::Sun}) {
        auto a=original,b=original;
        a.options.tidal=b.options.tidal=true;
        b.options.refinement=2;
        CHECK(a.point(mode) && b.point(mode));
        advance(a,ticks(200));
        advance(b,ticks(200));
        CHECK(a.steering.locked>=0 && b.steering.locked>=0);
        CHECK(std::abs(a.steering.locked-b.steering.locked)<=1);
        CHECK(a.aimError().settled() && b.aimError().settled());
        CHECK((a.primary.s.r-b.primary.s.r).length()<.002);
        CHECK(std::abs(a.steering.spent-b.steering.spent)<.03);
        CHECK(a.steering.spent>0 && a.steering.spent<4);
        std::printf("%s tidal error %.4f / %.4f deg, spent %.5f / %.5f kg, incidence %.5f\n",
            name(mode),a.aimError().angle.length()/rad,b.aimError().angle.length()/rad,
            a.steering.spent,b.steering.spent,a.habitat.incidence);
    }
}
