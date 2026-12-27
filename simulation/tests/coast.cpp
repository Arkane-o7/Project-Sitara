#include "sitara/flight.hpp"
#include <cstdio>
#include <cstdlib>
#include <cstring>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

int main(int argc,char**) {
    Flight base;
    CHECK(base.board() && base.ready() && base.start());
    while (base.tick<178000 && !base.terminal()) base.step();
    CHECK(base.phase==Phase::Orbit);
    auto fine=base, low=base, high=base, spherical=base;
    fine.options.refinement=2;
    low.options.atmosphere*=.5;
    high.options.atmosphere*=2;
    spherical.options.j2=0.;
    double maxR=0,maxV=0,lightError=0,chargeError=0,minCharge=1,maxEnergy=0;
    double lo=1.e6,hi=0;
    const auto through=base.tick+ticks(3*86400);
    while (base.tick<through) {
        base.step(); fine.step();
        if (argc>1) { low.step(); high.step(); spherical.step(); }
        CHECK(base.tick==fine.tick && !base.terminal() && !fine.terminal());
        CHECK(base.habitat.warnings==0 && fine.habitat.warnings==0);
        CHECK(std::abs(base.primary.att.q.norm2()-1.)<1.e-8);
        CHECK(std::abs(fine.primary.att.q.norm2()-1.)<1.e-8);
        maxR=std::max(maxR,(base.primary.s.r-fine.primary.s.r).length());
        maxV=std::max(maxV,(base.primary.s.v-fine.primary.s.v).length());
        minCharge=std::min(minCharge,base.habitat.charge());
        maxEnergy=std::max(maxEnergy,std::abs(base.habitat.energyResidual()));
        lightError=std::max(lightError,std::abs(base.habitat.light-fine.habitat.light));
        chargeError=std::max(chargeError,std::abs(base.habitat.charge()-fine.habitat.charge()));
        const auto e=elements(base.primary.s,data::mu,data::radius);
        lo=std::min(lo,e.periapsis);
        hi=std::max(hi,e.apoapsis);
        CHECK(inBand(e));
    }
    std::printf("72 h, 20/40 Hz physics, 20 Hz systems. %.9f m %.12f m/s, light %.8f charge %.8f energy %.10f J\n",
                maxR,maxV,lightError,chargeError,maxEnergy);
    std::printf("Every tick apsides %.3f..%.3f m min charge %.6f events %zu\n",lo,hi,minCharge,base.events.size());
    CHECK(maxR<=5 && maxV<=.01 && lightError<=.001 && chargeError<=.0001 && maxEnergy<.1);
    CHECK(base.events.size()==fine.events.size());
    for (unsigned i=0;i<fine.events.size();++i) {
        const auto& a=base.events[i];
        const auto& b=fine.events[i];
        CHECK(std::abs(a.tick-b.tick)<=1 && a.parts==b.parts && !std::strcmp(a.key,b.key));
    }
    if (argc>1) {
        for (auto* sample:{&low,&high,&spherical}) {
            CHECK(sample->tick==through);
            std::printf("Atmosphere %.1fx J2 %.9f. Offset %.3f m, speed difference %.5f m/s, charge %.4f\n",
                        sample->options.atmosphere,sample->options.j2,(sample->primary.s.r-base.primary.s.r).length(),
                        sample->primary.s.v.length()-base.primary.s.v.length(),sample->habitat.charge());
        }
        CHECK(high.read().orbit.energy<base.read().orbit.energy && base.read().orbit.energy<low.read().orbit.energy);
    }
}
