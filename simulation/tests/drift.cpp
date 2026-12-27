// Optional sensitivity study. This is intentionally separate from the real
// 20 Hz coast acceptance test. Coarse spin steps are not an acceleration mode.
#include "sitara/flight.hpp"
#include <cstdio>
#include <cstdlib>

using namespace sitara;
struct Summary {
    double low{1},watts{},light{};
    Quaternion q;
};

Summary explore(const Flight& start,bool tides,double step) {
    auto h=start.habitat;
    auto a=start.primary.att;
    auto s=start.primary.s;
    const auto inertia=start.read().mass.inertia;
    Summary result;
    const auto begin=start.world(),duration=72*3600.;
    // Hold mass fixed and use the central plus J2 trajectory without
    // atmospheric drag. The same rotating Earth and solar ephemeris are used.
    const auto steps=static_cast<Tick>(std::llround(duration/step));
    for (Tick k=0;k<steps;++k) {
        const double t=k*step;
        const auto mid=s.r+s.v*(step*.5);
        Vec3 torque;
        if (tides) {
            const auto half=rotate(a,inertia,gradient(a.q.back(s.r),inertia),step*.5);
            torque=gradient(half.q.back(mid),inertia);
        }
        a=rotate(a,inertia,torque,step);
        s=rk4(s,0,step,[](State u,double){return State{u.v,attraction(u.r,data::j2)};});
        h.advance({start.met()+t,mid,solar(begin+t+step*.5),a.q,true,true,false},step);
        result.low=std::min(result.low,h.charge());
        result.watts+=h.supplyW*step/duration;
        result.light+=h.light*step/duration;
        if (!std::isfinite(h.serviceJ) || std::abs(a.q.norm2()-1.)>1.e-8) std::abort();
    }
    result.q=a.q;
    return result;
}

int main(int argc,char** argv) {
    Flight f;
    if (!f.board() || !f.ready() || !f.start()) return 1;
    while(f.phase!=Phase::Orbit && !f.terminal())f.step();
    if(f.phase!=Phase::Orbit)return 1;
    std::printf("tidal,step_s,min_charge,mean_solar_W,light,delta_final_attitude_deg\n");
    for(bool tides:{false,true}) {
        Summary last;
        for(double h:{2.,1.,.5,.25,.125,.0625,.05,.025}){
            if (h<.25 && (argc<2 || argv[1][0]!='+')) break;
            // Each integration advances an exact integer number of steps.
            const auto r=explore(f,tides,h);
            auto e=difference({r.q,{}},{last.q,{}});
            std::printf("%d,%g,%.8f,%.4f,%.7f,",int(tides),h,r.low,r.watts,r.light);
            if(h!=2.)std::printf("%.8f",e.angle.length()/rad);
            std::puts("");
            last=r;
        }
    }
}
