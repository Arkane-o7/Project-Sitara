#include "sitara/scalar.hpp"
#include "sitara/flight.hpp"

namespace sitara {
namespace {
Rigid momentAt(const Rigid& a,const Rigid& b,double x) {
    // Cubic Hermite between the last two CM poses of the physical descent.
    const auto dr=b.s.r-a.s.r;
    const auto p=a.s.v*dt, q=b.s.v*dt;
    const auto k=dr*3.-p*2.-q, l=p+q-dr*2.;
    const State s{a.s.r+(p+(k+l*x)*x)*x,(p+(k*2.+l*(3.*x))*x)/dt};
    const Attitude att{(a.att.q*(1.-x)+b.att.q*x).unit(),a.att.rate*(1.-x)+b.att.rate*x};
    return {s,att};
}
}

bool Flight::setSwell(double value) {
    if(value<0. || value>3. || !std::isfinite(value) || value==sea.patch.swell ||
       sea.origin>=0 || (phase!=Phase::Orbit && !returning())) return false;
    sea.patch.swell=value;
    mark("swell-factor",bit(CM),value);
    return true;
}
bool Flight::faultFloats(unsigned mask) {
    if(!mask || mask>=64 || sea.jammed || (phase!=Phase::Orbit && !returning())) return false;
    sea.jammed=mask;
    mark("float-valves-stuck",bit(CM),mask);
    return true;
}

void Flight::acquireWater() {
    sea.origin=tick;
    sea.patch.setOrigin(primary.s.r,world());
    sea.patch.phase=tau*((seed%65521)/65521.);
}

bool Flight::canInflate(unsigned bank) const {
    return phase==Phase::Afloat && bank<2 && sea.started[bank]<0 &&
           tick>sea.touch && habitat.powered;
}
bool Flight::inflateBank(unsigned bank,bool manual) {
    if(!canInflate(bank)) return false;
    sea.started[bank]=tick;
    if(manual) mark("manual-inflation",bit(CM),bank+1);
    mark(bank?"secondary-command":"primary-command",bit(CM));
    return true;
}

double Flight::approachHeight() const {
    const double height=primary.s.r.length()-data::radius;
    if(height>8000. || terrainCandidate(primary.s.r,world())<=0.) return height;
    return height-footpoint(primary.s.r,world()).level;
}

bool Flight::touchSurface(const Rigid& prior) {
    const double height=primary.s.r.length()-data::radius;
    if(height>8. && height>terrainCandidate(primary.s.r,world())+8.) return false;
    const auto mass=bodyMass();
    const auto surfaceAt=[&](const Rigid& b,double t,SurfaceKind kind) {
        if(kind==SurfaceKind::Ocean) return sea.patch.sample(b.s.r,t);
        const auto up=b.s.r.unit();
        const auto east=Z.cross(up).unit();
        const auto north=up.cross(east);
        const double level=terrainCandidate(b.s.r,t);
        const auto grade=[&](Vec3 dir) {
            return (terrainCandidate(b.s.r+dir*5.,t)-terrainCandidate(b.s.r-dir*5.,t))*.1;
        };
        const auto normal=up-east*grade(east)-north*grade(north);
        return SeaSample{up,normal,{},level,b.s.r.length()-data::radius-level};
    };
    // The chart chooses relief or the wave field. Terrain only contributes
    // a contact plane, never a pressure force.
    const auto site=footpoint(primary.s.r,world());
    const auto kind=site.chart.kind;
    const auto wave=surfaceAt(primary,world(),kind);
    if(hullContact(primary,mass,wave).gap>0.) return false;
    double lo=0.,hi=1.;
    for(int i=0;i<30;++i) {
        const double mid=.5*(lo+hi);
        const auto body=momentAt(prior,primary,mid);
        const auto w=surfaceAt(body,world()-dt*(1.-mid),kind);
        if(hullContact(body,mass,w).gap>0.) lo=mid;
        else hi=mid;
    }
    auto& s=sea;
    // Save the final air-load sample before the wet-state fallback can
    // refer back to this field and before any suspension load is cut away.
    s.approachLoad=read().proper;
    s.touch=tick;
    s.when=world()-(1.-hi)*dt;
    s.at=momentAt(prior,primary,hi);
    s.site=footpoint(s.at.s.r,s.when);
    const auto here=surfaceAt(s.at,s.when,kind);
    s.level=here.level;
    s.hit=hullContact(s.at,mass,here);
    primary=s.at;
    if(s.site.chart.nearShore) mark("coastal-uncertainty",bit(CM));
    if(kind==SurfaceKind::Unknown || kind!=s.site.chart.kind) {
        fail("shore-unresolved");
        return true;
    }
    if(kind==SurfaceKind::Land) {
        mark("ground-contact",bit(CM),s.hit.normalSpeed);
        fail("land-impact");
        return true;
    }
    transition(Phase::Afloat,"splashdown",bit(CM),s.hit.normalSpeed);
    unsigned released=0;
    for(unsigned i=0;i<rig.fabric.size();++i) if(rig.parent(i)==-1) {
        rig.fabric[i].released=tick;
        rig.fabric[i].tension=0.;
        ++released;
    }
    rig.force={};
    rig.moment={};
    if(released) mark("water-cutaway",bit(CM),released);
    if(s.hit.normalSpeed>data::impact_limit) {
        s.now.wave=here;
        s.now.tilt=scalar::acos(std::clamp(primary.att.q.apply(Z).dot(here.up),-1.,1.));
        mark("impact-envelope",bit(CM),data::impact_limit);
        fail("hard-water-impact");
        return true;
    }
    floatStep(world()-s.when);
    return true;
}

void Flight::floatStep(double h) {
    auto& s=sea;
    const double age=world()-s.when;
    const bool follow=tick>s.touch;
    if (follow) rig.drift(primary,bodyMass(),tick,descentAir(),options.refinement,s.patch);
    for(unsigned i=0;i<6;++i) {
        const auto bank=i/3;
        if(s.started[bank]<0 || (s.jammed&(1u<<i))) continue;
        const double u=std::clamp(seconds(tick-s.started[bank])/data::float_seconds[bank],0.,1.);
        s.fill[i]=u*u*(3.-2.*u);
    }
    s.solved=true;
    if(well.active()) advanceWell(h);
    else {
        const auto line=rescue.tow.deployed()?towLoad(h):SurfaceForce{};
        s.now=advanceWater(primary,bodyMass(),s.patch,s.fill,world()-h,h,age-h,line,
                           options.wind,options.j2,options.refinement,24,rescue.tow.fill);
    }
    s.largestTilt=std::max(s.largestTilt,s.now.tilt);
    s.peakG=std::max(s.peakG,s.now.peakG);
    maxG=std::max(maxG,s.peakG);
    if(well.active()) {
        checkWell();
        if(well.locked() || terminal()) return;
    }
    if(age>=data::float_auto[0] && s.started[0]<0) inflateBank(0,false);
    for(unsigned bank=0;bank<2;++bank) {
        if(s.started[bank]<0 || s.finished(bank) ||
            tick-s.started[bank]<ticks(data::float_seconds[bank])) continue;
        unsigned count=0;
        for(unsigned i=0;i<3;++i) if(s.fill[bank*3+i]>=1.) ++count;
        s.full[bank]=tick;
        mark(bank?"secondary-inflation":"primary-inflation",bit(CM),count);
        if(count<3) mark("flotation-shortfall",bit(CM),bank+1);
    }
    const bool faulty=s.finished(0) && (s.jammed&7);
    if(s.started[1]<0 && (faulty || (age>=data::float_auto[1] && s.now.tilt>data::heel_limits[2])))
        inflateBank(1,false);
    const bool balanced=s.now.tilt<=data::heel_limits[0] && primary.att.rate.length()<.45;
    s.steady=balanced?s.steady+1:0;
    s.unsteady=s.now.tilt>data::heel_limits[1]?s.unsteady+1:0;
    if(s.upright<0 && s.steady>=ticks(data::steady_seconds[0])) {
        s.upright=tick;
        mark("upright",bit(CM),s.now.tilt/rad);
    } else if(s.upright>=0 && s.unsteady>=ticks(data::steady_seconds[1])) {
        s.upright=-1;
        mark("upright-lost",bit(CM),s.now.tilt/rad);
    }
}

} // namespace sitara
