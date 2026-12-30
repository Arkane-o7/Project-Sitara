#include "session.hpp"
#include <algorithm>
#include <cmath>

namespace sitara {

AcousticSample AcousticSample::from(const Flight& f,const Readings& r) {
    const auto site=launchFrame(f.world());
    if(f.escape.active()) {
        // For this rehearsal there is no booster noise on the stand.
        // Follow the combined flow centroid while the escape group is
        // attached, then the actual departing shroud. The axial stations
        // and the lateral pitch port match blender/escape.py, in metres.
        const auto& tower=f.detached[ES];
        if(tower.released>=0) {
            const auto motor=f.jettison();
            const auto p=tower.body.s.r+tower.body.att.q.apply(Z*48.46-station(ES));
            return {f.tick-f.launched,site.local(p)-Z*(data::radius+data::deck),
                    motor.force,motor.flow,site.local(tower.body.att.q.apply(X)),
                    site.local(tower.body.att.q.apply(Y)),
                    site.local(windAt(p,f.world(),f.options.wind)),true};
        }
        // The exact ignition knot has zero thrust. Locate its source at
        // the centroid of the first flowing sample without adding energy.
        const auto t=std::max(dt,f.met());
        const double p=r.air.pressure/101325.;
        const auto low=pulse(EscapeMotor::Low,t,p).flow;
        const auto high=4.*pulse(EscapeMotor::High,t,p).flow;
        const auto side=pulse(EscapeMotor::Pitch,t-data::pitch_times_es[0],p).flow;
        const auto offset=low+high+side>0.?
            (Z*(46.35*low+39.59*high+51.15*side)-X*(.572*side))/(low+high+side):Z*46.35;
        const auto nozzle=f.primary.s.r+f.primary.att.q.apply(offset-r.mass.centre);
        return {f.tick-f.launched,site.local(nozzle)-Z*(data::radius+data::deck),
                r.engine.thrust,r.engine.totalFlow(),site.local(f.primary.att.q.apply(X)),
                site.local(f.primary.att.q.apply(Y)),site.local(r.wind),false};
    }
    // Single effective exit plane. Booster pair symmetric, core and upper
    // nozzles offset along the body axis relative to the stack datum.
    const auto& engine=r.engine;
    const double z=engine.firing&boosters?0.:engine.firing&bit(LC)?1.25:
                   engine.firing&bit(CY)?21.47:34.;
    const auto nozzle=f.primary.s.r+f.primary.att.q.apply(Z*z-r.mass.centre);
    return {f.tick-f.launched,site.local(nozzle)-Z*(data::radius+data::deck),
            engine.thrust,engine.totalFlow()};
}

// Retain at most 100 minutes of actual positions per body. Replay and
// branch restore rebuild the same grids, independent of selected views.
void Live::sampleTracks() {
    const auto& f=flight;
    if (f.grounded()) return;
    const bool regular=(f.tick-f.launched)%ticks(20)==0;
    if (!regular && (f.events.empty() || f.events.back().tick!=f.tick)) return;
    const auto sample=[&](unsigned id,Vec3 p) {
        auto& q=traces[id];
        while (!q.empty() && q.front().tick<f.tick-ticks(6000)) q.pop_front();
        q.push_back({f.tick,p});
    };
    if (regular) sample(0,f.primary.s.r);
    for (unsigned i=0;i<Count;++i) {
        const auto& b=f.detached[i];
        if (!f.restrained(i) && b.released>=0 && b.landed<0 && (regular || b.released==f.tick)) sample(i+1,b.body.s.r);
    }
}

void Live::sampleSound() {
    const Flight& f=flight;
    if (f.grounded()) return;
    const Tick age=f.tick-f.launched;
    // Also retain the first rising edge of each abort motor group.
    const auto split=f.detached[ES].released;
    const bool first=f.escape.active() && (age==1 || (split>=0 && f.tick==split+1));
    if (age%5!=0 && !first) return;
    while (!soundPath.empty() && soundPath.front().age<age-ticks(20))
        soundPath.pop_front();
    if (f.primary.s.r.length()>data::radius+86000.) return;
    const auto r=f.read();
    if (r.air.rho>0 && r.air.sound>0)
        soundPath.push_back(AcousticSample::from(f,r));
}

// Every rate evaluates the same physical ticks. Stop before critical windows
// so a player selecting a fast rate still reaches the live action in real time.
double Live::limit() const {
    const auto& f=flight;
    if (paused || f.terminal()) return 0;
    if (f.mobility) return 1;
    if (f.yard.live()) return f.yard.limit();
    if (control.active || control.network.attending(f.tick) || (f.habitat.warnings&~f.habitat.acknowledged)) return 1;
    const double t=f.met();
    if (f.phase==Phase::Deck || f.separating() || (f.held && f.canEscape())) return 1;
    if (f.phase==Phase::Afloat || f.phase==Phase::Secured) {
        const auto& s=f.sea;
        const auto& r=f.rescue;
        const auto age=f.tick-s.touch;
        const auto& b=r.boat;
        const auto& t=r.tow;
        const auto& w=f.well;
        if(w.active()) {
            if(w.drain>=0) {
                if(w.depth<.05 || f.tick-w.drain<ticks(3.) ||
                   (w.resting>=0 && f.tick-w.resting<ticks(4.))) return 1;
                if(w.resting<0 && w.depth<1.38) return 5;
                return 20;
            }
            if(w.closing>=0 && w.closed<0 && w.gateFraction>.1 && w.gateFraction<.9) return 3;
            if(!w.moving || w.ready>=0 || std::abs(w.local.y)<3. ||
               w.local.y<5.-data::well_lane[0] || f.tick-w.begin<ticks(3.)) return 1;
            return std::abs(w.local.y)<12.?3:8;
        }
        if(t.active()) {
            if(!t.deployed() || t.arrived>=0 || !b.limit) return 1;
            if(t.hauling<0) return t.line.rest-t.line.length<2. || f.tick-t.underway<ticks(5.)?1:5;
            if(f.tick-t.hauling<ticks(5.) || t.line.tension>.8*t.capacity ||
               s.upright<0 || s.now.tilt>data::heel_limits[0]) return 1;
            const auto distance=seaRange(b.up,b.goal);
            if(distance<25. || (t.aligned>=0 && f.tick-t.aligned<ticks(4.))) return 1;
            return distance<100.?10:30;
        }
        if(b.out()) {
            if(b.order==BoatOrder::Helm || f.tick-b.started<ticks(3.) || b.sight(f.tick) ||
               (b.lost>=0 && f.tick-b.lost<ticks(3.))) return 1;
            if(b.order==BoatOrder::Recall && seaRange(b.up,r.berth(f.tick))<85.) return 1;
        } else if(role==SI_RECOVERY && std::abs(f.tick-f.dispatchAt())<=ticks(2.)) return 1;
        if((r.first>=0 && f.tick-r.first<ticks(5)) ||
            (r.first<0 && (std::abs(age-ticks(data::contact_grace[0]))<=ticks(3.) ||
                           age>=ticks(data::contact_grace[1]-5.)))) return 1;
        if(f.tick-s.touch<ticks(20) || s.upright<0 || !s.finished(0) ||
           (s.started[1]>=0 && !s.finished(1))) return 1;
        return 10;
    }
    if (f.phase==Phase::Orbit) {
        if (f.manoeuvre.running() ||
            (f.manoeuvre.stop>=0 && f.tick-f.manoeuvre.stop<ticks(3))) return 1;
        if (f.steering.stick.length()>0. || f.steering.attending(f.tick)) return 1;
        if(f.schedule.pending()) {
            const auto prepare=f.schedule.prepare();
            if(f.tick>=f.schedule.plan.at-ticks(10.)) return 1;
            if(f.tick>=prepare-ticks(30.)) {
                if(f.tick<prepare-ticks(25.) || std::abs(f.tick-prepare)<=ticks(3.)) return 1;
                return f.tick<prepare ? 5 : 10;
            }
            if(f.tick>=prepare-ticks(90.)) return 100;
        } else if (f.home.armed>=0 && f.steering.locked>=0) return 1;
        if (f.steering.mode!=Pointing::Drift && f.steering.locked<0) return 10;
    }
    if (f.phase==Phase::Pad && (access.heading>=0 || access.door || access.assist || field.heading>=0)) return 1;
    if (f.grounded() && f.squall.started() && (control.objections&Control::weather))
        return f.squall.remaining(f.tick)?100:1;
    if (f.phase==Phase::Pad || f.held) return 10;
    if (f.phase==Phase::Count) return t< -10 ? 10 : 1;
    if (f.phase==Phase::Ascent) {
        if (f.upperFiring()) {
            const auto el=elements(f.primary.s,data::mu,data::radius);
            const double shortfall=f.transferEnergy-el.energy;
            // Protect the last ~16 m/s on either side of the target.
            // A missed crossing can still run the engine dry.
            if (f.pilot.manualCut && std::abs(shortfall)<130000) return .25;
            if (std::abs(shortfall)<600000) return 1;
        }
        if (f.pilot.stick.length()>0. || (f.pilot.manualStages && f.readyStage()!=StageAction::None)) return 1;
        if (t<=15 || std::abs(t-data::core_start)<3 || std::abs(t-data::booster_span)<5 ||
            std::abs(t-(data::core_start+data::core_span))<7 ||
            (f.cutoff>=0 && seconds(f.tick-f.cutoff)<8)) return 1;
        if ((f.attached&bit(ES)) && f.primary.s.r.length()>data::radius+data::escape_ceiling-4000) return 1;
        return t>320 ? 50 : 15;
    }
    if (f.insertionJets && f.inserting() && (f.pilot.stick.length()>0. ||
        (f.habitat.powered && !f.insertionError().settled()))) return 1;
    if (f.manualBurn) {
        // Give the pilot time to react to the actual guidance crossings,
        // even when a fast warp was requested earlier in the coast.
        const auto el=elements(f.primary.s,data::mu,data::radius);
        const auto guide=f.insertion(el,f.bodyMass().kg);
        if (f.phase==Phase::Transfer && guide.ascending && guide.igniteIn<=12.) return 1;
        if (f.phase==Phase::Circularize && guide.deltaV<=3.) return 1;
    }
    if (f.phase==Phase::Transfer) return f.primary.s.v.dot(f.primary.s.r.unit())<25 ? 5 : 500;
    if (f.phase==Phase::Circularize) return 10;
    if (f.phase==Phase::Qualify) return 1000;
    if (f.phase==Phase::Deboost) {
        const double elapsed=seconds(f.tick-f.home.start);
        return elapsed<4. || elapsed>f.home.plan.burn-5.?1:25;
    }
    if (f.phase==Phase::Return) {
        const double altitude=f.primary.s.r.length()-data::radius;
        if (f.tick-f.home.stop<ticks(4) || altitude<data::service_drop+1800) return 1;
        return altitude<data::service_early+2000?10:100;
    }
    if (f.phase==Phase::Approach)
        return f.tick-f.home.split<ticks(5) || f.primary.s.r.length()<data::radius+data::entry_level+2000?1:25;
    if (f.suspended()) {
        const double h=f.primary.s.r.length()-data::radius;
        if (f.phase==Phase::Drogue)
            return f.tick-f.rig.drogues<ticks(8.) || h<data::pilot_gate+550.?1:5;
        if (f.phase==Phase::Descent) {
            const auto& rig=f.rig;
            const double clearance=f.approachHeight();
            if (f.tick-rig.settled<ticks(8.) || rig.openCount()<2 || clearance<90.) return 1;
            return clearance<400.?5:20;
        }
        return 1;
    }
    if (f.phase==Phase::Entry) {
        const auto& e=f.entry;
        if (f.tick-f.home.entry<ticks(5) || (e.loss>=0 && f.tick-e.loss<ticks(5)) ||
            (e.clear>=0 && f.tick-e.clear<ticks(5))) return 1;
        if ((e.loss<0 && e.loads.heat>.90*data::blackout_flux) ||
            (e.blackout && (e.loads.heat<.95*data::blackout_flux ||
                            f.read().relative.length()<.91*data::blackout_speed)) ||
            (e.shield.left()<.01 && e.loads.heat>0) ||
            f.primary.s.r.length()<data::radius+9000.) return 1;
        return 10;
    }
    return 1000;
}
double Live::effective() const { return std::min(requested,limit()); }

bool Live::canCoast() const {
    return role==SI_PILOT && flight.phase==Phase::Orbit && !flight.schedule.pending() &&
           flight.home.armed<0 && limit()>=100.;
}

bool Live::canUnbuckle() const {
    const auto& f=flight;
    return !f.mobility && coastEnd<0 && canCoast() && f.steering.mode==Pointing::Drift &&
           f.primary.att.rate.length()<.1*rad && f.boarded && f.checked && access.ready() &&
           f.habitat.occupants==Access::seats && f.habitat.powered && !f.habitat.warnings;
}

void Live::secure() {
    auto& m=flight.mobility;
    access.restraints|=1u<<(m.seat-1);
    flight.mark("crew-restrained",bit(CM),m.seat);
    if(m.nextCrew) {
        crew=m.nextCrew;
        flight.mark("crew-changed",bit(CM),crew);
    }
    m={};
}

void Live::stepCabin() {
    auto& m=flight.mobility;
    if(!m) return;
    if((!flight.habitat.powered || flight.habitat.warnings) && m.goal!=CabinMotion::Seat)
        m.recall();
    if(m.step(flight.bodyMass().kg)) flight.mark("crew-caught",bit(CM),m.seat);
    if(!m.moving() && m.goal==CabinMotion::Seat && m.hip.z==m.origin().z) secure();
}

int Live::moveCrew(double value) {
    auto& m=flight.mobility;
    if(value!=std::trunc(value) || value<0 || value>9) return SI_INVALID;
    if(value==0) {
        if(!canUnbuckle()) return SI_INTERLOCK;
        m.release(crew);
        access.restraints&=~(1u<<(crew-1));
        requested=std::min(requested,1.);
        flight.mark("crew-released",bit(CM),crew);
        return SI_OK;
    }
    if(!m || !m.order(static_cast<unsigned>(value))) return SI_INTERLOCK;
    if(value==7) secure();
    else flight.mark(value==5?"crew-grip":value>=6?"crew-assist":"crew-push",bit(CM),value);
    return SI_OK;
}

void Live::updateCoast(bool cancel) {
    if (coastEnd<0 || (paused && !cancel)) return;
    const bool reached=flight.tick>=coastEnd;
    if (!cancel && !reached && canCoast()) return;
    coastEnd=-1;
    requested=1.;
    flight.mark(reached?"coast-arrived":"coast-cancelled");
}

int Live::apply(const Command& c) {
    auto& f=flight;
    if(f.phase==Phase::Recovered) return SI_INTERLOCK;
    if (c.action==SI_PAUSE || c.action==SI_RESUME) {
        if (paused==(c.action==SI_PAUSE)) return SI_INTERLOCK;
        paused=!paused;
        if (paused) { f.pilot.stick={}; f.steering.stick={}; }
        f.mark(paused ? "paused":"resumed");
        return SI_OK;
    }
    if (c.action==SI_RATE) {
        if (c.value<0.01 || c.value>10000) return SI_INVALID;
        if (f.mobility && c.value>1.) return SI_INTERLOCK;
        updateCoast(true);
        requested=c.value;
        f.mark("rate-requested",0,c.value);
        return SI_OK;
    }
    if (c.action==SI_COAST_TO) {
        if (role!=SI_PILOT || c.actor!=role || c.target!=SI_CLOCK) return SI_FORBIDDEN;
        if (!c.value) {
            if (coastEnd<0) return SI_INTERLOCK;
            updateCoast(true);
            return SI_OK;
        }
        if (c.value!=std::trunc(c.value) || c.value<=f.tick ||
            c.value>maxTick || c.value>f.tick+ticks(7200)) return SI_INVALID;
        if (coastEnd>=0 || !canCoast()) return SI_INTERLOCK;
        coastEnd=static_cast<Tick>(c.value);
        requested=1000.;
        f.mark("coast-started",0,seconds(coastEnd-f.tick));
        return SI_OK;
    }
    if (c.action==SI_ROLE) {
        if (c.actor!=role) return SI_FORBIDDEN;
        if (c.value!=std::trunc(c.value) || c.value<static_cast<double>(SI_PILOT) ||
            (c.value>static_cast<double>(SI_OBSERVER) && c.value!=static_cast<double>(SI_COMMS) &&
             c.value!=static_cast<double>(SI_RECOVERY) && c.value!=static_cast<double>(SI_CREW_SYSTEMS) &&
             c.value!=static_cast<double>(SI_WEATHER) && c.value!=static_cast<double>(SI_DYNAMICS))) return SI_INVALID;
        if (c.value==static_cast<double>(SI_RECOVERY) && !f.recoveryAvailable()) return SI_INTERLOCK;
        if (c.value==static_cast<double>(SI_COMMS) && !control.network.active) return SI_INTERLOCK;
        if (paused || c.value==role) return SI_INTERLOCK;
        if (f.mobility) f.mobility.recall();
        access.heading=-1;
        field.leave();
        f.cutManoeuvre("handover");
        f.steering.stick={};
        if (f.pilot.mode || f.pilot.manualStages || f.pilot.manualCut || f.manualBurn) {
            f.pilot={};
            f.manualBurn=false;
            f.mark("flight-delegated");
        }
        role=static_cast<unsigned>(c.value);
        f.mark("role-changed",0,role);
        return SI_OK;
    }
    if (paused || f.terminal()) return SI_INTERLOCK;
    if (c.action==SI_PREPARE || c.action==SI_SUIT_FAULT) {
        const bool injection=c.action==SI_SUIT_FAULT;
        if (c.target!=SI_SERVICE || (injection ? c.actor!=SI_INSTRUCTOR :
             (role!=SI_PILOT || c.actor!=role))) return SI_FORBIDDEN;
        if (std::trunc(c.value)!=c.value || c.value<(injection?1.:0.) ||
            c.value>(injection?3.:11.)) return SI_INVALID;
        if (f.phase!=Phase::Pad || f.boarded || f.yard.live() || field.at ||
            access.direction || access.heading>=0 || access.upstairs || !access.sealed()) return SI_INTERLOCK;
        if (injection) return preparation.fault(f,static_cast<unsigned>(c.value));
        if (c.value==0 && (access.feet.x!=0 || access.feet.y!=4.25)) return SI_INTERLOCK;
        return preparation.order(f,crew,static_cast<int>(c.value));
    }
    if (preparation.active && (c.action==SI_WORKS || c.action==SI_FIELD || c.action==SI_BOARD ||
        c.action==SI_USE || c.action==SI_WALK || c.action==SI_HATCH)) return SI_INTERLOCK;
    if(c.action==SI_FIELD) {
        if(c.target!=SI_SERVICE || c.actor!=role || (role!=SI_PILOT && role!=SI_ENGINEER)) return SI_FORBIDDEN;
        if(c.value<0 || c.value>Field::count || c.value!=std::trunc(c.value)) return SI_INVALID;
        if(f.yard.live() || f.phase!=Phase::Pad || f.boarded || access.direction ||
           access.heading>=0 || !access.sealed()) return SI_INTERLOCK;
        if(!field.at && !c.value) return SI_INTERLOCK;
        if(role!=SI_ENGINEER) {
            role=SI_ENGINEER;
            f.mark("role-changed",0,role);
        }
        return field.visit(f,static_cast<unsigned>(c.value));
    }
    if(c.action==SI_WORKS) {
        if(field.at) return SI_INTERLOCK;
        if(c.target!=SI_RANGE || c.actor!=role) return SI_FORBIDDEN;
        if(c.value<0 || c.value>8 || std::trunc(c.value)!=c.value) return SI_INVALID;
        if(c.value==0.) {
            if(role!=SI_PILOT && role!=SI_ENGINEER) return SI_FORBIDDEN;
            if(access.manual || control.manual || control.active || !access.sealed() ||
               access.heading>=0 || access.direction || !f.beginWorks()) return SI_INTERLOCK;
            role=SI_ENGINEER;
            f.mark("role-changed",0,role);
            return SI_OK;
        }
        if(role!=SI_ENGINEER) return SI_FORBIDDEN;
        return f.directWorks(static_cast<unsigned>(c.value))?SI_OK:SI_INTERLOCK;
    }
    if (f.yard.live()) return SI_INTERLOCK;
    if (c.action==SI_SQUALL) {
        if (c.actor!=SI_INSTRUCTOR || c.target!=SI_RANGE) return SI_FORBIDDEN;
        if (c.value!=0.) return SI_INVALID;
        if (!f.canStartSquall() || (control.objections&Control::weather)) return SI_INTERLOCK;
        const int result=control.report(f,Control::weather,false);
        if (result!=SI_OK) return result;
        f.squall.onset=f.tick;
        f.squall.offset=500.+double(f.seed%601u);
        f.mark("squall-start",0,f.squall.offset);
        return SI_OK;
    }
    if(c.action==SI_ESCAPE) {
        if(c.value==0. || c.value==1.) {
            if(c.actor!=SI_INSTRUCTOR || c.target!=SI_RANGE) return SI_FORBIDDEN;
            if (f.squall.started()) return SI_INTERLOCK;
            return f.escapeDrill(c.value==1.)?SI_OK:SI_INTERLOCK;
        }
        if(c.value!=2.) return SI_INVALID;
        if(c.actor!=role || !((role==SI_PILOT && c.target==SI_CAPSULE) ||
                              (role==SI_DIRECTOR && c.target==SI_RANGE))) return SI_FORBIDDEN;
        if(!access.ready() || (role==SI_DIRECTOR && (!control.contact || !f.radioLive())) ||
           !f.startEscape()) return SI_INTERLOCK;
        control.heldSince=-1;
        control.active=control.resolved=false;
        sampleTracks();
        sampleSound();
        return SI_OK;
    }
    if (c.action==SI_TOW_FAULT) {
        if(c.actor!=SI_INSTRUCTOR || c.target!=SI_VESSEL) return SI_FORBIDDEN;
        if(c.value<=0. || c.value>=1.) return SI_INVALID;
        return f.weakenTow(c.value)?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_DELAY) {
        if(c.actor!=SI_INSTRUCTOR || c.target!=SI_VESSEL) return SI_FORBIDDEN;
        if(c.value<=0. || c.value>data::boat_schedule[1] || c.value!=std::trunc(c.value)) return SI_INVALID;
        return f.delayBoat(c.value)?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_STATION) {
        if(c.actor!=SI_INSTRUCTOR || c.target!=SI_RANGE) return SI_FORBIDDEN;
        if(c.value!=0. && c.value!=1.) return SI_INVALID;
        return f.placeShip(c.value==1.)?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_AID_FAULT) {
        if(c.actor!=SI_INSTRUCTOR || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        if(c.value<1. || c.value>3. || std::trunc(c.value)!=c.value) return SI_INVALID;
        return f.faultAids(static_cast<unsigned>(c.value))?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_SWELL) {
        if(c.actor!=SI_INSTRUCTOR || c.target!=SI_RANGE) return SI_FORBIDDEN;
        if(c.value<0. || c.value>3.) return SI_INVALID;
        return f.setSwell(c.value)?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_FLOAT_FAULT) {
        if(c.actor!=SI_INSTRUCTOR || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        if(c.value<1. || c.value>63. || std::trunc(c.value)!=c.value) return SI_INVALID;
        return f.faultFloats(static_cast<unsigned>(c.value))?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_CANOPY_FAULT) {
        if (c.actor!=SI_INSTRUCTOR || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        if (std::trunc(c.value)!=c.value || c.value==0 || c.value<-3 || c.value>8) return SI_INVALID;
        return f.canopyFault(static_cast<int>(c.value))?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_SHIELD) {
        if (c.actor!=SI_INSTRUCTOR || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        if (c.value<=0 || c.value>=1) return SI_INVALID;
        if ((f.phase!=Phase::Orbit && f.phase!=Phase::Return && f.phase!=Phase::Approach) ||
            f.entry.shield.fraction<1.) return SI_INTERLOCK;
        f.entry.shield.fraction=c.value;
        f.mark("shield-damaged",bit(CM),c.value);
        return SI_OK;
    }
    if (c.action==SI_TIDAL) {
        if (c.actor!=SI_INSTRUCTOR || c.target!=SI_RANGE) return SI_FORBIDDEN;
        if (c.value!=0 && c.value!=1) return SI_INVALID;
        if (f.phase!=Phase::Orbit || f.options.tidal==(c.value==1)) return SI_INTERLOCK;
        f.options.tidal=c.value==1;
        f.mark("gravity-gradient",module,c.value);
        return SI_OK;
    }
    if (c.action==SI_PITCH_FAULT) {
        if (c.actor!=SI_INSTRUCTOR || c.target!=SI_RANGE) return SI_FORBIDDEN;
        if (c.value==0 || std::abs(c.value)>8) return SI_INVALID;
        if (f.phase!=Phase::Pad || f.options.pitchBias!=data::pitch_trim) return SI_INTERLOCK;
        f.options.pitchBias+=c.value*rad;
        f.mark("pitch-fault",0,c.value);
        return SI_OK;
    }
    if (c.action==SI_CUTOFF) {
        if (c.actor!=SI_INSTRUCTOR || c.target!=SI_UPPER) return SI_FORBIDDEN;
        if (c.value< data::core_start+data::core_span+data::upper_delay || c.value>1100) return SI_INVALID;
        if (f.met()>=c.value || f.cutoff>=0 || f.options.earlyCutoff>=0) return SI_INTERLOCK;
        f.options.earlyCutoff=c.value;
        f.mark("cutoff-armed",bit(CY),c.value);
        return SI_OK;
    }
    if (c.actor==SI_OBSERVER || c.actor==SI_INSTRUCTOR || c.actor!=role) return SI_FORBIDDEN;
    if (c.action==SI_MOBILITY) {
        if (role!=SI_PILOT || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        return moveCrew(c.value);
    }
    if (f.mobility && (c.action==SI_MANOEUVRE || c.action==SI_PLANE_BURN || c.action==SI_RETURN ||
        c.action==SI_WINDOW || c.action==SI_POINTING || c.action==SI_TRIM || c.action==SI_SLEW ||
        c.action==SI_CIRCUIT || c.action==SI_RESTRAIN)) return SI_INTERLOCK;
    if (c.action==SI_MANOEUVRE || c.action==SI_PLANE_BURN) {
        if (role!=SI_PILOT || c.target!=SI_SERVICE) return SI_FORBIDDEN;
        if (std::trunc(c.value)!=c.value || std::abs(c.value)>ManoeuvrePlan::limit) return SI_INVALID;
        const auto axis=c.action==SI_PLANE_BURN?BurnAxis::Normal:BurnAxis::Tangent;
        return f.fireManoeuvre(static_cast<int>(c.value),axis)?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_SLEW) {
        if (role!=SI_PILOT || c.target!=SI_SERVICE) return SI_FORBIDDEN;
        if (std::trunc(c.value)!=c.value || std::abs(c.value)>AscentControl::full) return SI_INVALID;
        auto& a=f.steering;
        if (f.phase!=Phase::Orbit || a.mode!=Pointing::Hold || f.home.armed>=0 ||
            !f.habitat.powered || f.stores[SM]<=0) return SI_INTERLOCK;
        a.stick=AscentControl::axes(static_cast<int>(c.value));
        if (c.value!=0.) {
            a.locked=-1;
            a.stable=0;
        }
        return SI_OK;
    }
    if (c.action==SI_UPPER_BURN) {
        if (role!=SI_PILOT || c.target!=SI_UPPER) return SI_FORBIDDEN;
        if (c.value!=std::trunc(c.value) || c.value<0 || c.value>2) return SI_INVALID;
        return f.orderUpper(static_cast<unsigned>(c.value)) ? SI_OK : SI_INTERLOCK;
    }
    if (c.action==SI_INSERTION) {
        if (role!=SI_PILOT || c.target!=SI_SERVICE) return SI_FORBIDDEN;
        if (c.value!=std::trunc(c.value) || c.value<0 || c.value>3) return SI_INVALID;
        return f.orderBurn(static_cast<unsigned>(c.value)) ? SI_OK : SI_INTERLOCK;
    }
    if (c.action==SI_AUTHORITY || c.action==SI_STICK || c.action==SI_STAGE) {
        if (role!=SI_PILOT || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        if (std::trunc(c.value)!=c.value) return SI_INVALID;
        auto& p=f.pilot;
        if (f.inserting() && (!f.habitat.powered || f.stores[SM]<=0.)) return SI_INTERLOCK;
        if (c.action==SI_STICK) {
            if (std::abs(c.value)>AscentControl::full) return SI_INVALID;
            if (!p.mode || !f.steerable() || f.grounded()) return SI_INTERLOCK;
            p.stick=AscentControl::axes(static_cast<int>(c.value));
            return SI_OK;
        }
        if (c.value<0. || c.value>2.) return SI_INVALID;
        if (!f.steerable()) return SI_INTERLOCK;
        if (c.action==SI_AUTHORITY) {
            if (p.mode==c.value) return SI_INTERLOCK;
            f.takeover(static_cast<unsigned>(c.value));
        } else {
            if (f.inserting() || f.upperStart>=0) return SI_INTERLOCK;
            if (c.value==2) return p.manualStages && f.stage()?SI_OK:SI_INTERLOCK;
            if (p.manualStages==(c.value==1)) return SI_INTERLOCK;
            p.manualStages=c.value==1;
            f.mark("manual-stages",0,c.value);
        }
        return SI_OK;
    }
    if (c.action==SI_CREW_REPORT) {
        if (role!=SI_CREW_SYSTEMS || c.target!=SI_RANGE) return SI_FORBIDDEN;
        if (c.value!=0 && c.value!=1) return SI_INVALID;
        return control.report(f,Control::crew,c.value==1);
    }
    if (c.action==SI_WEATHER_REPORT) {
        if (role!=SI_WEATHER || c.target!=SI_RANGE) return SI_FORBIDDEN;
        if (c.value!=0 && c.value!=1) return SI_INVALID;
        return control.report(f,Control::weather,c.value==1);
    }
    if (c.action==SI_TRACK) {
        if (role!=SI_DYNAMICS || c.target!=SI_RANGE) return SI_FORBIDDEN;
        if (c.value<0 || c.value>static_cast<double>(Count) || c.value!=std::trunc(c.value)) return SI_INVALID;
        return control.dynamics.select(f,static_cast<unsigned>(c.value));
    }
    if (c.action==SI_FLAG_PATH) {
        if (c.value!=0 && c.value!=1) return SI_INVALID;
        if (c.target!=SI_RANGE || role!=(c.value?SI_DIRECTOR:SI_DYNAMICS)) return SI_FORBIDDEN;
        return control.dynamics.report(f,c.value==1);
    }
    if (role==SI_CREW_SYSTEMS || role==SI_WEATHER || role==SI_DYNAMICS) return SI_FORBIDDEN;
    if (c.action==SI_CHECK_CABIN) {
        if (role!=SI_PILOT || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        return c.value==0?control.reply(f,access):SI_INVALID;
    }
    if (c.action==SI_CALL || c.action==SI_CANCEL_CALL) {
        if (role!=SI_COMMS || c.target!=SI_RANGE) return SI_FORBIDDEN;
        if (c.action==SI_CALL) return control.network.request(f,c.value);
        return c.value==0?control.network.cancel(f):SI_INVALID;
    }
    if(c.action==SI_EXIT) {
        const bool cabin=role==SI_PILOT && c.target==SI_CAPSULE;
        if(!cabin && !(role==SI_RECOVERY && c.target==SI_VESSEL)) return SI_FORBIDDEN;
        if(c.value<1 || c.value>5 || c.value!=std::trunc(c.value)) return SI_INVALID;
        const auto action=static_cast<unsigned>(c.value);
        if(cabin && action>=3 && action-2!=crew) return SI_FORBIDDEN;
        if(!f.exitCommand(action)) return SI_INTERLOCK;
        access.followEgress(f.egress);
        return SI_OK;
    }
    if(c.action==SI_WELL) {
        if(role!=SI_RECOVERY || c.target!=SI_VESSEL) return SI_FORBIDDEN;
        if(c.value<1 || c.value>6 || std::trunc(c.value)!=c.value) return SI_INVALID;
        return f.wellCommand(static_cast<unsigned>(c.value))?SI_OK:SI_INTERLOCK;
    }
    if(c.action==SI_RECOVER || c.action==SI_HELM || c.action==SI_BOAT_SPEED) {
        if(role!=SI_RECOVERY || c.target!=SI_VESSEL) return SI_FORBIDDEN;
        if(c.action==SI_HELM) {
            if(c.value<0. || c.value>=360.) return SI_INVALID;
            return f.steerBoat(c.value)?SI_OK:SI_INTERLOCK;
        }
        if(c.action==SI_BOAT_SPEED) {
            if(c.value<0. || c.value>data::boat_speeds[0]) return SI_INVALID;
            return f.throttleBoat(c.value)?SI_OK:SI_INTERLOCK;
        }
        if(c.value<1. || c.value>6. || c.value!=std::trunc(c.value)) return SI_INVALID;
        if(c.value==5.) return f.sendSwimmer()?SI_OK:SI_INTERLOCK;
        if(c.value==6.) return f.beginTow()?SI_OK:SI_INTERLOCK;
        return f.orderBoat(static_cast<BoatOrder>(static_cast<unsigned>(c.value)))?SI_OK:SI_INTERLOCK;
    }
    if (role==SI_COMMS || role==SI_RECOVERY) return SI_FORBIDDEN;
    if (c.action==SI_AIDS) {
        if(role!=SI_PILOT || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        if(c.value<0. || c.value>3. || std::trunc(c.value)!=c.value) return SI_INVALID;
        return f.setAids(static_cast<unsigned>(c.value))?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_INFLATE) {
        if(role!=SI_PILOT || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        if(c.value!=1. && c.value!=2.) return SI_INVALID;
        return f.inflateBank(static_cast<unsigned>(c.value)-1)?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_BACKUP) {
        if (role!=SI_PILOT || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        if (c.value!=1. && c.value!=2.) return SI_INVALID;
        return f.deployBackup(static_cast<int>(c.value))?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_BANK) {
        if (role!=SI_PILOT || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        if (std::abs(c.value)>90.) return SI_INVALID;
        if (!f.canBank() || f.entry.bank==c.value*rad) return SI_INTERLOCK;
        f.entry.bank=c.value*rad;
        f.steering.locked=-1;
        f.steering.stable=0;
        f.mark("entry-bank",bit(CM),c.value);
        return SI_OK;
    }
    if (c.action==SI_WINDOW) {
        if(role!=SI_PILOT || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        if(c.value!=std::trunc(c.value) || c.value<0. || c.value>3.) return SI_INVALID;
        const bool done=c.value==0?f.clearWindow():c.value==3?f.approveWindow():f.chooseWindow(c.value==2);
        return done?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_RETURN) {
        if (role!=SI_PILOT || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        if (c.value!=std::trunc(c.value) || c.value<0 || c.value>3) return SI_INVALID;
        const bool accepted=c.value==0?f.cancelReturn():c.value==1?f.armReturn():
                            c.value==2?f.commitReturn():f.separateService();
        return accepted?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_POINTING || c.action==SI_TRIM) {
        if (role!=SI_PILOT || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        if (c.value!=std::trunc(c.value)) return SI_INVALID;
        if (c.action==SI_POINTING) {
            if (c.value<0 || c.value>static_cast<int>(Pointing::Antinormal)) return SI_INVALID;
            const auto mode=static_cast<Pointing>(static_cast<int>(c.value));
            if (!orbitalTarget(mode)) return SI_INVALID;
            return f.point(mode)?SI_OK:SI_INTERLOCK;
        }
        if (c.value==0 || std::abs(c.value)>3) return SI_INVALID;
        return f.trim(static_cast<int>(c.value))?SI_OK:SI_INTERLOCK;
    }
    if (c.action==SI_READBACK) {
        if (role!=SI_PILOT || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        return c.value==0?control.network.answer(f):SI_INVALID;
    }
    if (c.action==SI_POLL) {
        if (role!=SI_DIRECTOR || c.target!=SI_RANGE) return SI_FORBIDDEN;
        return control.poll(f);
    }
    if (c.action==SI_VEHICLE_REPORT) {
        if (role!=SI_ENGINEER || c.target!=SI_RANGE) return SI_FORBIDDEN;
        if (c.value!=0 && c.value!=1) return SI_INVALID;
        return control.report(f,Control::vehicle,c.value==1);
    }
    if (c.action==SI_CREW) {
        if (role!=SI_PILOT) return SI_FORBIDDEN;
        if (c.value!=std::trunc(c.value) || c.value<1 || c.value>3) return SI_INVALID;
        if(f.phase==Phase::Deck && !(f.habitat.occupants & (1u<<(static_cast<unsigned>(c.value)-1))))
            return SI_INTERLOCK;
        if(f.mobility) {
            if(c.value==crew || c.value==f.mobility.nextCrew) return SI_INTERLOCK;
            f.mobility.recall(static_cast<unsigned>(c.value));
            f.mark("crew-queued",bit(CM),c.value);
            return SI_OK;
        }
        crew=static_cast<unsigned>(c.value);
        f.mark("crew-changed",bit(CM),c.value);
        return SI_OK;
    }
    if (c.action==SI_CIRCUIT || c.action==SI_ACKNOWLEDGE) {
        if (role!=SI_PILOT || c.target!=SI_CAPSULE) return SI_FORBIDDEN;
        if (f.grounded() || f.phase==Phase::Ascent ||
            (f.phase==Phase::Deck && !(f.habitat.occupants&(1u<<(crew-1))))) return SI_INTERLOCK;
        auto& h=f.habitat;
        if (c.action==SI_ACKNOWLEDGE) {
            if (c.value!=0) return SI_INVALID;
            if (h.warnings==h.acknowledged) return SI_INTERLOCK;
            h.acknowledge();
            f.mark("cabin-ack",bit(CM),h.acknowledged);
        } else {
            const double code=std::abs(c.value);
            if (code!=std::trunc(code) || code<1 || code>static_cast<double>(ReserveDevice)) return SI_INVALID;
            const auto id=static_cast<unsigned>(code);
            if (id&(id-1)) return SI_INVALID;
            const auto device=static_cast<Device>(id);
            if (h.enabled(device)==(c.value>0)) return SI_INTERLOCK;
            if (!h.onService && (device==ReserveDevice || device==ArrayDevice)) return SI_INTERLOCK;
            f.switchDevice(device,c.value>0);
            control.network.switched(f);
            if (!f.radioLive()) control.loseRadio();
        }
        return SI_OK;
    }
    if (c.action==SI_WALK || c.action==SI_USE) {
        if (field.at && c.actor==SI_ENGINEER && c.target==SI_SERVICE) {
            if (f.boarded || f.phase!=Phase::Pad) return SI_INTERLOCK;
            return c.action==SI_WALK?field.move(c.value):field.measure(f);
        }
        if (c.target!=SI_SERVICE || c.actor!=SI_PILOT) return SI_FORBIDDEN;
        if (f.boarded || f.phase!=Phase::Pad) return SI_INTERLOCK;
        return c.action==SI_WALK?access.move(c.value):access.use(f,crew);
    }
    if (c.action==SI_HATCH || c.action==SI_RESTRAIN) {
        if (c.target!=SI_CAPSULE || c.actor!=SI_PILOT) return SI_FORBIDDEN;
        if(f.phase==Phase::Deck) {
            const auto ok=c.action==SI_HATCH?f.exitCommand(2):f.releaseSeat(crew);
            if(!ok) return SI_INTERLOCK;
            access.followEgress(f.egress);
            return SI_OK;
        }
        return c.action==SI_HATCH?access.operateDoor(f):access.fasten(f,crew);
    }
    if (c.target!=SI_CAPSULE && c.target!=SI_RANGE) return SI_INVALID;
    if ((c.action==SI_READY || c.action==SI_BOARD) &&
        (c.actor!=SI_PILOT || c.target!=SI_CAPSULE)) return SI_FORBIDDEN;
    if (c.action==SI_SCRUB && c.actor!=SI_DIRECTOR) return SI_FORBIDDEN;
    if (c.actor==SI_ENGINEER && c.action!=SI_HOLD) return SI_FORBIDDEN;
    if (c.action==SI_COUNT || c.action==SI_RELEASE) {
        // The original crew shortcut delegates the poll to the local
        // controller. Once called manually, the director must close it.
        if (control.manual && role!=SI_DIRECTOR) return SI_FORBIDDEN;
        if ((control.manual || (role==SI_DIRECTOR && c.action==SI_COUNT)) &&
            !control.cleared(f.tick)) return SI_INTERLOCK;
        if (Control::checks(f,access,control.contact)!=Control::all) return SI_INTERLOCK;
    }
    bool ok=false;
    switch (c.action) {
    case SI_BOARD:
        if (access.direction || !access.sealed()) return SI_INTERLOCK;
        ok=f.board();
        if (ok) {
            access.heading=-1;
            access.restraints=Access::seats;
        }
        break;
    case SI_READY: ok=access.ready() && f.ready(); break;
    case SI_COUNT: ok=access.ready() && f.start(); break;
    case SI_HOLD: ok=f.hold(true); break;
    case SI_RELEASE: ok=f.hold(false); break;
    case SI_SCRUB:
        ok=f.scrub();
        if (ok) {
            control.heldSince=-1;
            control.active=control.resolved=false;
        }
        break;
    default: return SI_INVALID;
    }
    if (ok && c.action==SI_HOLD) control.heldSince=f.tick;
    if (ok && c.action==SI_RELEASE) control.heldSince=-1;
    return ok ? SI_OK : SI_INTERLOCK;
}

} // namespace sitara

using namespace sitara;
si_session::si_session(std::uint32_t seed,std::uint32_t runId,std::uint32_t branchId)
    : run(runId),branch(branchId) {
    state.flight.seed=state.random=seed;
    state.control.acquire(state.flight,state.access);
}

std::size_t si_session::escapeCommand() const {
    const auto& f=state.flight;
    if(f.phase!=Phase::Failed || !f.escape.active())return log.size();
    // Scheduled commands have their own issuance time. A command already
    // pending at this decision must never be silently removed from the log.
    for(std::size_t i=0;i<log.size();++i) {
        const auto& c=log[i];
        if(c.action==SI_ESCAPE && c.value==2 && c.issued==f.escape.fired && c.at==c.issued)
            return i;
    }
    return log.size();
}

Boundary& si_session::protect(Tick tick,Phase previous) {
    if(edgeCount==edges.size()) {
        std::move(edges.begin()+1,edges.end(),edges.begin());
        --edgeCount;
    }
    edges[edgeCount++]={tick,log.size(),previous,state.flight.phase};
    continueHere=true;
    return edges[edgeCount-1];
}

int si_session::send(Command c) {
    edgeCount=0;
    continueHere=false;
    const auto old=state.flight.phase;
    if (!c.sequence || (!log.empty() && c.sequence<=log.back().sequence)) return SI_SEQUENCE;
    if (c.issued!=state.flight.tick || c.at>maxTick || !std::isfinite(c.value) ||
        c.action<SI_BOARD || c.action>SI_MOBILITY ||
        c.target<SI_CAPSULE || c.target>SI_VESSEL || c.actor<SI_PILOT || c.actor>SI_DYNAMICS)
        return SI_INVALID;
    if (c.at<c.issued) return SI_PAST;
    if (state.flight.phase==Phase::Recovered) return SI_INTERLOCK;
    if (log.size()>=maxCommands) return SI_FULL;
    if (c.at==c.issued) {
        const auto& yard=state.flight.yard;
        const bool idle=c.action==SI_WORKS && yard.live() && !yard.running;
        const bool checked=idle && yard.approved();
        const int result=state.apply(c);
        if (result!=SI_OK) return result;
        state.updateCoast();
        // Put the player at the controls before motion, retaining any checks
        // and feed choices. A handover during an existing run is not a start.
        if (idle && yard.running) {
            auto& edge=protect(c.issued,old);
            edge.work=yard.job;
            edge.checked=checked;
            edge.delegated=yard.automatic;
        }
        if (state.control.transit.tick==c.at) state.control.acquire(state.flight,state.access);
    } else {
        auto& queue=state.pending;
        if (queue.size()>=maxPending) return SI_FULL;
        auto j=std::upper_bound(queue.begin(),queue.end(),c.at,
            [](Tick tick,const Command& item){return tick<item.at;});
        queue.insert(j,c);
    }
    // The previous phase at the same tick excludes this command. By
    // contrast a transition while advancing retains all issued commands.
    if(state.flight.phase!=old) protect(c.issued,old);
    log.push_back(c);
    // High-frequency locomotion and analogue input use the periodic
    // clock, with an immediate checkpoint on coming to rest.
    if((c.action!=SI_WALK && c.action!=SI_HELM && c.action!=SI_BOAT_SPEED && c.action!=SI_STICK &&
        c.action!=SI_SLEW) || c.value==0)
        continueHere=true;
    return SI_OK;
}

Tick si_session::advance(Tick limit,std::uint32_t stop) {
    edgeCount=0;
    continueHere=false;
    auto& f=state.flight;
    if (limit<f.tick || limit>maxTick || (stop & ~(SI_STOP_EVENT|SI_STOP_RATE))) return -1;
    const double rate=state.effective();
    const auto first=f.events.size();
    const auto start=f.tick;
    while (f.tick<limit && !state.paused && !f.terminal()) {
        const auto old=f.phase;
        const auto job=f.yard.job;
        f.step();
        state.stepCabin();
        if (job==Job::Cryo || job==Job::Verify) state.vapour.sample(f.yard.loss>0.);
        if (job!=f.yard.job) {
            continueHere=true;
            if (f.yard.job==Job::Complete && state.role==SI_ENGINEER) {
                state.role=SI_PILOT;
                state.requested=1.;
                f.mark("role-changed",0,state.role);
            }
        }
        state.sampleSound();
        state.sampleTracks();
        if (f.phase==Phase::Pad) {
            state.preparation.step(f,state.manualSuit());
            state.access.step(f);
            state.field.step();
        }
        if (f.phase==Phase::Deck || f.phase==Phase::Recovered) {
            state.access.followEgress(f.egress);
            const auto remaining=f.habitat.occupants;
            if(remaining && !(remaining&(1u<<(state.crew-1)))) {
                state.crew=1;
                while(!(remaining&(1u<<(state.crew-1)))) ++state.crew;
                f.mark("crew-changed",bit(CM),state.crew);
            }
        }
        // Scheduled and immediate commands both act on the new tick's
        // physical station geometry and completed receptions.
        state.control.network.observe(f);
        auto& queue=state.pending;
        while (!queue.empty() && queue.front().at==f.tick) {
            const Command c=queue.front();
            queue.erase(queue.begin());
            const int result=state.apply(c);
            if (result!=SI_OK) f.mark("command-rejected",0,c.sequence);
        }
        state.control.step(f,state.access);
        // Rate stops are part of the replayable clock. Respect a new
        // warning or crew task on the same tick, before checkpointing.
        state.updateCoast();
        if(!playback && old!=f.phase) protect(f.tick-1,old);
        if (!playback && (old!=f.phase || f.tick%ticks(300)==0)) {
            if (checkpoints.size()>=48) checkpoints.pop_front();
            checkpoints.push_back({state,log.size()});
        }
        if ((stop&SI_STOP_EVENT) && f.events.size()!=first) break;
        if ((stop&SI_STOP_RATE) && state.effective()!=rate) break;
    }
    // One continuation per request, even after a long advance. Space
    // writes out on the accelerated coast, keep the close approach short.
    const Tick period=ticks(rate>=100.?300.:30.);
    if(!playback && f.tick/period!=start/period) continueHere=true;
    return f.tick;
}

bool si_session::seekFrom(const std::vector<Command>& input,
                          const std::deque<Checkpoint>& snapshots,Tick target) {
    // Use the cursor itself when advancing within the same checkpoint interval.
    // Snapshots can precede commands issued on their tick, hence the log count.
    if (state.flight.tick>target) {
        const auto seed=state.flight.seed;
        Live fresh;
        fresh.flight.seed=fresh.random=seed;
        fresh.control.acquire(fresh.flight,fresh.access);
        state=std::move(fresh);
        log.clear();
    }
    const Checkpoint* best=nullptr;
    for (auto i=snapshots.rbegin();i!=snapshots.rend();++i) {
        if (i->state.flight.tick>target) continue;
        if (i->state.flight.tick>state.flight.tick) best=&*i;
        break;
    }
    // A long recording may have evicted the early mission from its last
    // 48 live snapshots. Reuse exact positions visited on this immutable
    // cursor only. Its local queue is ordered by visit, not mission time.
    if (playback) for (const auto& shot:checkpoints) {
        const auto t=shot.state.flight.tick;
        if (t<=target && t>(best?best->state.flight.tick:state.flight.tick)) best=&shot;
    }
    if (best) {
        state=best->state;
        log.assign(input.begin(),input.begin()+best->count);
    }
    const auto from=state.flight.tick;
    for (auto i=log.size();i<input.size();++i) {
        const auto& c=input[i];
        if (c.issued>target) break;
        if (advance(c.issued,0)!=c.issued || send(c)!=SI_OK) return false;
    }
    if (advance(target,0)!=target) return false;
    // Remember substantial jumps only. Ordinary playback and subframes
    // leave these slots alone. No new checkpoint goes into the source
    // recording, its command stream, a sibling branch or a saved film.
    if (playback && target-from>=ticks(12)) {
        if (checkpoints.size()>=12) checkpoints.pop_front();
        checkpoints.push_back({state,log.size()});
    }
    return true;
}
