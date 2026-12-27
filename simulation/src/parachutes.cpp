#include "sitara/scalar.hpp"
#include "sitara/flight.hpp"

namespace sitara {
namespace {
Vec3 fan(const Rigid& cm,unsigned index,unsigned count) {
    const double a=tau*index/count;
    return cm.att.q.apply(X*scalar::cos(a)+Y*scalar::sin(a));
}
}

unsigned Rig::openCount() const {
    unsigned open=0;
    for (unsigned i=firstMain;i<coverNode;++i)
        if (fabric[i].linked() && fabric[i].phase==Opening::Full) ++open;
    return open;
}

bool Flight::canopyFault(int fault) {
    if (rig.fault || !fault || fault<-3 || fault>8) return false;
    if (phase!=Phase::Orbit && phase!=Phase::Return && phase!=Phase::Approach && phase!=Phase::Entry) return false;
    rig.fault=fault;
    if (fault<0) rig.fabric[firstMain+static_cast<unsigned>(-fault-1)].delay=6.;
    mark("parachute-fault",bit(CM),fault);
    return true;
}

bool Flight::canDeploy(int stage) const {
    if (stage==1 && phase==Phase::Entry) {
        const double h=primary.s.r.length()-data::radius;
        if (h>data::cover_gate+500. || primary.s.r.dot(primary.s.v)>=0) return false;
        const auto r=read();
        return r.mach<.75 && r.pressure<13000.;
    }
    return stage==2 && phase==Phase::Drogue && tick-rig.drogues>=ticks(5.) &&
           primary.s.r.length()<=data::radius+data::pilot_gate+300.;
}

bool Flight::deployBackup(int stage) {
    if (!canDeploy(stage)) return false;
    if (stage==1) {
        rig.manualCover=tick;
        mark("cover-backup",bit(CM));
        deployCover();
    } else {
        rig.manualPilots=tick;
        mark("pilot-backup",bit(CM));
        deployPilots();
    }
    return true;
}

void Flight::deployCover() {
    if (rig.start>=0 || attached!=bit(CM)) return;
    coast("entry-guidance-end");
    steering.pulse={};
    rig.start=tick;
    transition(Phase::Cover,"cover-mortars",bit(CM));
    const auto intact=aggregate(stores,attached);
    for (unsigned i=0;i<2;++i)
        rig.deploy(i,tick,primary,intact,fan(primary,i,2));
    rig.measure(primary,bodyMass(),tick,descentAir());
}

void Flight::deployPilots() {
    if (phase!=Phase::Drogue || rig.pilots>=0) return;
    const auto intact=aggregate(stores,attached);
    for (unsigned i=firstDrogue;i<firstPilot;++i) {
        rig.fabric[i].released=tick;
        rig.fabric[i].tension=0.;
    }
    mark("drogues-away",bit(CM),primary.s.r.length()-data::radius);
    rig.pilots=tick;
    for (unsigned i=0;i<3;++i)
        rig.deploy(firstPilot+i,tick,primary,intact,fan(primary,i,3));
    transition(Phase::Extraction,"pilot-mortars",bit(CM));
    rig.measure(primary,bodyMass(),tick,descentAir());
}

void Flight::evaluateRig() {
    auto& a=rig;
    const auto intact=aggregate(stores,attached);
    const auto prior=a.fabric;
    a.inflate(primary,tick);
    for (unsigned i=0;i<a.fabric.size();++i) {
        const auto& c=a.fabric[i];
        if (c.phase==prior[i].phase) continue;
        if (c.stretch==tick) mark("lines-taut",bit(CM),i+1);
        if (c.phase==Opening::Reefed) mark("canopy-reefed",bit(CM),i+1);
        if (c.cut==tick) mark("reefing-cut",bit(CM),i+1);
        if (c.full==tick) mark("canopy-full",bit(CM),i+1);
    }
    if (phase==Phase::Cover) {
        if (a.cover<0 && a.fabric[0].stretch>=0 && a.fabric[1].stretch>=0) {
            a.deploy(coverNode,tick,primary,intact,{});
            mark("apex-away",bit(CM),data::cover_kg);
        }
        if (a.cover>=0 && tick-a.cover>=ticks(.65) &&
            (a.nodes[coverNode].r-primary.s.r).length()>8.) {
            a.drogues=tick;
            for (unsigned i=0;i<2;++i)
                a.deploy(firstDrogue+i,tick,primary,intact,fan(primary,i,2));
            transition(Phase::Drogue,"drogue-mortars",bit(CM));
        }
    } else if (phase==Phase::Drogue) {
        const double height=primary.s.r.length()-data::radius;
        if (height<data::pilot_gate && tick-a.drogues>=ticks(5.) && habitat.powered) deployPilots();
    } else if (phase==Phase::Extraction || phase==Phase::Descent) {
        unsigned resolved=0;
        for (unsigned i=0;i<3;++i) {
            auto& pilot=a.fabric[i+firstPilot];
            auto& main=a.fabric[i+firstMain];
            // Every pilot controls its own bag. Link its riser to the bag
            // until main line extension permits the pilot to separate.
            if (main.phase==Opening::Packed && pilot.stretch>=0 && pilot.fill>.5) {
                if (a.mains<0) a.mains=tick;
                if (a.fault>0 && (a.fault & (1<<i))) {
                    // A stuck bag never leaves the capsule. Its extraction
                    // pilot separates when the weak link lets go.
                    main.phase=Opening::Failed;
                    pilot.released=tick;
                    mark("main-jammed",bit(CM),i+1);
                    mark("pilot-away",bit(CM),i+1);
                } else {
                    a.deploy(i+firstMain,tick,primary,intact,pilot.spread);
                    mark("main-extracted",bit(CM),i+1);
                }
            }
            if (main.stretch==tick && pilot.linked()) {
                pilot.released=tick;
                mark("pilot-away",bit(CM),i+1);
            }
            if (main.phase==Opening::Full || main.phase==Opening::Failed) ++resolved;
        }
        const auto open=a.openCount();
        if (phase==Phase::Extraction && (open>=2 || resolved==3)) {
            a.settled=tick;
            transition(Phase::Descent,open>=2?"main-descent":"main-shortfall",bit(CM),open);
        }
    }
    a.measure(primary,bodyMass(),tick,descentAir());
    entry.shield.advance({},dt);
    maxG=std::max(maxG,a.peakG);
}
} // namespace sitara
