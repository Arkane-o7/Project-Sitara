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
    // The booster line and rail axis run northeast. Measure both
    // components in geographic ENU independently of the pad transform.
    const auto at=axes.local(f.detached[HS1].body.att.q.apply(X));
    CHECK(std::abs(at.x-std::sqrt(.5))<1.e-10 && std::abs(at.y-std::sqrt(.5))<1.e-10);
    CHECK(std::abs(at.z)<1.e-10);
    for(unsigned i=HS1;i<=SM;++i) {
        const auto& tr=f.detached[i];
        CHECK(tr.mass==data::dry[i]+inventory()[i] && f.stores[i]==inventory()[i]);
        auto v=axes.local(tr.body.s.r)-Z*(data::radius+data::deck);
        const auto p=station(i);
        const Vec3 expected{(p.x-p.y)*std::sqrt(.5),(p.x+p.y)*std::sqrt(.5),p.z};
        CHECK((v-expected).length()<1.e-6);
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

// Compare each pair of 20 Hz samples in the fixed deck frame. Inflate
// the swept chord by the deployed radius or body extent. Use a wide
// column around each tapered lattice, plus the perimeter conductors.
// This bounds these flights, not contact forces or the real surveyed site.
struct Enclosure {
    Vec3 lo{1e10,1e10,1e10}, hi{-1e10,-1e10,-1e10};
    void include(Vec3 v,double r) {
        lo={std::min(lo.x,v.x-r),std::min(lo.y,v.y-r),std::min(lo.z,v.z-r)};
        hi={std::max(hi.x,v.x+r),std::max(hi.y,v.y+r),std::max(hi.z,v.z+r)};
    }
    double gap(Vec3 a,Vec3 b) const {
        return Vec3{std::max({a.x-hi.x,lo.x-b.x,0.}),std::max({a.y-hi.y,lo.y-b.y,0.}),
                    std::max({a.z-hi.z,lo.z-b.z,0.})}.length();
    }
    double nearest() const {
        double d=1.e8;
        for(double x:{-46.,46.}) {
            for(double y:{-49.,69.}) d=std::min(d,gap({x-11,y-11,-9},{x+11,y+11,126}));
            d=std::min(d,gap({x-1,-50,110},{x+1,70,126}));
        }
        for(double y:{-49.,69.}) d=std::min(d,gap({-47,y-1,110},{47,y+1,126}));
        return d;
    }
};

static void checkPerimeter(bool offshore) {
    Flight f;
    if(offshore) CHECK(f.escapeDrill(true));
    CHECK(f.board() && f.ready() && f.start());
    while(f.remaining>ticks(7)) f.step();
    CHECK(f.startEscape());
    std::array<Enclosure,12> last{};
    double minimum=1.e8, descent=1.e8;
    unsigned seen=0;
    while(true) {
        const auto axes=launchFrame(f.world());
        const auto relative=[&](Vec3 r) {
            const auto v=axes.local(r)-Z*(data::radius+data::deck);
            return Vec3{(v.x+v.y)*std::sqrt(.5),(v.y-v.x)*std::sqrt(.5),v.z};
        };
        const auto measure=[&](unsigned i,Enclosure box) {
            auto swept=box;
            if(last[i].hi.z>-1.e9) {
                swept.include(last[i].lo,0.);
                swept.include(last[i].hi,0.);
            }
            last[i]=box;
            const auto d=swept.nearest();
            minimum=std::min(minimum,d);
            if(f.rig.start>=0) descent=std::min(descent,d);
            seen|=1u<<i;
        };
        Enclosure cm;
        cm.include(relative(f.primary.s.r),f.phase==Phase::Escape?22.:3.);
        measure(11,cm);
        for(unsigned i=0;i<=coverNode;++i) {
            if(!f.rig.active(i)) continue;
            Enclosure sheet;
            const auto extent=i==coverNode?3.:1.+.5*data::chute_size[canopyGroup(i)];
            sheet.include(relative(f.rig.nodes[i].r),extent);
            if(i<coverNode && f.rig.fabric[i].linked())
                sheet.include(relative(f.rig.anchor(i,f.primary).r),1.);
            measure(i,sheet);
        }
        if(f.terminal() || f.phase==Phase::Afloat || f.met()>350.) break;
        f.step();
    }
    std::cout<<(offshore?"Offshore":"Inland")<<" LPS envelope margins in m "<<minimum<<", descent "<<descent
             <<", tick "<<f.tick<<"\n";
    CHECK(seen==4095 && minimum>1. && descent>1.);
    if(offshore) CHECK(f.phase==Phase::Afloat);
    else CHECK(f.terminal() && std::string_view(f.cause)=="land-impact");
}

int main() {
    checkPerimeter(false);
    checkPerimeter(true);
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
