#include "sitara/flight.hpp"
#include <cstdio>
#include <cstdlib>
#include <cstring>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)
static int count(const Flight& f,const char* name) {
    int n=0;
    for (auto e:f.events) n+=std::strcmp(e.key,name)==0;
    return n;
}
static void noBurn(const Flight& f) {
    CHECK(f.read().engine.thrust==0 && !count(f,"deboost-start"));
}
static void untilLock(Flight& f) {
    const Tick end=f.tick+ticks(200.);
    while (f.steering.locked<0 && !f.terminal() && f.tick<end) f.step();
    CHECK(f.steering.locked>=0 && f.phase==Phase::Orbit);
}
static void manualRelease(Flight& f) {
    const auto parent=f.primary;
    const auto m=aggregate(f.stores,f.attached);
    CHECK(f.separateService());
    Vec3 centre{},momentum{},angular{};
    double mass=0,relative=0;
    for (auto id:{CM,SM}) {
        const auto& body=id==CM?f.primary:f.detached[SM].body;
        const auto child=aggregate(f.stores,bit(id));
        const auto r=body.s.r-parent.s.r,v=body.s.v-parent.s.v;
        mass+=child.kg;
        centre=centre+r*child.kg;
        momentum=momentum+v*child.kg;
        angular=angular+body.att.q.apply(product(child.inertia,body.att.rate))+r.cross(v)*child.kg;
        relative+=child.kg*v.dot(v)+body.att.rate.dot(product(child.inertia,body.att.rate));
    }
    CHECK(mass==m.kg && centre.length()/mass<1.e-8 && momentum.length()/mass<1.e-10);
    const auto initial=parent.att.q.apply(product(m.inertia,parent.att.rate));
    CHECK((angular-initial).length()/std::max(1.,initial.length())<1.e-6);
    const double reduced=(data::dry[CM]+f.stores[CM])*f.detached[SM].mass/mass;
    const double kickEnergy=.5*reduced*data::service_gap*data::service_gap;
    const double gained=.5*(relative-parent.att.rate.dot(product(m.inertia,parent.att.rate)));
    CHECK(std::abs(gained-kickEnergy)<1.e-6);
}

static Flight toEntry(Flight f,bool early) {
    const double service=f.stores[SM],crew=f.stores[CM],prior=f.steering.spent;
    CHECK(f.commitReturn());
    CHECK(!f.commitReturn() && !f.cancelReturn() && !f.separateService());
    CHECK(f.phase==Phase::Deboost && f.attached==module);
    const auto plan=f.home.plan;
    CHECK(plan.valid && plan.burn>200 && plan.burn<710);
    CHECK(plan.gamma< -rad && plan.gamma> -4*rad);
    const auto start=f.tick;
    while (f.phase==Phase::Deboost && f.tick<start+ticks(800.)) {
        const auto r=f.read();
        CHECK(r.engine.firing==bit(SM) && r.engine.thrust==2200);
        CHECK(f.primary.att.q.apply(Z).dot(f.primary.s.v.unit())<-.99);
        const auto kg=f.stores[SM];
        f.step();
        CHECK(std::abs(kg-f.stores[SM]-2200*dt/(315*g0)-f.steering.pulse.kg)<1.e-9);
    }
    CHECK(f.phase==Phase::Return && !f.read().engine.firing && !f.separateService());
    const double impulse=2200*seconds(f.tick-start);
    CHECK(std::abs(impulse/(315*g0)-f.home.mainKg)<1.e-7);
    CHECK(std::abs(plan.burn-seconds(f.tick-start))<2.);
    CHECK(f.read().orbit.periapsis<=data::return_floor);
    CHECK(f.read().orbit.periapsis>data::return_floor-100);
    while(f.phase==Phase::Return && f.tick<start+ticks(3100)) {
        if (early && f.read().height<195000) manualRelease(f);
        else f.step();
    }
    CHECK(f.phase==Phase::Approach && f.attached==bit(CM));
    CHECK(f.detached[SM].released==f.tick && !f.separateService());
    CHECK(f.habitat.usingReserve && !f.habitat.onService && f.habitat.supplyW==0);
    CHECK(f.stores[CM]==crew && f.home.crewKg==0);
    CHECK(std::abs(service-f.stores[SM]-f.home.mainKg-(f.steering.spent-prior))<1e-7);
    CHECK(std::abs(f.read().height-(early?195000:data::service_drop))<20);
    const auto delta=f.detached[SM].body.s+f.primary.s*(-1);
    CHECK(std::abs(delta.r.length()-(data::stations[CM]-data::stations[SM]))<1e-8);
    CHECK(std::abs(delta.v.dot(delta.r.unit())-data::service_gap)<1.e-8);
    auto lost=f;
    lost.switchDevice(BusDevice,false);
    const auto idle=lost.stores[CM];
    for (int i=0;i<40;i++) lost.step();
    CHECK(!lost.habitat.powered && lost.stores[CM]==idle && lost.steering.mode==Pointing::Drift);
    lost.switchDevice(BusDevice,true);
    CHECK(lost.habitat.powered && lost.steering.mode==Pointing::Shield);
    CHECK(count(lost,"shield-control-restored")==1);
    const double frozen=f.stores[SM];
    while (f.phase==Phase::Approach && f.tick<start+ticks(3100)) f.step();
    CHECK(f.phase==Phase::Entry && f.home.entry==f.tick);
    CHECK(f.detached[SM].landed<0 && f.stores[SM]==frozen && f.stores[CM]<crew);
    CHECK(std::abs(f.stores[CM]+f.home.crewKg-crew)<1.e-8);
    CHECK((f.primary.s.r-f.detached[SM].body.s.r).length()>100);
    const auto r=f.read();
    CHECK(r.height<=data::entry_level && r.height>data::entry_level-25 && r.radial<0);
    const double gamma=std::asin(r.radial/f.primary.s.v.length());
    const double aim=f.primary.att.q.apply(Z).dot(-r.relative.unit());
    CHECK(aim>std::cos(rad));
    CHECK(std::abs(gamma-plan.gamma)<.08*rad);
    CHECK(std::abs(plan.flight-seconds(f.tick-start))<15.);
    CHECK(count(f,"service-release")==1 && count(f,"entry-interface")==1);
    std::printf("%s burn %.2f s %.3f kg %.2f m/s. Entry after %.2f s, gamma %.3f deg, %.1f m/s, shield error %.3f deg, CM jets %.3f kg. Preview dt %.3f s\n",
        early?"early":"auto",seconds(f.home.stop-start),f.home.mainKg,f.home.dv,
        seconds(f.tick-start),gamma/rad,r.relative.length(),std::acos(aim)/rad,f.home.crewKg,
        plan.flight-seconds(f.tick-start));
    return f;
}

