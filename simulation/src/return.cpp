#include "sitara/scalar.hpp"
#include "sitara/flight.hpp"

namespace sitara {
namespace {
constexpr double exhaust=g0*data::service_isp;
constexpr double flow=data::service_thrust/exhaust;
constexpr double mainLimit=900.; // Fault guard, not a published engine limit.

// Orbit and entry previews steer along the signed local horizontal or
// orbit normal at each RK stage. Zero means coast. The flown vehicle
// uses body-axis thrust and measured fuel, including jet pulses.
State arc(State s,double kg,double step,double j2,int direction,BurnAxis axis=BurnAxis::Tangent) {
    return rk4(s,0,step,[&](State state,double elapsed) {
        auto acc=attraction(state.r,j2);
        if (direction) {
            const auto pole=state.r.cross(state.v);
            const auto forward=axis==BurnAxis::Normal?pole.unit():-state.r.cross(pole).unit();
            acc=acc+(direction<0?-forward:forward)*(data::service_thrust/(kg-flow*elapsed));
        }
        return State{state.v,acc};
    });
}
PlaneChange comparePlanes(State coast,State powered) {
    const auto a=coast.r.cross(coast.v).unit(),b=powered.r.cross(powered.v).unit();
    return {scalar::atan2(scalar::hypot(a.x,a.y),a.z),
            scalar::atan2(a.cross(b).length(),a.dot(b))};
}

double floorOf(State state) {
    return elements(state,data::mu,data::radius).periapsis;
}

// Same finite deboost solve for the two previews. Carry the mass that
// would remain after the selected manoeuvre into the reserve estimate.
double deboost(State& s,ReturnPlan& p,double start,double j2) {
    double mass=start;
    while (p.burn<mainLimit && floorOf(s)>data::return_floor) {
        double step=2.;
        auto next=arc(s,mass,step,j2,-1);
        if (floorOf(next)<=data::return_floor) {
            double lo=0,hi=step;
            for (int i=0;i<16;++i) {
                const double mid=(lo+hi)*.5;
                if (floorOf(arc(s,mass,mid,j2,-1))<=data::return_floor) hi=mid;
                else lo=mid;
            }
            step=hi;
            next=arc(s,mass,step,j2,-1);
        }
        p.burn+=step;
        s=next;
        mass=start-p.burn*flow;
        if (!p.track.samples.empty()) p.track.record(p.burn,s.r);
    }
    if (p.burn<=0 || p.burn>=mainLimit || mass<=0) return 0;
    p.mainKg=start-mass;
    p.dv=exhaust*scalar::log(start/mass);
    return mass;
}
}

const char* name(BurnGate gate) {
    switch (gate) {
    case BurnGate::Invalid: return "invalid";
    case BurnGate::Burning: return "burning";
    case BurnGate::Return: return "return";
    case BurnGate::Power: return "power";
    case BurnGate::Envelope: return "envelope";
    case BurnGate::Reserve: return "reserve";
    case BurnGate::Point: return "point";
    case BurnGate::Settle: return "settle";
    case BurnGate::Ready: return "ready";
    }
    return "invalid";
}

ManoeuvrePlan Flight::previewManoeuvre(int duration,BurnAxis axis) const {
    ManoeuvrePlan p;
    if (!duration || duration< -p.limit || duration>p.limit || phase!=Phase::Orbit ||
        attached!=module || flow<=0) return p;
    const auto initial=aggregate(stores,attached).kg;
    const auto span=std::abs(duration);
    auto s=primary.s;
    auto coast=s;
    for (int t=0;t<span;t+=2) {
        const auto step=std::min(2,span-t);
        s=arc(s,initial-flow*t,step,options.j2,duration,axis);
        coast=arc(coast,initial,step,options.j2,0);
    }
    p.mainKg=flow*span;
    const auto mass=initial-p.mainKg;
    p.dv=exhaust*scalar::log(initial/mass);
    p.cutoff=s;
    p.orbit=elements(s,data::mu,data::radius);
    p.coast=elements(coast,data::mu,data::radius);
    if (axis==BurnAxis::Normal) p.plane=comparePlanes(coast,s);
    const auto target=axis==BurnAxis::Normal
        ?(duration>0?Pointing::Normal:Pointing::Antinormal)
        :(duration>0?Pointing::Track:Pointing::Retro);
    ReturnPlan ret;
    const bool solution=deboost(s,ret,mass,options.j2)>0.;
    p.returnKg=ret.mainKg;
    // Budget all three jet pairs throughout this burn. Actual consumption
    // depends on the quantised control pulses and is reported separately.
    const double jetBudget=span*6.*data::rcs_force/(data::rcs_isp*g0);
    p.reserveKg=p.returnKg+data::return_margin+jetBudget;
    if (manoeuvre.running()) p.gate=BurnGate::Burning;
    else if (home.armed>=0 || schedule.pending()) p.gate=BurnGate::Return;
    else if (!habitat.powered || habitat.cabinJ<=0) p.gate=BurnGate::Power;
    else if (!p.orbit.bound || p.orbit.periapsis<p.lowest || p.orbit.apoapsis>p.highest)
        p.gate=BurnGate::Envelope;
    else if (!solution || stores[SM]<p.mainKg+p.reserveKg || stores[CM]<=0) p.gate=BurnGate::Reserve;
    else if (steering.mode!=target) p.gate=BurnGate::Point;
    else if (steering.locked<0 || !aimError().settled()) p.gate=BurnGate::Settle;
    else p.gate=BurnGate::Ready;
    return p;
}

bool Flight::fireManoeuvre(int duration,BurnAxis axis) {
    if (!duration) return cutManoeuvre("pilot");
    const auto p=previewManoeuvre(duration,axis);
    if (!p.ready()) return false;
    manoeuvre={};
    manoeuvre.start=tick;
    manoeuvre.duration=duration;
    manoeuvre.expected=p.orbit;
    manoeuvre.axis=axis;
    if (axis==BurnAxis::Normal) {
        manoeuvre.coast=primary.s;
        manoeuvre.plane=p.plane;
        manoeuvre.actualPlane=comparePlanes(primary.s,primary.s);
    }
    mark(axis==BurnAxis::Normal?"plane-ignition":"orbit-ignition",bit(SM),duration);
    return true;
}

void Manoeuvre::advanceCoast(State powered,double j2) {
    // Use a second, unpowered state for the displayed separation. This
    // keeps the comparison synchronous even for a fractional early cut.
    coast=arc(coast,0.,dt,j2,0);
    actualPlane=comparePlanes(coast,powered);
}

bool Flight::cutManoeuvre(const char* reason) {
    if (!manoeuvre.running()) return false;
    manoeuvre.stop=tick;
    manoeuvre.achieved=elements(primary.s,data::mu,data::radius);
    manoeuvre.reason=reason;
    mark("orbit-cutoff",bit(SM),manoeuvre.dv);
    return true;
}

ReturnPlan Flight::previewReturn() const {
    return predictReturn(primary.s,tick);
}
ReturnPlan Flight::predictReturn(State s,Tick ignition) const {
    ReturnPlan p;
    p.at=ignition;
    if (phase!=Phase::Orbit || attached!=module || flow<=0) return p;
    if (ignition<tick || s.r.length()<data::radius+data::entry_level) return p;
    const double epoch=seconds(ignition);
    // The manoeuvre reserve calculation shares deboost() but never
    // starts a track. Only return previews carry geographic samples.
    p.track.samples.reserve(160);
    p.track.record(0.,s.r);
    double mass=deboost(s,p,aggregate(stores,attached).kg,options.j2);
    if (mass<=0) return p;
    p.track.record(p.burn,s.r,true);
    p.flight=p.burn;
    bool released=false;
    const double crew=data::dry[CM]+stores[CM];
    while (p.flight<4000) {
        const double radius=data::radius+(released?data::entry_level:data::service_drop);
        auto next=arc(s,mass,5.,options.j2,0);
        if (next.r.length()>radius) {
            s=next;
            p.flight+=5.;
            p.track.record(p.flight,s.r);
            continue;
        }
        double lo=0,hi=5.;
        for (int i=0;i<18;++i) {
            const double mid=(lo+hi)*.5;
            if (arc(s,mass,mid,options.j2,0).r.length()>radius) lo=mid;
            else hi=mid;
        }
        p.flight+=hi;
        s=arc(s,mass,hi,options.j2,0);
        p.track.record(p.flight,s.r,true);
        if (!released) {
            p.split=p.flight;
            const auto axis=s.r.cross(s.r.cross(s.v)).unit();
            const double share=(mass-crew)/mass;
            s.r=s.r+axis*((data::stations[CM]-data::stations[SM])*share);
            s.v=s.v+axis*(data::service_gap*share);
            mass=crew;
            released=true;
            continue;
        }
        const auto up=s.r.unit();
        p.gamma=scalar::asin(std::clamp(s.v.unit().dot(up),-1.,1.));
        p.speed=s.v.length();
        p.lat=scalar::asin(std::clamp(up.z,-1.,1.));
        p.lon=std::remainder(scalar::atan2(up.y,up.x)-spin.z*(epoch+p.flight),tau);
        p.valid=p.gamma<0;
        if(p.valid) p.arrival=predictArrival(s,epoch+p.flight,crew,descentAir(),1,&p.track);
        break;
    }
    return p;
}

bool Flight::mayStart(const ReturnPlan& p) const {
    return p.valid && phase==Phase::Orbit && attached==module && habitat.powered &&
        stores[SM]>=p.mainKg+data::return_margin && stores[CM]>0 && habitat.cabinJ>0;
}
bool Flight::armReturn() {
    if (home.armed>=0 || manoeuvre.running() || phase!=Phase::Orbit) return false;
    if (schedule.pending() && (schedule.consent<0 || tick!=schedule.prepare())) return false;
    const auto p=nextIgnition();
    if (!mayStart(p)) return false;
    if (steering.mode!=Pointing::Retro && !point(Pointing::Retro)) return false;
    home.armed=tick;
    home.reviewed=tick;
    home.plan=p;
    mark("return-armed",module,p.dv);
    return true;
}
bool Flight::cancelReturn() {
    if (home.armed<0 || phase!=Phase::Orbit) return false;
    if(schedule.pending()) {
        schedule.cancelled=tick;
        rescue.withdraw();
        mark("window-cancelled",module);
    }
    home=ReturnState{};
    coast("return-drift");
    mark("return-cancelled",module);
    return true;
}
bool Flight::canCommit() const {
    if(schedule.pending() && (schedule.consent<0 || tick!=schedule.plan.at)) return false;
    return home.armed>=0 && mayStart(home.plan) && steering.mode==Pointing::Retro &&
        steering.locked>=0 && aimError().settled();
}
bool Flight::commitReturn() {
    if (!canCommit()) return false;
    // Validate again with the post-slew orbit and the actual remaining fuel.
    const auto p=previewReturn();
    if (!mayStart(p)) return false;
    if(schedule.pending()) {
        if(!verifyWindow(p)) return false;
        schedule.fired=tick;
        mark("window-executed",module,schedule.range);
    }
    home.plan=p;
    home.reviewed=tick;
    home.start=tick;
    if (steering.observed<0 && steering.exposure>0) {
        mark("observation-lost",bit(CM),seconds(steering.exposure));
        steering.exposure=0;
    }
    transition(Phase::Deboost,"deboost-start",bit(SM),p.dv);
    if(schedule.fired<0) stationShip(p);
    return true;
}
bool Flight::checkDeboost() {
    if (!habitat.powered) fail("deboost-power-loss");
    else if (steering.mode!=Pointing::Retro || aimError().angle.length()>2*rad)
        fail("deboost-pointing-loss");
    else if (stores[SM]<dt*(flow+6*data::rcs_force/(g0*data::rcs_isp))) fail("deboost-depleted");
    else if (tick-home.start>=ticks(mainLimit)) fail("deboost-timeout");
    else return true;
    return false;
}

bool Flight::canSeparate() const {
    return phase==Phase::Return && attached==module && primary.s.r.dot(primary.s.v)<0 &&
           primary.s.r.length()<=data::radius+data::service_early;
}
bool Flight::separateService() {
    if (!canSeparate()) return false;
    home.split=tick;
    release(bit(SM),"service-release");
    if (terminal()) return false;
    const auto warnings=habitat.warnings;
    habitat.leaveService();
    steering.mode=Pointing::Shield;
    steering.locked=-1;
    steering.stable=0;
    steering.selected=tick;
    steering.pulse={};
    transition(Phase::Approach,"crew-independent",bit(CM),stores[CM]);
    reportWarnings(warnings);
    return true;
}

void Flight::evaluateReturn(const Readings& r) {
    if (phase==Phase::Deboost) {
        if (r.orbit.periapsis<=data::return_floor) {
            home.stop=tick;
            transition(Phase::Return,"deboost-cutoff",bit(SM),r.orbit.periapsis);
        }
    } else if (phase==Phase::Return) {
        if (r.height<=data::service_drop && r.radial<0) separateService();
        else if (tick-home.stop>ticks(4000.)) fail("return-missed");
    } else if (phase==Phase::Approach && r.height<=data::entry_level && r.radial<0) {
        home.entry=tick;
        transition(Phase::Entry,"entry-interface",bit(CM),r.relative.length());
        entry.loads=entryLoad(r.air,r.relative,primary.att.q,options.dragScale);
        entry.maxSkin=entry.shield.skin;
    } else if (phase==Phase::Entry) evaluateEntry(r);
}

void Flight::evaluateEntry(const Readings& r) {
    auto& e=entry;
    const double prior=e.loads.heat;
    e.loads=entryLoad(r.air,r.relative,primary.att.q,options.dragScale);
    auto sample=e.loads;
    sample.heat=.5*(prior+e.loads.heat);
    e.shield.advance(sample,dt);
    const double flux=e.loads.heat;
    if (flux>e.maxFlux) {e.maxFlux=flux;e.peakHeat=tick;}
    if (r.proper/g0>e.maxG) {e.maxG=r.proper/g0;e.peakLoad=tick;}
    e.maxSkin=std::max(e.maxSkin,e.shield.skin);
    e.maxQ=std::max(e.maxQ,r.pressure);
    // A flow-dependent game proxy for plasma loss. Power switches and
    // line of sight continue to evolve whether there is carrier or not.
    const double band=e.blackout?.85:1.;
    const bool blocked=flux>band*data::blackout_flux && r.relative.length()>band*data::blackout_speed;
    if (blocked!=e.blackout) {
        e.blackout=blocked;
        if (blocked) e.loss=tick; else e.clear=tick;
        mark(blocked?"plasma-loss":"plasma-clear",bit(CM),flux);
    }
    if (blocked) ++e.lostTicks;
    if (e.shield.left()<=0.) return fail("shield-breach");
    if (r.height<=data::cover_gate && r.radial<0. && r.mach<.75 && r.pressure<13000.
        && habitat.powered && rig.fault!=8) deployCover();
}
} // namespace sitara
