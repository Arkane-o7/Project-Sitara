#include "sitara/flight.hpp"
#include <cstdio>
#include <cstdlib>
#include <string_view>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

static void denied(Flight f,int duration,std::string_view why,BurnAxis axis=BurnAxis::Tangent) {
    const auto mass=f.bodyMass().kg;
    const auto count=f.events.size();
    CHECK(name(f.previewManoeuvre(duration,axis).gate)==why && !f.fireManoeuvre(duration,axis));
    CHECK(f.events.size()==count && f.bodyMass().kg==mass && !f.read().engine.firing);
}

static void planeBurn(Flight f,int direction) {
    const auto normal=BurnAxis::Normal;
    const int length=direction*120;
    const double initial=f.sweep;
    CHECK(!f.point(Pointing::Shield));
    CHECK(f.point(direction>0?Pointing::Normal:Pointing::Antinormal));
    denied(f,length,"settle",normal);
    for (Tick n=ticks(200);n>0;--n) f.step();
    denied(f,-length,"point",normal);
    denied(f,length,"point");
    CHECK(f.previewManoeuvre(length,normal).ready());
    const auto pole=f.primary.s.r.cross(f.primary.s.v).unit();
    CHECK(f.primary.att.q.apply(Z).dot(pole)*direction>std::cos(.5*rad));
    auto low=f;
    low.stores[SM]=120.;
    denied(low,length,"reserve",normal);
    auto booked=f;
    CHECK(booked.chooseWindow(true));
    denied(booked,length,"return",normal);
    CHECK(f.fireManoeuvre(length,normal));
    CHECK(!f.armReturn() && !f.chooseWindow(true) && !f.point(Pointing::Track));
    auto lost=f;
    lost.primary.att.q=Quaternion::about(X,.1)*lost.primary.att.q;
    lost.step();
    CHECK(std::string_view(lost.manoeuvre.reason)=="alignment" && !lost.read().engine.firing);
    while (f.manoeuvre.running()) f.step();
    const auto& m=f.manoeuvre;
    CHECK(m.stop==m.start+ticks(120) && m.jetKg>0 && m.mainKg>0 && f.sweep==initial);
    CHECK(m.actualPlane.tilt>.24*rad && m.actualPlane.tilt<.26*rad);
    CHECK((m.achieved.inclination-m.actualPlane.coast)*direction>.2*rad);
    // Return must reacquire retrograde before deboost. The original
    // qualification and the finished plane-change result stay intact.
    const auto frozen=m.actualPlane.tilt;
    CHECK(f.armReturn() && !f.canCommit());
    for (Tick n=ticks(200);n>0 && !f.canCommit();--n) f.step();
    CHECK(f.canCommit() && f.commitReturn());
    while (f.phase==Phase::Deboost) f.step();
    CHECK(f.phase==Phase::Return && f.read().orbit.periapsis<=data::return_floor);
    CHECK(f.stores[SM]>data::return_margin && f.manoeuvre.actualPlane.tilt==frozen);
    std::printf("Plane %d tilt %.5f deg. Deboost %.5f m/s. Remaining service %.4f kg.\n",
        direction,frozen/rad,f.home.dv,f.stores[SM]);
}

int main() {
    Flight f;
    denied(f,60,"invalid");
    CHECK(f.board() && f.ready() && f.start());
    while (f.phase!=Phase::Orbit && !f.terminal()) f.step();
    CHECK(f.phase==Phase::Orbit && f.sweep>=tau);
    const auto qualified=f.sweep;
    for (int sign:{-1,1}) planeBurn(f,sign);
    denied(f,-60,"point");
    CHECK(f.point(Pointing::Track));
    denied(f,60,"settle");
    for (Tick n=ticks(200);n>0;--n) f.step();
    CHECK(f.previewManoeuvre(60).ready());
    denied(f,-60,"point");
    auto low=f;
    low.stores[SM]=120.;
    denied(low,60,"reserve");
    low=f;
    low.stores[CM]=0;
    denied(low,60,"reserve");
    low=f;
    low.switchDevice(BusDevice,false);
    denied(low,60,"power");

    // Set up ideal circular states around each exercise guard. The live
    // flight below uses the actual insertion, vehicle and attitude dynamics.
    for (const int sign:{-1,1}) {
        auto edge=f;
        double height=sign<0?ManoeuvrePlan::lowest+20000.:ManoeuvrePlan::highest-20000.;
        double r=data::radius+height;
        edge.primary.s={{r,0,0},{0,std::sqrt(data::mu/r),0}};
        denied(edge,sign*120,"envelope");
    }
    auto booked=f;
    CHECK(booked.chooseWindow(true));
    denied(booked,60,"return");

    const auto plan=f.previewManoeuvre(60);
    CHECK(f.fireManoeuvre(60));
    CHECK(!f.armReturn() && !f.chooseWindow(true) && !f.point(Pointing::Retro));
    auto lost=f;
    lost.primary.att.q=Quaternion::about(X,.1)*lost.primary.att.q;
    lost.step();
    CHECK(std::string_view(lost.manoeuvre.reason)=="alignment" && !lost.read().engine.firing);
    while (f.manoeuvre.running()) f.step();
    const auto delta=(f.primary.s.r-plan.cutoff.r).length();
    CHECK(delta<5 && f.sweep==qualified && f.manoeuvre.jetKg>0);
    CHECK(f.home.mainKg==0 && f.home.dv==0);
    const auto first=f.manoeuvre;
    CHECK(f.point(Pointing::Retro));
    for (Tick n=ticks(200);n>0;--n) f.step();
    CHECK(f.fireManoeuvre(-30));
    CHECK(f.manoeuvre.mainKg==0 && f.manoeuvre.dv==0 && f.manoeuvre.start>first.stop);
    while (f.manoeuvre.running()) f.step();
    CHECK(f.armReturn() && f.canCommit());
    const auto second=f.manoeuvre;
    CHECK(f.commitReturn());
    while (f.phase==Phase::Deboost) f.step();
    CHECK(f.phase==Phase::Return && f.read().orbit.periapsis<=data::return_floor);
    CHECK(f.manoeuvre.dv==second.dv && f.home.dv>0 && f.stores[SM]>data::return_margin);
    std::printf("Two burns %.5f and %.5f m/s. Deboost %.5f m/s. Remaining service %.4f kg.\n",
        first.dv,second.dv,f.home.dv,f.stores[SM]);
}
