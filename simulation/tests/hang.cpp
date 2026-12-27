#include "sitara/rig.hpp"
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)
int main() {
    for (const double kg:{4800.,5000.,5700.}) for (unsigned count:{3u,2u}) {
        const auto location=geographic(16.*rad,70.*rad);
        const auto up=location.up;
        Rigid cm;
        cm.s.r=up*(data::radius+600.);
        cm.s.v=spin.cross(cm.s.r)-up*10.;
        cm.att.q=location.rotation();
        Rig rig;
        auto base=aggregate(inventory(),bit(CM));
        base.inertia=base.inertia*(kg/base.kg);
        base.kg=kg;
        for (unsigned i=0;i<count;i++) {
            const double az=tau*i/count;
            const auto spread=location.east*std::cos(az)+location.north*std::sin(az);
            const auto k=i+firstMain;
            rig.deploy(k,0,cm,base,spread);
            auto& c=rig.fabric[k];
            c.stretch=0;c.cut=ticks(7);c.full=ticks(13);c.phase=Opening::Full;c.fill=1.;
            auto& state=rig.nodes[k];
            state.r=cm.s.r+(up+.29*spread).unit()*35.+up*1.55;
            state.v=cm.s.v;
        }
        const auto mass=rig.retained(base);
        DescentAir air;
        air.wind=0.;
        for (Tick t=ticks(15);t<ticks(55);t++) {
            rig.advance(cm,mass,t,air,1);
            rig.inflate(cm,t+1);
            CHECK(std::isfinite(cm.s.r.length()) && std::abs(cm.att.q.norm2()-1.)<1.e-10);
        }
        rig.measure(cm,mass,ticks(55),air);
        const double height=cm.s.r.length()-data::radius;
        const double down=-cm.s.v.dot(cm.s.r.unit());
        const double tilt=std::acos(cm.att.q.apply(Z).dot(cm.s.r.unit()))/rad;
        double sum=0;
        for (unsigned i=0;i<count;i++) sum+=rig.fabric[firstMain+i].tension;
        const double effective=data::chute_cd[Mains]*pi*25.*25./4*count;
        const double terminal=std::sqrt(2.*kg*g0/(atmosphere(height).rho*(effective+8.)));
        std::printf("%.0f kg %u mains, %.1f m, %.4f m/s down vs %.4f ideal, tilt %.3f deg, total tension %.1f N, peak %.2f g\n",
            kg,count,height,down,terminal,tilt,sum,rig.peakG);
        CHECK(height>80 && height<300 && std::abs(down-terminal)<.18);
        CHECK(std::abs(tilt-27.)<2 && cm.att.q.apply(Y).dot(up)>0.);
        CHECK(sum>.88*kg*g0 && sum<1.08*kg*g0);
        CHECK((rig.nodes[firstMain].r-rig.nodes[firstMain+1].r).length()>16.);
    }
}
