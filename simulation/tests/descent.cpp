#include "sitara/flight.hpp"
#include <cstdio>
#include <cstdlib>
#include <cstring>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)
static Flight reference() {
    Flight f;
    CHECK(f.board() && f.ready() && f.start());
    while (!f.terminal() && f.tick<176596) f.step();
    CHECK(f.armReturn());
    while (!f.terminal() && f.tick<180000) f.step();
    CHECK(f.commitReturn());
    while (!f.terminal() && f.tick<220000 && f.phase!=Phase::Entry) f.step();
    CHECK(f.phase==Phase::Entry);
    return f;
}

static void descend(Flight& f,bool detail=false) {
    const auto start=f.home.entry;
    const double init=f.stores[CM]+f.home.crewKg;
    while (!f.terminal() && f.tick<start+ticks(1300) && f.primary.s.r.length()>data::radius+7000.) {
        const auto last=f.entry.shield.load;
        f.step();
        CHECK(f.entry.shield.load>=last && f.entry.shield.skin>0.);
        CHECK(std::abs(f.stores[CM]+f.home.crewKg-init)<1.e-8);
        CHECK(std::abs(f.primary.att.q.norm2()-1)<1.e-10);
        if (f.entry.blackout) CHECK(!f.radioLive() && f.habitat.radioLive());
        if (detail && (f.tick-start)%ticks(30)==0) {
            const auto r=f.read();
            std::printf("%5.0fs %6.2f km  %6.1f m/s %5.2fg  %5.2f kPa  %6.1f kW/m2  %5.1f MJ/m2 %5.1f K  a %5.2f slew %5.2f  %s  %.2f kg\n",
                seconds(f.tick-start),r.height*.001,r.relative.length(),r.proper/g0,r.pressure*.001,
                f.entry.loads.heat*.001,f.entry.shield.load*1.e-6,f.entry.shield.skin,
                f.entry.loads.alpha/rad,f.primary.att.rate.length()/rad,f.entry.blackout?"loss":"live",f.stores[CM]);
        }
    }
    const auto r=f.read();
    std::printf("%s t=%lld %+6.2f s after split, %.2f m, %.2f m/s, Mach %.3f. Peak flux %.3f kW/m2, load %.3f MJ/m2, surface %.2f K, %.3f g, %.2f kPa, radio loss %.2f s. Jets %.4f kg\n",
        f.cause,(long long)f.tick,seconds(f.tick-f.home.split),r.height,r.relative.length(),r.mach,
        f.entry.maxFlux*.001,f.entry.shield.load*1.e-6,f.entry.maxSkin,f.entry.maxG,f.entry.maxQ*.001,
        seconds(f.entry.lostTicks),f.home.crewKg);
}
static void landing(const Flight& initial) {
    auto damaged=initial;
    damaged.entry.shield.fraction=.05;
    CHECK(!predictTouchdown(damaged,0.).valid());
    damaged.entry.shield.fraction=.90;
    CHECK(predictTouchdown(damaged,0.).valid());
    auto lost=initial;
    lost.habitat.powered=false;
    CHECK(!predictTouchdown(lost,0.).valid());
    lost=initial;
    lost.rig.fault=8;
    CHECK(!predictTouchdown(lost,.2).valid());
    CHECK(!predictTouchdown(initial,91.*rad).valid());
    for(double scale:{.75,1.,1.25}) {
        auto flight=initial;
        flight.options.atmosphere*=scale;
        flight.options.wind*=scale;
        const double request=scale==1.?0.:(scale>1.?30.:-30.)*rad;
        const auto predicted=predictTouchdown(flight,request);
        CHECK(predicted.valid() && flight.tick==initial.tick && flight.events.size()==initial.events.size());
        CHECK(flight.entry.bank==0. && flight.stores[CM]==initial.stores[CM]);
        flight.entry.bank=request;
        while(!flight.terminal() && flight.sea.touch<0 && flight.tick-initial.tick<ticks(1300)) flight.step();
        CHECK(flight.sea.touch>=0 && flight.sea.site.chart.kind==predicted.site.chart.kind);
        const auto observed=geographic(flight.sea.site.lat,flight.sea.site.lon).up;
        const auto estimate=geographic(predicted.site.lat,predicted.site.lon).up;
        const auto miss=data::radius*(observed-estimate).length();
        const auto difference=flight.sea.when-initial.world()-predicted.duration;
        std::printf("Entry air and wind x%.2f, predicted contact error %.2f m %+.2f s\n",scale,miss,difference);
        CHECK(miss<3000. && std::abs(difference)<8.);
    }
}

