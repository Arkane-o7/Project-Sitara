// Record line geometry on the daylight exercise and the inland negative control.
// SI units. The flight runs continuously, including all extraction substeps.
#include "../src/session.hpp"
#include "sitara/scalar.hpp"
#include "cluster_mesh.hpp"
#include <algorithm>
#include <charconv>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string_view>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

namespace {
void inspect(const Flight& f) {
    for (int low:{0,1}) {
        survey::Sheet mains[3];
        for (unsigned i=firstMain;i<coverNode;++i) if (f.rig.fabric[i].linked())
            mains[i-firstMain]=survey::sampleSheet(f,i,low);
        const auto axis=[&](unsigned i){return (f.rig.nodes[i].r-f.rig.anchor(i,f.primary).r).unit();};
        for (unsigned i=firstMain;i<coverNode;++i) if (f.rig.fabric[i].linked())
            for (unsigned j=i+1;j<coverNode;++j) if (f.rig.fabric[j].linked()) {
                const auto r=survey::test(mains[i-firstMain],mains[j-firstMain],(axis(j)-axis(i)).unit());
                std::fprintf(stderr,"age %5.2f %s %u-%u plane %.4f m crossing %d\n",
                    seconds(f.tick-f.rig.mains),low?"Low ":"High",i,j,r.margin,int(r.crosses));
            }
    }
}
void sample(const Flight& f) {
    const auto& b=f.primary;
    const auto& rig=f.rig;
    const auto up=b.s.r.unit();
    Vec3 centre{};
    Vec3 axes[3]{};
    unsigned n=0;
    double peak=0., tension=0.,fill=0.;
    for (unsigned i=firstMain;i<coverNode;++i) {
        const auto& c=rig.fabric[i];
        if (!c.linked()) continue;
        const auto axis=(rig.nodes[i].r-rig.anchor(i,b).r).unit();
        axes[n++]=axis;
        centre=centre+axis;
        peak=std::max(peak,c.peak);
        fill+=c.fill;
        tension+=c.tension;
    }
    CHECK(n>0 && centre.length()>0.);
    centre=centre.unit();
    double mean=0.,lo=180.,hi=0.,gap=1.e8;
    for (unsigned i=0;i<n;++i) {
        const auto angle=scalar::acos(std::clamp(axes[i].dot(centre),-1.,1.))*180./pi;
        mean+=angle/n;
        lo=std::min(lo,angle);
        hi=std::max(hi,angle);
    }
    // Centre distance less the projected radii. The surface is tested on the
    // actual domes separately. No spring force comes from this measurement.
    for (unsigned i=firstMain;i<coverNode;++i) if (rig.fabric[i].linked())
        for (unsigned j=i+1;j<coverNode;++j) if (rig.fabric[j].linked()) {
            const double d=.5*data::chute_size[Mains]*data::chord_ratio[Mains];
            const double spans=d*(std::sqrt(rig.fabric[i].fill)+std::sqrt(rig.fabric[j].fill));
            gap=std::min(gap,(rig.nodes[i].r-rig.nodes[j].r).length()-spans);
        }
    const double along=b.s.v.dot(up);
    const auto horizontal=(b.s.v-spin.cross(b.s.r)-up*along).length();
    CHECK(std::isfinite(mean+gap+tension+along+horizontal+fill));
    std::printf("%lld,%.3f,%.6f,%.6f,%.6f,%u,%.6f,%.6f,%.6f,%.6f,",
        static_cast<long long>(f.tick),seconds(f.tick-rig.mains),b.s.r.length()-data::radius,
        -along,horizontal,n,fill/n,mean,lo,hi);
    if (n>1) std::printf("%.6f",gap);
    std::printf(",%.6f,%.6f,%.6f,%.6f\n",tension,peak,rig.peakTension,rig.peakG);
}
}

int main(int argc,char** argv) {
    auto integer=[](std::string_view text) {
        int value=0;
        auto end=text.data()+text.size();
        const auto parsed=std::from_chars(text.data(),end,value);
        CHECK(parsed.ec==std::errc{} && parsed.ptr==end);
        return value;
    };
    const int fault=argc>1?integer(argv[1]):0;
    const int refinement=argc>2?integer(argv[2]):1;
    const std::string_view route=argc>3?argv[3]:"sample";
    const bool ocean=route!="inland";
    CHECK(argc<=4 && (route=="sample" || route=="sea" || route=="inland"));
    CHECK(fault>=-3 && fault<=6 && refinement>=1 && refinement<=4);
    si_session run(data::seed,1);
    auto& f=run.state.flight;
    auto command=[&](unsigned action,unsigned target,double value=0.,unsigned actor=SI_PILOT) {
        const auto id=static_cast<unsigned>(run.log.size()+1);
        CHECK(run.send({f.tick,f.tick,id,actor,target,action,value})==SI_OK);
    };
    auto advance=[&](Tick tick){CHECK(run.advance(tick,0)==tick);};
    if (ocean) command(SI_STATION,SI_RANGE,1.,SI_INSTRUCTOR);
    command(SI_BOARD,SI_CAPSULE);
    command(SI_READY,SI_CAPSULE);
    command(SI_COUNT,SI_RANGE);
    command(SI_RATE,SI_CLOCK,1000.);
    advance(176596);
    command(SI_RETURN,SI_CAPSULE,1.);
    advance(179233);
    advance(ocean?193041:180000);
    command(SI_RETURN,SI_CAPSULE,2.);
    advance(ocean?239938:226758);
    if (fault) command(SI_CANOPY_FAULT,SI_CAPSULE,fault,SI_INSTRUCTOR);
    advance(ocean?241390:228125);
    while (f.rig.pilots<0 && f.tick<241440) advance(f.tick+1);
    CHECK(f.rig.pilots==f.tick && f.rig.mains<0);
    // Only change the integration refinement for the extraction and mains.
    f.options.refinement=static_cast<unsigned>(refinement);
    std::puts("tick,age,height,down,horizontal,attached,area,mean,min,max,gap,load,peakMain,peakTotal,peakG");
    while (f.phase==Phase::Extraction || f.phase==Phase::Descent) {
        CHECK(f.tick<250000);
        advance(f.tick+1);
        if (f.rig.mains<0 || f.phase==Phase::Afloat || f.phase==Phase::Failed) continue;
        sample(f);
        const Tick age=f.tick-f.rig.mains;
        if (age==ticks(5.) || age==ticks(12.65) || age==ticks(15.) || age==ticks(35.)) inspect(f);
        if (route=="sample" && f.tick-f.rig.mains>=ticks(75.)) break;
    }
    CHECK(f.rig.mains>=0);
    std::fprintf(stderr,"end %lld %s %s normal %.6f side %.6f\n",static_cast<long long>(f.tick),
        name(f.phase),f.cause,f.sea.hit.normalSpeed,f.sea.hit.sideSpeed);
    if (route=="sample") CHECK(f.phase==Phase::Descent);
    else if (route=="inland") CHECK(f.phase==Phase::Failed && std::string_view(f.cause)=="land-impact");
    else if (fault<=0) CHECK(f.phase==Phase::Afloat);
    else CHECK(f.phase==Phase::Afloat || std::string_view(f.cause)=="hard-water-impact");
}
