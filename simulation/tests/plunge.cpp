#include "sitara/sea.hpp"
#include "sitara/rig.hpp"
#include <cmath>
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

struct Result {
    double peak{},angle{},level{},turn{},volume{},bags{},speed{};
};

static Result wet(double tilt,double speed,int cycles,unsigned refinement=1,
                  unsigned sectors=24,unsigned banks=0,double swell=0,double phase=0) {
    const Vec3 origin=Y*data::radius;
    SeaPatch patch;
    patch.setOrigin(origin,0);
    patch.swell=swell;
    patch.current={};
    patch.phase=phase;
    Rig discharged;
    discharged.cover=0;
    for(auto& c:discharged.fabric) c.fired=c.released=0;
    const auto m=discharged.retained(aggregate(inventory(),bit(CM)));
    CHECK(std::abs(m.centre.z-37.876125)<.001 && m.kg==4702.);
    const auto q=geographic(0,pi/2).rotation()*Quaternion::about(X,tilt*rad);
    Rigid body{{origin,spin.cross(origin)-Y*speed},{q,q.back(spin)}};
    const auto start=hullContact(body,m,patch.sample(origin,0));
    body.s.r=origin-Y*start.gap;
    body.s.v=spin.cross(body.s.r)-Y*speed;
    const auto input=hullContact(body,m,patch.sample(body.s.r,0));
    CHECK(std::abs(input.gap)<1.e-6);
    double peak=0.,maxTilt=0.;
    Fills fills{};
    Immersion end;
    for(int i=0;i<cycles;++i) {
        const double time=seconds(i);
        for(unsigned id=0;id<fills.size();++id)
            if(banks&(1u<<(id/3))) fills[id]=std::clamp((time-1.)/data::float_seconds[id/3],0.,1.);
        end=advanceWater(body,m,patch,fills,time,dt,time,{},0.,data::j2,refinement,sectors);
        CHECK(std::isfinite(body.s.r.length()) && std::abs(body.att.q.norm2()-1.)<1.e-9);
        peak=std::max(peak,end.peakG);
        maxTilt=std::max(maxTilt,end.tilt/rad);
    }
    const auto velocity=body.s.v-spin.cross(body.s.r);
    std::printf("%5.1f° %.1f m/s %.1f s   %.3fg max attitude %.2f° final %.2f°  h %.3f m  V %.3f+%.3f m3   v %.4f m/s\n",
        tilt,speed,seconds(cycles),peak,maxTilt,end.tilt/rad,end.wave.clearance,
        end.hydro.volume,end.hydro.bags,velocity.length());
    return {peak,end.tilt/rad,end.wave.clearance,maxTilt,end.hydro.volume,end.hydro.bags,velocity.length()};
}

static void inversion(unsigned bank) {
    const auto jammed=wet(172.,.01,1100,1,24,0);
    CHECK(jammed.angle>100. && jammed.bags==0.);
    for(unsigned pattern=1;pattern<4;++pattern) {
        const auto raised=wet(172.,.01,1100,1,24,pattern);
        CHECK(raised.angle<6. && raised.speed<.1);
    }
    const auto rough=wet(168.,.01,900,1,24,bank,1.,1.2);
    CHECK(rough.angle<15.);
}

int main(int argc,char**) {
    if(argc>1) {inversion(2);return 0;}
    const auto straight=wet(0.,9.1,100);
    const auto normal=wet(27.,9.1,100);
    const auto tilted=wet(39.,9.1,100);
    CHECK(straight.peak>normal.peak && normal.peak>tilted.peak && tilted.peak>1.);
    const auto gravity=wet(0.,8.56,700);
    CHECK(gravity.angle<.5 && gravity.speed<.12);
    CHECK(std::abs(gravity.volume*data::salt_water-4702.)<175.);
    const auto refine=wet(27.,9.1,100,2,48);
    CHECK(std::abs(refine.peak-normal.peak)<.1*normal.peak);
    CHECK(std::abs(refine.angle-normal.angle)<4.);
    const auto low=wet(27.,6.,100);
    CHECK(low.peak<normal.peak);
    return 0;
}
