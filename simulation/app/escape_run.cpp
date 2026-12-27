// Controlled wind and time-step study. Start from the ordinary pad with
// the normal countdown, a real hold and a single request to pull away.
#include "sitara/flight.hpp"
#include <cstdio>
#include <cstdlib>
#include <string_view>
using namespace sitara;

int main(int argc,char** argv) {
    Settings options;
    bool drill=true;
    Tick remaining=ticks(7.),held=0;
    for(int i=1;i<argc;++i) {
        const std::string_view key=argv[i];
        if(++i>=argc) return 2;
        char* end{};
        const double value=std::strtod(argv[i],&end);
        if(!std::isfinite(value)||!end||end==argv[i]||*end) return 2;
        if(key=="--east"&&std::abs(value)<=12.) {options.wind=-value;drill=false;}
        else if(key=="--step"&&(value==1||value==2||value==4)) options.refinement=unsigned(value);
        else if(key=="--remaining"&&value>=dt&&value<=7.) remaining=ticks(value);
        else if(key=="--hold"&&value>=0&&value<600.) held=ticks(value);
        else if(key=="--density"&&value>=.75&&value<=1.25) options.atmosphere=value;
        else if(key=="--drag"&&value>=.5&&value<=1.5) options.dragScale=value;
        else return 2;
    }
    Flight f(options);
    if(drill&&!f.escapeDrill(true)) return 3;
    if(!f.board()||!f.ready()||!f.start()) return 3;
    while(f.remaining>remaining) f.step();
    if(!f.hold(true)) return 3;
    while(held-->0) f.step();
    if(!f.startEscape()) return 3;
    std::puts("age,tick,phase,cause,h,east,north,ground,radial,air,rho,q,g,kg,reserve,force,flow,grids,angle,gap,canopies,contact,x,y,z,vx,vy,vz,ax_body,aeast,lean,spin_deg_s");
    do {
        const auto info=f.read();
        const auto local=launchFrame(f.world());
        const auto& s=f.primary.s;
        const auto pos=local.local(s.r);
        const auto airspeed=info.relative.length();
        Vec3 force{};
        if(f.phase==Phase::Escape)
            force=pullAway(f.primary,info.mass,f.world(),f.met(),0.,f.options.wind,
                f.options.atmosphere,f.options.dragScale,f.options.thrustScale).force/info.mass.kg;
        const auto axis=local.local(f.primary.att.q.apply(Z));
        const auto angle=entryLoad(info.air,info.relative,f.primary.att.q,f.options.dragScale).alpha;
        std::printf("%.2f,%lld,%s,%s,%.9f,%.9f,%.9f,%.9f,%.9f,%.9f,%.12f,%.8f,%.9f,%.9f,%.9f,%.8f,%.9f,%.10f,%.9f,%.6f,%u,%.9f",
            f.met(),static_cast<long long>(f.tick),name(f.phase),f.cause,info.height,pos.x,pos.y,
            (s.v-spin.cross(s.r)).length(),info.radial,airspeed,info.air.rho,info.pressure,
            info.proper/g0,info.mass.kg,f.stores[ES],info.engine.thrust,info.engine.totalFlow(),
            f.escape.grids(f.tick),angle/rad,f.escape.opening,f.rig.openCount(),f.sea.hit.normalSpeed);
        std::printf(",%.15g,%.15g,%.15g,%.15g,%.15g,%.15g,%.9f,%.9f,%.9f,%.9f\n",
            s.r.x,s.r.y,s.r.z,s.v.x,s.v.y,s.v.z,
            f.primary.att.q.back(force).x,force.dot(local.east),
            std::atan2(axis.x,axis.z)/rad,f.primary.att.rate.y/rad);
        if(f.phase==Phase::Afloat || f.terminal()) break;
        f.step();
    } while(f.met()<=500.);
    for(auto& e:f.events)
        std::fprintf(stderr,"%.2f %s %.10g\n",seconds(e.tick-f.launched),e.key,e.value);
    std::fprintf(stderr,"peak %.2f m at %.2f s, east %.3f m/s2\n",f.escape.peakHeight,
        seconds(f.escape.peak-f.launched),f.escape.peakLateral);
    return f.phase==Phase::Afloat || f.terminal()?0:4;
}
