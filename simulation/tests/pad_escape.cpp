#include "sitara/flight.hpp"
#include "sitara/arrival.hpp"
#include <cmath>
#include <iostream>
#include <cstdlib>
#include <string_view>
using namespace sitara;
#define CHECK(x) do { if (!(x)) { std::cerr<<__LINE__<<": "<<#x<<"\n";std::exit(1); } } while(0)

static void fixed(const Flight& f) {
    CHECK(f.plug==0 && !f.jetFlow(HS1) && !f.jetFlow(HS2));
    const auto axes=launchFrame(f.world());
    for(unsigned i=HS1;i<=SM;++i) {
        const auto& tr=f.detached[i];
        CHECK(tr.mass==data::dry[i]+inventory()[i] && f.stores[i]==inventory()[i]);
        auto v=axes.local(tr.body.s.r)-Z*(data::radius+data::deck);
        CHECK((v-station(i)).length()<1.e-6);
        CHECK((tr.body.s.v-spin.cross(tr.body.s.r)).length()<1.e-8);
    }
}

static Flight exercise() {
    Flight f;
    CHECK(f.escapeDrill(true) && f.board() && f.ready() && f.start());
    while(f.remaining>ticks(7)) f.step();
    CHECK(f.startEscape());
    return f;
}

static void failures() {
    auto cold=exercise();
    cold.options.thrustScale=0.;
    for (unsigned j=0;j<hz+1;++j) cold.step();
    CHECK(cold.terminal() && std::string_view(cold.cause)=="escape-no-lift");
    CHECK(cold.escape.departed<0 && cold.escape.moduleFree<0);
    fixed(cold);

    // Displace the carrier-relative stack while it still overlaps the
    // folded arrays, then independently perturb the shroud after split.
    auto wing=exercise();
    wing.step();
    wing.primary.s.r=wing.primary.s.r+wing.primary.att.q.apply(X)*.06;
    wing.step();
    CHECK(wing.terminal() && std::string_view(wing.cause)=="service-contact");
    auto shroud=exercise();
    while(shroud.phase==Phase::Escape && shroud.met()<40.) shroud.step();
    CHECK(shroud.phase==Phase::Reorient && shroud.escape.clear<0);
    auto& shell=shroud.detached[ES].body;
    shell.s.r=shell.s.r+shell.att.q.apply(X)*.42;
    shroud.step();
    CHECK(shroud.terminal() && std::string_view(shroud.cause)=="fairing-contact");
}

int main() {
    failures();
    Flight f;
    CHECK(!f.startEscape());
    CHECK(f.escapeDrill(true) && f.board() && f.ready() && f.start());
    while(f.remaining>ticks(7)+1) f.step();
    CHECK(!f.startEscape());
    f.step();
    CHECK(f.hold(true));
    const auto prior=f.primary;
    const auto m=f.bodyMass();
    CHECK(f.startEscape());
    CHECK(!f.held && f.phase==Phase::Escape && f.launched==f.tick);
    CHECK(f.attached==(bit(ES)|bit(CM)) && !f.startEscape());
    const auto displacement=f.bodyMass().centre-m.centre;
    CHECK((f.primary.s.r-prior.s.r-prior.att.q.apply(displacement)).length()<1e-7);
    CHECK((f.primary.s.v-prior.s.v-prior.att.q.apply(prior.att.rate.cross(displacement))).length()<1e-8);
    fixed(f);
    // No acceleration relative to the pad until thrust overcomes weight.
    CHECK(f.read().proper/g0>.99 && f.read().proper/g0<1.01);
    CHECK(f.rescue.assigned && !f.rescue.latest(f.tick).valid());
    const auto location=footpoint(f.rescue.ship.at(f.tick),0.);
    CHECK(location.chart.kind==SurfaceKind::Ocean && !location.chart.nearShore);
    CHECK(f.rescue.ship.speed(f.tick)==0.);
    while(f.met()<400. && f.phase!=Phase::Afloat && !f.terminal()) {
        f.step();
        fixed(f);
        CHECK(f.habitat.deployed==0.);
    }
    std::cout<<name(f.phase)<<" "<<f.cause<<" at "<<f.met()<<" s, total peak "<<f.maxG<<" g\n";
    for(const auto& e:f.events)
        std::cout<<seconds(e.tick-f.launched)<<" "<<e.key<<" "<<e.value<<"\n";
    for(std::string_view key:{"pad-abort","escape-ignition","escape-liftoff","service-clear","grids-open","pitch-ignition",
        "low-tail","high-tail","escape-release","shroud-clear","cover-mortars","drogue-mortars",
        "main-descent","splashdown","water-cutaway"}) {
        CHECK(std::count_if(f.events.begin(),f.events.end(),[&](const Event& e){return e.key==key;})==1);
    }
    CHECK(f.escape.moduleFree>f.escape.departed && f.escape.moduleFree<f.detached[ES].released);
    std::cout<<"Conservative minimum margins "<<f.escape.wingMargin<<" and "<<f.escape.crewMargin<<" m\n";
    CHECK(f.escape.wingMargin>.005 && f.escape.crewMargin>.1);
    CHECK(f.escape.deckTime>.005 && f.escape.deckTime<.010);
    CHECK(std::abs(f.stores[ES]-data::pitch_charge[1])<1.e-6);
    CHECK(f.phase==Phase::Afloat && f.attached==bit(CM));
    CHECK(f.rig.openCount()==0 && f.sea.hit.normalSpeed<data::impact_limit);
}
