#include "control.hpp"
#include "plume_scale.hpp"
#include <algorithm>
#include "sitara/api.h"
#include "sitara/forecast.hpp"

namespace sitara {

GroundCamera GroundCamera::observe(const Flight& f,const Basis& site,unsigned firing) {
    const auto eye=site.up*(data::radius+data::deck)+installation(site).apply(pier);
    const auto path=f.primary.s.r-eye;
    const double distance=path.length();
    if (distance<.01) return {"unresolved",false};
    const auto ray=path*(1./distance);
    // The camera is above the datum. Intersect a finite sight segment
    // with the spherical Earth instead of using the RF station's horizon.
    const auto nearest=eye+ray*std::clamp(-eye.dot(ray),0.,distance);
    if (nearest.dot(nearest)<data::radius*data::radius) return {"horizon",false};
    const double pitch=distance*(width/640.);
    const double diameter=(f.attached&bit(LC))?4.:3.5;
    if (diameter>=6.*pitch) return {"airframe",true};
    // A bright jet can remain distinguishable after the body narrows to
    // a few samples. Foreshortening matters for an almost axial sightline.
    const double length=(firing&boosters)?jetReach[0]:(firing&bit(LC))?jetReach[2]:
        (firing&bit(CY))?jetReach[3]:0.;
    const double transverse=f.primary.att.q.apply(Z).cross(ray).length();
    if (length*transverse>=8.*pitch) return {"plume",true};
    return {"unresolved",false};
}

bool Control::fresh(Tick now) const {
    return contact && latest.tick>=0 && latest.tick>=acquired && now-latest.tick<=maxAge;
}
bool Control::canReview(Tick now,unsigned station) const {
    if (!(objections&station) || !fresh(now) || !(latest.checks&station)) return false;
    if (station==crew) return latest.tick>requestAt && latest.reply>=requestAt &&
        latest.occupants==Access::seats && latest.powered && !latest.life.warnings;
    if (station==weather) return latest.tick>weatherAt;
    return station==vehicle && latest.tick>vetoAt;
}
bool Control::cleared(Tick now) const {
    return resolved && !active && !objections && approved==all && fresh(now) && latest.checks==all;
}

unsigned Control::checks(const Flight& f,const Access& a,bool linked) {
    unsigned mask=linked?telemetry:0;
    if (f.boarded && f.checked && a.ready()) mask|=crew;
    bool loaded=f.attached==allParts && f.grounded() && !f.yard.live();
    constexpr auto full=inventory();
    for (unsigned j=0;j<Count;++j)
        if (f.stores[j]<full[j]*.9999 || f.stores[j]>full[j]*1.0001) loaded=false;
    if (loaded) mask|=vehicle;
    // A partially retracted arm is a valid hold point. The final window
    // still requires both contacts at their physical parked positions.
    const bool arms=f.arm>=0 && f.arm<=1 && f.umbilical>=0 && f.umbilical<=1 &&
                    (f.umbilical==0 || f.arm==1) && (f.remaining>0 || (f.arm==1 && f.umbilical==1));
    if (f.grounded() && !f.yard.live() && !a.direction && a.sealed() && arms) mask|=interfaces;
    if (!f.squall.remaining(f.tick) && padWind(f,launchFrame(f.world())).length()<=windLimit) mask|=weather;
    return mask;
}

void Control::loseRadio() {
    contact=false;
    transit={};
    auto& primary=dynamics.channels[0];
    primary.contact=false;
    primary.inbound={};
    primary.loss="radio";
}

void Control::acquire(const Flight& f,const Access& a) {
    // An illustrative local receiver west of the tower. Ground servicing
    // uses a wired path. In flight the local tangent masks the far side.
    const auto site=launchFrame(f.world());
    const Vec3 toVehicle=fixedAt(f.primary.s.r,f.world())-sites[0].normal*(data::radius+sites[0].height);
    const bool before=contact;
    contact=f.grounded() || (f.radioLive() && toVehicle.dot(sites[0].normal)>0.);
    if (contact && !before) acquired=f.tick;
    dynamics.acquire(f,contact);
    if (!contact) {transit={};return;}
    const auto delivery=f.tick+Network::delay(toVehicle.length());
    const auto r=f.read();
    transit={f.tick,delivery,f.met(),r.height,f.primary.s.v.length(),r.pressure,r.mass.kg,
        r.engine.thrust,padWind(f,site).length(),r.engine.totalFlow(),f.arm,f.umbilical,r.engine.firing,
        a.restraints,checks(f,a,contact),a.sealed(),f.checked,
        RadioPacket::sample(f),f.habitat.o2Pa(),f.boarded?f.habitat.occupants:0u,
        f.habitat.switches,f.habitat.usingReserve,f.habitat.powered,replyAt,
        WeatherSample::observe(f,site)};
}

void Control::step(Flight& f,const Access& a) {
    const Tick now=f.tick;
    if (!f.grounded() && !f.radioLive() && contact) loseRadio();
    dynamics.step(f);
    if (transit.received==now) {
        latest=transit;
        transit={};
        plot.push_back(latest);
        while (!plot.empty() && plot.front().tick<latest.tick-span) plot.pop_front();
    }
    if (now%cadence==0) acquire(f,a);
    if (!active) return;
    if (f.terminal()) {active=false;return;}
    const Tick progress=now-started;
    if (progress<10 || progress%10!=0) return;
    const unsigned station=1u<<unsigned(progress/10-1);
    answered|=station;
    const bool ok=fresh(now) && (latest.checks&station) && !(objections&station);
    if (ok) approved|=station;
    f.mark(ok?"station-go":"station-no-go",0,station);
    if (answered==all) {
        active=false;resolved=true;
        f.poll=cleared(now);
        f.mark(f.poll?"poll-go":"poll-no-go",0,approved);
    }
}

int Control::poll(Flight& f) {
    if (active || (f.phase!=Phase::Pad && !(f.phase==Phase::Count && f.held))) return SI_INTERLOCK;
    manual=active=true;
    resolved=f.poll=false;
    answered=approved=0;
    started=f.tick;
    f.mark("poll-open",0,++round);
    return SI_OK;
}

int Control::reply(Flight& f,const Access& a) {
    if (!needsReply() || !f.grounded() || !f.boarded || !f.checked || !a.ready() ||
        f.habitat.occupants!=Access::seats || !f.habitat.powered) return SI_INTERLOCK;
    replyAt=f.tick;
    f.mark("cabin-confirmed",bit(CM),f.habitat.warnings);
    return SI_OK;
}

int Control::report(Flight& f,unsigned station,bool clear) {
    if (f.phase!=Phase::Pad && f.phase!=Phase::Count) return SI_INTERLOCK;
    if (clear?!canReview(f.tick,station):bool(objections&station)) return SI_INTERLOCK;
    if (clear && station==weather && (f.squall.remaining(f.tick) ||
        padWind(f,launchFrame(f.world())).length()>windLimit)) return SI_INTERLOCK;
    if (clear) objections&=~station;
    else objections|=station;
    manual=true;
    // Retain the original votes in the event stream only. Revoking a
    // clearance requires a new round, even once the veto is withdrawn.
    answered=approved=0;
    resolved=f.poll=false;
    if (active) {
        active=false;
        f.mark("poll-withdrawn",0,round);
    }
    if (clear) f.mark(station==crew?"crew-reviewed":station==weather?"weather-reviewed":"vehicle-reviewed",0,latest.tick);
    else {
        if (station==crew) requestAt=f.tick;
        else if (station==weather) weatherAt=f.tick;
        else vetoAt=f.tick;
        f.mark(station==crew?"crew-no-go":station==weather?"weather-no-go":"vehicle-no-go");
        if (f.phase==Phase::Count && !f.held && f.hold(true)) heldSince=f.tick;
    }
    return SI_OK;
}
} // namespace sitara