int main() {
    Flight f;
    CHECK(!f.armReturn() && !f.commitReturn() && !f.separateService());
    CHECK(f.board() && f.ready() && f.start());
    while (f.phase!=Phase::Orbit && !f.terminal()) f.step();
    CHECK(f.phase==Phase::Orbit && f.tick==176595);
    CHECK(f.events.back().tick==f.tick && f.sweep>=tau && f.steering.mode==Pointing::Drift);
    f.step(); // The control inputs in the API fixture begin on the following tick.
    CHECK(f.phase==Phase::Orbit && f.tick==176596);
    CHECK(f.stores[CM]>0 && data::dry[CM]+f.stores[CM]==5000.);
    auto empty=f;
    empty.stores[SM]=100;
    CHECK(!empty.armReturn());
    noBurn(empty);
    auto dark=f;
    dark.switchDevice(BusDevice,false);
    CHECK(!dark.armReturn());
    noBurn(dark);
    CHECK(!f.commitReturn() && f.armReturn() && !f.armReturn() && !f.commitReturn());
    CHECK(f.steering.mode==Pointing::Retro && !f.point(Pointing::Track));
    noBurn(f);
    auto cancel=f;
    CHECK(cancel.cancelReturn() && !cancel.cancelReturn());
    CHECK(cancel.steering.mode==Pointing::Drift);
    noBurn(cancel);
    untilLock(f);
    auto lost=f;
    lost.switchDevice(BusDevice,false);
    CHECK(lost.home.armed<0 && !lost.commitReturn());
    noBurn(lost);
    auto low=f;
    low.stores[SM]=low.home.plan.mainKg;
    CHECK(!low.canCommit() && !low.commitReturn());
    noBurn(low);
    auto failure=f;
    CHECK(failure.commitReturn());
    failure.step();
    failure.switchDevice(BusDevice,false);
    CHECK(failure.terminal() && !failure.read().engine.thrust && count(failure,"deboost-power-loss"));
    auto upset=f;
    CHECK(upset.commitReturn());
    upset.primary.att.q=upset.primary.att.q*Quaternion::about(X,.1);
    const double before=upset.stores[SM];
    upset.step();
    CHECK(upset.terminal() && count(upset,"deboost-pointing-loss") && before==upset.stores[SM]);
    auto automatic=toEntry(f,false);
    auto early=toEntry(f,true);
    CHECK(automatic.home.split>early.home.split);
    for (unsigned n:{2u,4u,8u}) {
        auto fine=f;
        fine.options.refinement=n;
        fine=toEntry(fine,false);
        const auto dr=(fine.primary.s.r-automatic.primary.s.r).length();
        const auto dv=(fine.primary.s.v-automatic.primary.s.v).length();
        std::printf("Entry at 1/%u step, difference %.8f m, %.10f m/s\n",n,dr,dv);
        CHECK(fine.home.entry==automatic.home.entry && fine.home.stop==automatic.home.stop);
        CHECK(fine.home.split==automatic.home.split);
        CHECK(std::abs(fine.steering.spent-automatic.steering.spent)<1.e-8);
        CHECK(std::abs(fine.home.crewKg-automatic.home.crewKg)<1.e-8);
        CHECK(dr<.001 && dv<1.e-6);
    }
}
