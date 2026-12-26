#include "sitara/flight.hpp"

#include <cstdio>
#include <cstdlib>
#include <string_view>

using namespace sitara;

void row(const Flight& f) {
    const auto r=f.read();
    const auto& b=f.primary;
    std::printf("%.2f,%.2f,%s,%s",f.world(),f.met(),name(f.phase),f.cause);
    for (double v:{r.height,b.s.v.length(),r.radial,r.elevation/rad,r.pressure,r.proper/g0,
                   r.air.rho,r.mach,r.mass.kg,r.engine.thrust,f.stores[HS1],f.stores[LC],
                   f.stores[CY],f.stores[SM],b.s.r.x,b.s.r.y,b.s.r.z,b.s.v.x,b.s.v.y,b.s.v.z,
                   b.att.q.norm2(),r.orbit.periapsis,r.orbit.apoapsis,r.orbit.inclination/rad,
                   f.sweep/tau,f.maxQ,f.maxG}) std::printf(",%.17g",v);
    std::printf("\n");
}

int main(int argc,char** argv) {
    bool hold=false;
    Settings opt;
    double until=15000, interval=1;
    for (int i=1;i<argc;i++) {
        const std::string_view key(argv[i]);
        if (key=="--hold") { hold=true; continue; }
        if (i+1>=argc) return 2;
        char* end=nullptr;
        const double v=std::strtod(argv[++i],&end);
        if (!std::isfinite(v) || !end || *end || end==argv[i]) return 2;
        if (key=="--cutoff") opt.earlyCutoff=v;
        else if (key=="--step" && (v==1 || v==2 || v==4)) opt.refinement=static_cast<unsigned>(v);
        else if (key=="--until" && v>0 && v<=16000) until=v;
        else if (key=="--interval" && v>=dt && v<=16000) interval=v;
        else if (key=="--pitch" && std::abs(v)<=30) opt.pitchBias=v*rad;
        else if (key=="--initial" && std::abs(v)<=90) opt.upperInitial=v*rad;
        else if (key=="--middle" && std::abs(v)<=90) opt.upperMiddle=v*rad;
        else if (key=="--final" && std::abs(v)<=90) opt.upperFinal=v*rad;
        else if (key=="--j2" && v>=0 && v<=1) opt.j2=data::j2*v;
        else if (key=="--density" && v>=0 && v<=2) opt.atmosphere=v;
        else if (key=="--drag" && v>=0 && v<=3) opt.dragScale=v;
        else if (key=="--wind" && v>=0 && v<=30) opt.wind=v;
        else if (key=="--thrust" && v>=0 && v<=1.2) opt.thrustScale=v;
        else return 2;
    }
    Flight f(opt);
    if (!f.board() || !f.ready() || !f.start()) return 1;
    std::puts("t,met,phase,cause,h,speed,radial,pitch,q,g,rho,mach,mass,thrust,hs,lc,cy,sm,x,y,z,vx,vy,vz,norm,perigee,apogee,inclination,turns,maxq,maxg");
    for (;;) {
        const bool done=f.terminal() || f.phase==Phase::Orbit || f.tick>=ticks(until);
        if (done || f.tick%ticks(interval)==0 || f.events.back().tick==f.tick) row(f);
        if (done) break;
        if (hold && f.tick==ticks(12) && !f.hold(true)) return 1;
        if (hold && f.tick==ticks(42) && !f.hold(false)) return 1;
        f.step();
    }
    for (const auto& event:f.events)
        std::fprintf(stderr,"%.2f %s %u %.10g\n",seconds(event.tick),event.key,event.parts,event.value);
}