static void variants(const Flight& initial) {
    const auto side=initial.primary.s.r.cross(initial.primary.s.v).unit();
    auto cross=[&](const Flight& f){return side.dot(f.primary.s.r)*.001;};
    double left=0.,right=0.,level=0.,total=0.,peak=0.;
    for (double angle:{-60.,-30.,0.,30.,45.,60.,75.,90.}) {
        auto f=initial;
        f.entry.bank=angle*rad;
        descend(f);
        CHECK(!f.terminal() && f.read().height<7000.);
        std::printf("Bank %+.1f deg, cross-plane %+.1f km\n",angle,cross(f));
        if (angle==-60.) left=cross(f);
        if (angle==0.) {level=cross(f);total=f.entry.shield.load;peak=f.entry.maxG;}
        if (angle==60.) right=cross(f);
        if (angle==90.) CHECK(f.entry.maxG>peak && f.entry.shield.load<total);
    }
    CHECK(left+25.<level && level+25.<right);
    for (double factor:{.75,1.25}) {
        auto air=initial,area=initial;
        air.options.atmosphere*=factor;
        area.options.dragScale*=factor;
        descend(air);
        descend(area);
        CHECK(!air.terminal() && !area.terminal());
        CHECK(air.read().height<7000. && area.read().height<7000.);
        CHECK((factor-1.)*(total-area.entry.shield.load)>0.);
        CHECK(std::abs(air.read().relative.length()-area.read().relative.length())<1.);
        CHECK(std::abs(air.entry.maxFlux-area.entry.maxFlux)>10000.);
    }
}
int main(int argc,char**) {
    const auto initial=reference();
    if (argc>1) {variants(initial);landing(initial);return 0;}
    auto f=initial;
    descend(f,true);
    CHECK(!f.terminal() && f.read().height<=7000.);
    CHECK(f.entry.maxG>2 && f.entry.maxG<12 && f.entry.maxFlux>150000);
    CHECK(f.entry.maxSkin>800 && f.entry.shield.skin<f.entry.maxSkin);
    CHECK(f.entry.shield.left()>0 && f.entry.shield.left()<.9);
    CHECK(f.entry.lostTicks>ticks(30.) && !f.entry.blackout && f.radioLive());
    CHECK(f.entry.loss>f.home.entry && f.entry.clear==f.entry.loss+f.entry.lostTicks);
    CHECK(f.home.crewKg>=initial.home.crewKg && f.stores[CM]>0.);
    auto damaged=initial;
    damaged.entry.shield.fraction=.05;
    descend(damaged);
    CHECK(damaged.terminal() && !std::strcmp(damaged.cause,"shield-breach"));
    auto twice=initial;
    twice.options.refinement=2;
    descend(twice);
    const auto miss=(twice.primary.s.r-f.primary.s.r).length();
    std::printf("Half-step difference %.3f m, %.3f s, %.4f g, %.5f MJ/m2\n",miss,
        seconds(twice.tick-f.tick),twice.entry.maxG-f.entry.maxG,(twice.entry.shield.load-f.entry.shield.load)*1e-6);
    CHECK(!twice.terminal() && miss<100 && std::abs(twice.tick-f.tick)<ticks(.5));
    CHECK(std::abs(twice.entry.maxG-f.entry.maxG)<.01);
    CHECK(std::abs(twice.entry.shield.load-f.entry.shield.load)<.001*f.entry.shield.load);
}
