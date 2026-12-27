#include "sitara/flight.hpp"
#include <cstdio>
#include <cstdlib>
#include <cstring>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)
static Flight atGate() {
    Flight f;
    CHECK(!f.deployBackup(1) && !f.canopyFault(8));
    CHECK(f.board() && f.ready() && f.start());
    while (!f.terminal() && f.tick<176596) f.step();
    CHECK(f.armReturn());
    while (!f.terminal() && f.tick<180000) f.step();
    CHECK(f.commitReturn());
    while (!f.terminal() && f.tick<226758) f.step();
    CHECK(f.phase==Phase::Entry && f.canDeploy(1) && !f.canDeploy(2));
    return f;
}
struct Land {double vertical,peak,drift,time,drogue;};
static Land drop(Flight f,int damage,double speedScale=1.,double breeze=3.) {
    if (damage) {
        CHECK(f.canopyFault(damage));
        CHECK(!f.canopyFault(damage));
    }
    f.options.wind=breeze;
    f.primary.s.v=f.primary.s.v+f.read().relative*(speedScale-1.);
    const auto start=f.tick;
    const auto r0=f.primary.s.r;
    const double v=f.read().relative.length();
    const auto east=Z.cross(r0).unit();
    const auto mass=f.bodyMass().kg;
    bool delayed=false,stillReefed=false;
    while (!f.terminal() && f.tick-start<ticks(520) && f.approachHeight()>10.) {
        if (damage==8 && !delayed && f.primary.s.r.length()<data::radius+5500.) {
            CHECK(f.phase==Phase::Entry && f.rig.start==-1 && f.deployBackup(1));
            CHECK(!f.deployBackup(1));
            delayed=true;
        }
        f.step();
        if (damage==-3 && f.rig.fabric[7].cut>=0 && f.rig.fabric[9].phase==Opening::Reefed) stillReefed=true;
        auto balance=f.bodyMass().kg;
        for (unsigned i=0;i<f.rig.nodes.size();++i) if (f.rig.active(i)) {
            CHECK(std::isfinite(f.rig.nodes[i].r.length()));
            balance+=f.rig.weight(i);
        }
        CHECK(std::abs(balance+f.home.crewKg-50.-data::dry[CM])<1e-8);
    }
    const auto r=f.read();
    const auto time=seconds(f.tick-start);
    const auto fixed=Quaternion::about(Z,-spin.z*time).apply(f.primary.s.r);
    const double dx=(fixed-r0).dot(east);
    std::printf("fault %d %.1f kg at %.2f m/s. After %.2f s, %.2f m alt, %.3f m/s down, east %.2f m, peak %.3f g. %s\n",
        damage,mass,v,time,r.height,-r.radial,dx,f.rig.peakG,name(f.phase));
    CHECK(!f.terminal() && f.approachHeight()<=10. && f.approachHeight()>1. && f.phase==Phase::Descent);
    CHECK(f.rig.peakG>1 && f.rig.peakG<10.);
    if (damage==-3) {
        CHECK(stillReefed && f.rig.fabric[9].cut-f.rig.fabric[9].stretch==ticks(13));
        CHECK(f.rig.fabric[9].full>=0 && f.rig.fabric[9].peak>0.);
    }
    if (damage==8) CHECK(delayed && f.rig.start>start+ticks(5));
    const double drogue=std::max(f.rig.fabric[2].peak,f.rig.fabric[3].peak);
    std::printf("Peak individual drogue %.1f kN\n",drogue*.001);
    return {-r.radial,f.rig.peakG,dx,time,drogue};
}
int main(int argc,char** argv) {
    auto f=atGate();
    if (argc==1 || !std::strcmp(argv[1],"fault")) {
        const auto nominal=drop(f,0);
        const auto two=drop(f,4);
        const auto one=drop(f,6);
        CHECK(nominal.vertical>8. && nominal.vertical<9.);
        CHECK(two.vertical>10. && two.vertical<11. && two.time<nominal.time);
        CHECK(one.vertical>14. && one.time<two.time);
        drop(f,-3);
        drop(f,8);
    }
    if (argc==1 || !std::strcmp(argv[1],"air")) {
        const auto fast=drop(f,0,1.155);
        const auto slow=drop(f,0,.894);
        // Faster approach should load the drogues more. The overall peak
        // can be much later as the mains come taut at a common speed.
        CHECK(std::abs(fast.vertical-slow.vertical)<.1 && fast.drogue>1.1*slow.drogue);
        CHECK(std::abs(fast.peak-slow.peak)<.1);
        const auto calm=drop(f,0,1.,0.);
        const auto wind=drop(f,0,1.,9.);
        CHECK(calm.drift-wind.drift>1300.);
    }
}
