#include "dynamics.hpp"
#include "sitara/api.h"
#include "sitara/scalar.hpp"
#include <algorithm>

namespace sitara {
namespace {
const State* positionOf(const Flight& f,unsigned body) {
    if (!body) return &f.primary.s;
    const auto& tr=f.detached[body-1];
    if (tr.released<0 || tr.landed>=0 || f.restrained(body-1)) return nullptr;
    return &tr.body.s;
}

Departure compare(State actual,State plan) {
    const auto h=plan.r.cross(plan.v);
    if (h.dot(h)<1.e-10 || plan.r.dot(plan.r)<1.e-10) return {};
    const Vec3 r=plan.r.unit(), n=h.unit(), t=n.cross(r);
    const Vec3 delta=actual.r-plan.r;
    return {true,delta.dot(r),delta.dot(t),delta.dot(n),delta.length(),
            (actual.v-plan.v).length(),plan.r.length()-data::radius,plan.v.length()};
}

bool underPower(const Flight& f,unsigned body) {
    if (!body) return f.read().engine.firing || f.separating() ||
                        f.phase==Phase::Deboost || f.steering.pulse.kg>0;
    const auto j=body-1;
    const auto age=seconds(f.tick-f.detached[j].released);
    return (j<=HS2 && age<data::ejection_span) ||
           (j==ES && age<actionTime(EscapeMotor::Jettison));
}
} // namespace

GroundFix GroundFix::at(Vec3 position,Tick tick) {
    const Vec3 u=fixedAt(position,seconds(tick)).unit();
    return {scalar::asin(std::clamp(u.z,-1.,1.))/rad,scalar::atan2(u.y,u.x)/rad,
            position.length()-data::radius};
}

bool Receiver::fresh(Tick now) const {
    return contact && last.tick>=0 && last.tick>=acquired && now-last.tick<=3*Network::cadence;
}

void Dynamics::remember(const Fix& fix) {
    plot.push_back(fix);
    while (plot.front().tick<fix.tick-span) plot.pop_front();
}

void Dynamics::step(const Flight& f) {
    if (f.grounded()) return;
    if (f.phase!=Phase::Ascent || f.escape.active()) reference.reset();
    else if (f.tick==f.launched) {
        // Start from the released stack in the rotating world. Instructor
        // bias and premature cutoff must never be copied into the plan.
        reference=std::make_shared<Flight>(f);
        reference->events.clear();
        reference->pilot={}; // A player may have armed direct flight on the pad.
        reference->options.pitchBias=data::pitch_trim;
        reference->options.earlyCutoff=-1;
    } else if (reference) {
        if (reference.use_count()>1) reference=std::make_shared<Flight>(*reference);
        reference->step();
        if (reference->phase!=Phase::Ascent || reference->tick!=f.tick) reference.reset();
    }
    for (auto& c:channels) {
        if (c.inbound.received!=f.tick) continue;
        c.last=c.inbound;
        c.inbound={};
        if (&c==&track()) remember(c.last);
    }
}

void Dynamics::acquire(const Flight& f,bool primaryLink) {
    if (f.grounded()) return;
    for (unsigned i=0;i<channels.size();++i) {
        auto& c=channels[i];
        const auto* state=positionOf(f,i);
        // The primary uses the existing receiver. Released bodies have
        // separate ideal line-of-sight fixes at the same illustrative site.
        if (!state || (!i && !primaryLink) || (i && horizon(0,state->r,f.world())<=0.)) {
            if (c.contact || c.inbound.tick>=0) {
                c.contact=false;
                c.inbound={};
            }
            if (c.last.tick>=0) c.loss=!state?"ended":(!i && !f.radioLive())?"radio":"horizon";
            continue;
        }
        if (!c.contact) c.acquired=f.tick;
        c.contact=true;
        c.loss="receiving";
        auto& p=c.inbound;
        const auto ray=fixedAt(state->r,f.world())-sites[0].normal*(data::radius+sites[0].height);
        p.tick=f.tick;
        p.received=f.tick+Network::delay(ray.length());
        p.ground=GroundFix::at(state->r,p.tick);
        p.met=f.met();
        p.state=*state;
        p.j2=f.options.j2;
        p.ballistic=Ballistic::from(f,i);
        p.powered=underPower(f,i);
        p.mayCoast=i || f.phase==Phase::Orbit || f.phase==Phase::Transfer ||
                     f.phase==Phase::Qualify || f.phase==Phase::Return;
        const auto* plan=reference && !f.escape.active()?positionOf(*reference,i):nullptr;
        p.offset=plan?compare(*state,*plan):Departure{};
    }
}

int Dynamics::select(Flight& f,unsigned index) {
    if (index==body || (index && channels[index].last.tick<0)) return SI_INTERLOCK;
    body=index;
    plot.clear();
    if (track().last.tick>=0) remember(track().last);
    f.mark("track-selected",body?1u<<(body-1):0,body);
    return SI_OK;
}

bool Dynamics::canFlag(Tick now) const {
    const auto& c=track();
    const auto& d=c.last.offset;
    return c.fresh(now) && d.compared && (d.distance>limit || d.deltaV>speedLimit) &&
           (flag.at<0 || (flag.ack>=0 && c.last.tick>flag.source));
}

int Dynamics::report(Flight& f,bool acknowledge) {
    if (acknowledge) {
        if (flag.at<0 || flag.ack>=0) return SI_INTERLOCK;
        flag.ack=f.tick;
        f.mark("path-readback",flag.body?1u<<(flag.body-1):0,flag.distance);
    } else {
        if (!canFlag(f.tick)) return SI_INTERLOCK;
        const auto& p=track().last;
        flag={f.tick,p.tick,-1,body,p.offset.distance,p.offset.deltaV};
        f.mark("path-flagged",body?1u<<(body-1):0,flag.distance);
    }
    return SI_OK;
}

const char* Dynamics::project(Tick now,GroundFix& end) const {
    const auto& p=track().last;
    if (p.tick<0) return "waiting";
    if (!track().fresh(now)) return "stale";
    if (p.powered) return "powered";
    if (!p.mayCoast || p.ballistic.kg<=0) return "configuration";
    // Forecast only from received fields, at fixed mass and reference area.
    // Below 100 km use a finer grid for atmospheric deceleration.
    State s=p.state;
    for (Tick d=0;d<lookAhead;) {
        const Tick h=std::min(lookAhead-d,s.r.length()<data::radius+100000.?ticks(.2):ticks(1.));
        s=coastStep(s,seconds(p.tick+d),seconds(h),p.j2,p.ballistic);
        if (s.r.length()<=data::radius) return "surface";
        d+=h;
    }
    end=GroundFix::at(s.r,p.tick+lookAhead);
    return "coast";
}
} // namespace sitara
