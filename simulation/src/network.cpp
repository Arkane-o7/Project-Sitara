#include "network.hpp"
#include "sitara/api.h"
#include <cmath>

namespace sitara {
const char* name(Exchange stage) {
    switch (stage) {
    case Exchange::Idle: return "idle";
    case Exchange::Queued: return "queued";
    case Exchange::Uplink: return "uplink";
    case Exchange::Readback: return "readback";
    case Exchange::Stored: return "stored";
    case Exchange::Downlink: return "downlink";
    case Exchange::Received: return "received";
    }
    return "unknown";
}

RadioPacket RadioPacket::sample(const Flight& f) {
    const auto& h=f.habitat;
    return {f.tick,-1,0,h.totalPa(),h.co2Pa(),h.charge(),h.kelvin,h.drawnW,h.warnings};
}

Tick Network::delay(double distance) {
    // First receiver tick at or after the whole one-way delay.
    return static_cast<Tick>(std::ceil((data::station_lag+distance/propagation)*hz));
}

bool Network::fresh(Tick now) const {
    return station && latest.station==station && latest.tick>=acquired && now-latest.tick<=3*cadence;
}

bool Network::attending(Tick now) const {
    // Do not fly through a live exchange. After the initial attention
    // window an unanswered request remains on the checklist.
    return stage==Exchange::Uplink || stage==Exchange::Downlink ||
        (stage==Exchange::Readback && now-asked<ticks(30.)) ||
        (stage==Exchange::Received && now-report.received<ticks(5.));
}

void Network::routeSignal(Flight& f) {
    unsigned next=0;
    if (active && f.habitat.radioLive()) {
        for (unsigned i=0;i<stations.size();++i)
            if (stations[i].visible() && (!next || stations[i].range<stations[next-1].range)) next=i+1;
    }
    if (next==station) return;
    if (station) {
        lost=f.tick;
        f.mark("signal-lost",bit(CM),station);
        // The last completed sample stays visible with its true age. A
        // partially received burst cannot be decoded after a dropped link.
        transit={};
        if (stage==Exchange::Uplink || stage==Exchange::Downlink) {
            stage=stage==Exchange::Uplink?Exchange::Queued:Exchange::Stored;
            due=-1;
            ++interruptions;
            f.mark("radio-interrupted",bit(CM),station);
        }
    }
    station=next;
    if (station) {
        acquired=f.tick;
        f.mark("signal-acquired",bit(CM),station);
    }
}

void Network::service(Flight& f) {
    if (!station) return;
    if (due==f.tick) {
        due=-1;
        if (stage==Exchange::Uplink) {
            stage=Exchange::Readback;
            asked=f.tick;
            f.mark("call-received",bit(CM),station);
        } else if (stage==Exchange::Downlink) {
            stage=Exchange::Received;
            report=stored;
            report.received=f.tick;
            stored={};
            ++completed;
            f.mark("readback-received",bit(CM),station);
        }
    }
    const bool up=stage==Exchange::Queued && (!route || station==route);
    if (up || stage==Exchange::Stored) {
        stage=up?Exchange::Uplink:Exchange::Downlink;
        if (up) via=station;
        else stored.station=station;
        sent=f.tick;
        due=f.tick+delay(stations[station-1].range);
        f.mark(up?"uplink-sent":"readback-sent",bit(CM),station);
    }
}

void Network::forecastPasses(const Flight& f) {
    // A separate ballistic planning estimate. The display never uses these
    // times to acquire, route, drop or deliver an actual signal.
    for (auto& site:stations) site.edge=-1;
    planned=f.tick;
    plannedPhase=f.phase;
    if (f.phase!=Phase::Orbit && f.phase!=Phase::Qualify && f.phase!=Phase::Transfer) return;
    const auto prediction=forecast(f.primary.s,f.world(),f.options.j2,Ballistic::from(f));
    const auto end=prediction.path.back().offset;
    for (const auto& pass:prediction.windows) {
        auto& site=stations[pass.station];
        if (site.edge!=-1) continue;
        const double next=site.visible()?pass.end:pass.begin;
        if (next>0. && next<end)
            site.edge=f.tick+static_cast<Tick>(std::ceil(next*hz));
    }
}

void Network::observe(Flight& f) {
    if (!active) {
        if (f.grounded() || f.phase==Phase::Ascent || f.terminal()) return;
        active=true;
    }
    const auto fixed=fixedAt(f.primary.s.r,f.world());
    bool redraw=plannedPhase!=f.phase || f.tick-planned>=ticks(300.);
    for (unsigned i=0;i<sites.size();++i) {
        const auto& site=sites[i];
        auto& a=stations[i];
        const bool above=a.visible();
        const auto east=Z.cross(site.normal).unit();
        const auto relative=fixed-site.normal*(data::radius+site.height);
        a={relative.length(),site.normal.dot(fixed)-(data::radius+site.height),
           east.dot(relative),site.normal.cross(east).dot(relative),a.edge};
        if (above!=a.visible()) {
            redraw=true;
            if (a.visible()) ++passes;
            else if ((stage==Exchange::Queued && (!route || route==i+1)) ||
                     stage==Exchange::Stored) {
                ++missed;
                f.mark("call-missed",bit(CM),i+1);
            }
        }
        if (a.edge!=-1 && f.tick>=a.edge) redraw=true;
    }
    if (redraw) forecastPasses(f);
    routeSignal(f);
    service(f);
    if (transit.received==f.tick) {
        latest=transit;
        transit={};
    }
    sampleTick(f);
}

void Network::sampleTick(const Flight& f) {
    if (station && f.tick%cadence==0) {
        transit=RadioPacket::sample(f);
        transit.station=station;
        transit.received=f.tick+delay(stations[station-1].range);
    }
}

void Network::switched(Flight& f) {
    if (!active) return;
    routeSignal(f);
    service(f);
    // Immediate panel operations at a sampling tick replace the not-yet
    // delivered measurement, in the same manner as the launch desk.
    sampleTick(f);
}

int Network::request(Flight& f,double id) {
    if (id!=std::trunc(id) || id<0 || id>sites.size()) return SI_INVALID;
    if (!active || (stage!=Exchange::Idle && stage!=Exchange::Received)) return SI_INTERLOCK;
    route=static_cast<unsigned>(id);
    queued=f.tick;
    sent=asked=due=-1;
    via=0;
    stage=Exchange::Queued;
    f.mark("call-queued",bit(CM),route);
    service(f);
    return SI_OK;
}
int Network::cancel(Flight& f) {
    if (stage!=Exchange::Queued) return SI_INTERLOCK;
    f.mark("call-cancelled",bit(CM),route);
    stage=Exchange::Idle;
    queued=sent=asked=due=-1;
    route=via=0;
    return SI_OK;
}
int Network::answer(Flight& f) {
    if (stage!=Exchange::Readback || !f.habitat.powered) return SI_INTERLOCK;
    // Store once. A later station may forward this exact sample, including
    // the original clock and caution bits, even if the body has moved on.
    stored=RadioPacket::sample(f);
    stage=Exchange::Stored;
    f.mark("readback-recorded",bit(CM),f.habitat.warnings);
    service(f);
    return SI_OK;
}
} // namespace sitara
