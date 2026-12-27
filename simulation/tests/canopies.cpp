#include "sitara/flight.hpp"
#include <cmath>
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)
static Flight initial() {
    Flight f;
    CHECK(f.board() && f.ready() && f.start());
    while (!f.terminal() && f.tick<176596) f.step();
    CHECK(f.armReturn());
    while (!f.terminal() && f.tick<180000) f.step();
    CHECK(f.commitReturn());
    while (!f.terminal() && f.tick<230000 && f.phase!=Phase::Cover) f.step();
    CHECK(f.phase==Phase::Cover);
    return f;
}
static void descend(Flight& f,bool detail) {
    auto& path=f.rig;
    const auto start=f.tick;
    auto events=f.events.size();
    const double initial=data::dry[CM]+f.stores[CM];
    while (!f.terminal() && f.tick<start+ticks(540.) && f.approachHeight()>1.) {
        if(f.approachHeight()>4.) f.step();
        else {
            // Continue the suspension-only check to one metre above local
            // terrain for both refinements. The complete Flight strikes
            // land earlier. tests/touchdown.cpp checks the actual collision.
            CHECK(f.phase==Phase::Descent && f.rig.openCount()==3);
            f.rig.advance(f.primary,f.bodyMass(),f.tick,f.descentAir(),f.options.refinement);
            ++f.tick;
            f.rig.measure(f.primary,f.bodyMass(),f.tick,f.descentAir());
        }
        auto read=f.read();
        double total=read.mass.kg;
        for (unsigned i=0;i<path.nodes.size();++i) if (path.active(i)) {
            CHECK(std::isfinite(path.nodes[i].v.length()));
            total+=path.weight(i);
        }
        CHECK(std::abs(total-initial)<1.e-8);
        CHECK(read.mass.inertia.x>0 && std::isfinite(read.proper));
        CHECK(std::abs(f.primary.att.q.norm2()-1)<1.e-10);
        if (detail && (events<f.events.size() || (f.tick-start)%ticks(30)==0)) {
            std::printf("%7.2fs %s %7.1f m %5.1f m/s %5.2fg %5.1f° ",seconds(f.tick-start),name(f.phase),
                read.height,read.relative.length(),read.proper/g0,90.-read.elevation/rad);
            while (events<f.events.size()) {
                auto e=f.events[events++];
                std::printf("%s %.1f ",e.key,e.value);
            }
            std::puts("");
        }
    }
    const auto r=f.read();
    std::printf("Tick %lld, %.2f m above datum, %.4f m/s down, %.2f deg. Peak %.3fg at %.1f kN. Flight %.2f s. Peak lines (kN)",
        (long long)f.tick,r.height,-r.radial,90.-r.elevation/rad,path.peakG,path.peakTension*.001,seconds(f.tick-start));
    for (const auto& c:path.fabric) std::printf(" %.1f",c.peak*.001);
    std::puts("");
    CHECK(!f.terminal() && f.approachHeight()<=1. && f.approachHeight()>0. && f.phase==Phase::Descent);
    CHECK(path.cover>start && path.cover<path.fabric[2].fired);
    CHECK(path.cover-start<=ticks(.35));
    CHECK(path.fabric[2].full>path.cover && path.fabric[2].released>path.fabric[2].full);
    CHECK(path.fabric[2].released==path.fabric[4].fired);
    for (unsigned i=0;i<10;++i) {
        const auto& c=path.fabric[i];
        CHECK(c.fired>=0 && c.stretch>c.fired && c.peak>0.);
        if (i>=4 && i<7) CHECK(c.released>=path.fabric[i+3].stretch);
        if (i>=7) CHECK(c.cut>c.stretch && c.full>c.cut && c.linked());
    }
    CHECK(r.radial< -8. && r.radial> -9. && std::abs(90.-r.elevation/rad-27.)<3.);
    CHECK(path.peakG<8.);
    const auto& p=f.home.plan.arrival;
    const auto here=footpoint(f.primary.s.r,f.world());
    const double miss=data::radius*std::hypot(here.lat-p.site.lat,
        std::remainder(here.lon-p.site.lon,tau)*std::cos(here.lat));
    const double delta=seconds(f.tick-f.home.start)-f.home.plan.flight-p.duration;
    std::printf("Projected %.4f %.4f. Actual %.4f %.4f. Launch-relative miss %.1f m, %.2f s, %.2f m/s\n",
        p.site.lat/rad,p.site.lon/rad,here.lat/rad,here.lon/rad,miss,delta,-r.radial-p.down);
    CHECK(std::abs(here.level-345.986)<.50 && std::abs(here.level-p.site.level)<30.);
    CHECK(p.site.chart.kind==SurfaceKind::Land && !p.site.chart.nearShore);
    CHECK(here.chart.kind==p.site.chart.kind);
    CHECK(miss<3000. && std::abs(delta)<8. && std::abs(-r.radial-p.down)<.35);
    CHECK(std::abs(seconds(f.rig.start-f.home.entry)-p.cover)<4.);
}

int main(int argc,char**) {
    auto f=initial();
    auto twice=f;
    descend(f,true);
    if (argc>1) return 0;
    twice.options.refinement=2;
    descend(twice,false);
    const auto miss=(twice.primary.s.r-f.primary.s.r).length();
    std::printf("Half step separation at one metre %.3f m, %.3f s, peak difference %.4f g\n",
        miss,seconds(twice.tick-f.tick),twice.rig.peakG-f.rig.peakG);
    const auto a=f.primary.s.r,b=twice.primary.s.r;
    const auto fixed=Quaternion::about(Z,spin.z*seconds(f.tick-twice.tick)).apply(b);
    CHECK((a-fixed).length()<10. && std::abs(twice.tick-f.tick)<ticks(1));
    CHECK(std::abs(twice.rig.peakG-f.rig.peakG)<.25);
}
