#include "sitara/scalar.hpp"
#include "sitara/flight.hpp"

namespace sitara {
namespace {
// Prescribed hydraulic strokes, zero velocity and acceleration at the
// hard stops. The solid connectors use their own clock after liftoff.
double stroke(Tick elapsed,Tick length) {
    if (elapsed<=0) return 0;
    if (elapsed>=length) return 1;
    const double t=static_cast<double>(elapsed)/static_cast<double>(length);
    return t*t*t*(10.+t*(-15.+6.*t));
}
struct Knot { double fraction, value; };
// Synthetic progressive grain profile. Integral scaled to the motor load.
constexpr Knot history[] = {
    {0,1.22},{0.09,1.34},{0.25,1.21},{0.46,0.96},
    {0.68,1.12},{0.78,1.04},{0.86,0.59},{0.96,0.18},{1,0}
};
constexpr double area = []{
    double a=0;
    for (unsigned i=1;i<std::size(history);i++) {
        const auto lo=history[i-1], hi=history[i];
        a += (hi.fraction-lo.fraction)*(hi.value+lo.value)/2;
    }
    return a;
}();
double solidRate(double t) {
    const double f = t/data::booster_span;
    for (unsigned i=1;i<std::size(history);i++) if (f < history[i].fraction) {
        const auto a=history[i-1], b=history[i];
        return data::booster_load/(area*data::booster_span)*
            (a.value + (f-a.fraction)/(b.fraction-a.fraction)*(b.value-a.value));
    }
    return 0;
}

double seaLoad(const Air& air) { return std::clamp(air.pressure/101325.,0.,1.); }
double normAngle(Vec3 a,Vec3 b) { return scalar::atan2(a.cross(b).length(),a.dot(b)); }
Vec3 capped(Vec3 v,double limit) {
    const auto len = v.length();
    return len>limit ? v*(limit/len) : v;
}
}

const char* name(Phase p) {
    switch(p) {
        case Phase::Pad: return "pad";
        case Phase::Count: return "countdown";
        case Phase::Ascent: return "ascent";
        case Phase::Escape: return "escape";
        case Phase::Reorient: return "reorient";
        case Phase::Transfer: return "transfer";
        case Phase::Circularize: return "circularizing";
        case Phase::Qualify: return "qualifying";
        case Phase::Orbit: return "orbit";
        case Phase::Failed: return "failed";
        case Phase::Scrub: return "scrub";
        case Phase::Deboost: return "deboost";
        case Phase::Return: return "return";
        case Phase::Approach: return "approach";
        case Phase::Entry: return "entry";
        case Phase::Cover: return "cover";
        case Phase::Drogue: return "drogue";
        case Phase::Extraction: return "extraction";
        case Phase::Descent: return "descent";
        case Phase::Afloat: return "afloat";
        case Phase::Secured: return "secured";
        case Phase::Deck: return "deck";
        case Phase::Recovered: return "recovered";
    }
    return "unknown";
}

bool inBand(const Elements& e) {
    return e.bound && !e.intersects && e.periapsis >= data::lower && e.apoapsis <= data::upper;
}
double areaFor(unsigned mask,double mach) {
    double frontal = (mask & bit(ES)) ? data::escape_disk*data::escape_disk : 4;
    if (mask==bit(CM)) return crewArea*entryCd(mach>0?mach:data::cm_mach.back());
    if ((mask & ~boosters)==0) frontal=0;
    for (auto i:{HS1,HS2}) if (mask&bit(i)) frontal+=1.6*1.6;
    const double x = (mach-1.08)/0.34;
    const double cd = 0.32 + 0.28*scalar::exp(-x*x) + 0.075*std::min(mach,2.)/2;
    return frontal*pi*cd;
}

double Engine::totalFlow() const {
    double sum=0;
    for (double f:outflow) sum+=f;
    return sum;
}

Flight::Flight(Settings settings) : options(settings) {
    rescue.resetSite(false);
    restrain();
    transferEnergy = -data::mu/(2*data::radius+data::target+data::transfer_floor);
}

void Flight::mark(const char* key,unsigned mask,double value) {
    transition(phase,key,mask,value);
}
void Flight::transition(Phase p,const char* key,unsigned mask,double value) {
    events.push_back({tick,key,mask,phase,p,value});
    phase=p;
    if (!steerable()) pilot={};
    if (phase!=Phase::Orbit) steering.stick={};
    if (!inserting()) {
        manualBurn=false;
        if (insertionJets) {
            steering.pulse={};
            // Keep the released vehicle torque-free through its coast
            // test. Reinstating the ascent servo here would erase spin.
            if (phase!=Phase::Qualify) insertionJets=false;
        }
    }
}
void Flight::fail(const char* reason) {
    cutManoeuvre("failure");
    cause=reason;
    transition(Phase::Failed,reason,attached);
}

bool Flight::beginWorks() {
    if (tick!=0 || phase!=Phase::Pad || boarded || checked || yard.job!=Job::Off) return false;
    yard.job=Job::Second;
    yard.began=tick;
    attached=bit(HS1);
    stores={};
    stores[HS1]=inventory()[HS1];
    arm=umbilical=plug=1.;
    restrain();
    mark("yard-open",attached);
    return true;
}

bool Flight::directWorks(unsigned command) {
    if (!yard.order(*this,command)) return false;
    restrain();
    return true;
}

bool Flight::board() {
    if (phase!=Phase::Pad || boarded || yard.live()) return false;
    boarded=true;
    mark("crew-seated",bit(CM));
    return true;
}
bool Flight::ready() {
    if (phase!=Phase::Pad || !boarded || checked) return false;
    checked=true;
    mark("cabin-ready",bit(CM));
    return true;
}
bool Flight::start() {
    if (phase!=Phase::Pad || yard.live() || !checked || !boarded) return false;
    poll=true;
    transition(Phase::Count,"count-start");
    return true;
}
bool Flight::hold(bool on) {
    if (phase!=Phase::Count || on==held || (!on && !poll)) return false;
    held=on;
    mark(on ? "hold":"resume");
    return true;
}
bool Flight::scrub() {
    if (phase!=Phase::Count) return false;
    held=poll=false;
    cause="count-scrubbed";
    transition(Phase::Scrub,cause);
    return true;
}

void Flight::restrain() {
    const auto site = launchFrame(world());
    const auto centre=aggregate(stores,attached).centre;
    if (yard.live()) {
        const auto path=rail::pose(yard.travel);
        const auto yaw=Quaternion::about(Z,path.yaw);
        auto q=(site.rotation()*yaw).unit();
        const auto r=site.up*(data::radius+data::deck)+
                     site.global(path.enu+yaw.apply(centre)+Z*yard.jack());
        const double pace=yard.job==Job::Withdraw?0.:yard.speed;
        const auto v=site.global(path.tangent*pace+Z*yard.liftRate());
        primary={{r,spin.cross(r)+v},{q,q.back(spin)+Z*(path.yawRate*pace)}};
        return;
    }
    const auto z=centre.z;
    const auto r = site.up*(data::radius+data::deck+z);
    const auto installed=installation(site);
    primary={{r,spin.cross(r)},{installed,installed.back(spin)}};
}

Engine Flight::engine(double t,double pressure) const {
    Engine eng{};
    if (launched<0 || terminal()) return eng;
    if (phase==Phase::Ascent) {
        if (!solidOff && t<data::booster_span) {
            const double flow=solidRate(t);
            eng.outflow[HS1]=eng.outflow[HS2]=flow;
            eng.thrust += 2*flow*g0*(data::booster_isp-pressure*data::booster_loss);
            eng.firing |= boosters;
        }
        if (coreOn && !coreOff) {
            eng.outflow[LC]=data::core_load/data::core_span;
            eng.thrust+=data::core_thrust;
            eng.firing |= bit(LC);
        }
        if (upperFiring()) {
            eng.outflow[CY]=data::upper_thrust/(g0*data::upper_isp);
            eng.thrust+=data::upper_thrust;
            eng.firing |= bit(CY);
        }
        eng.thrust *= options.thrustScale;
    }
    if (phase==Phase::Orbit || returning() || insertionJets) eng.outflow[attached==bit(CM)?CM:SM]=steering.pulse.kg/dt;
    if (phase==Phase::Circularize || phase==Phase::Deboost || manoeuvre.running()) {
        eng.thrust=data::service_thrust;
        eng.outflow[SM]+=eng.thrust/(g0*data::service_isp);
        eng.firing=bit(SM);
    }
    return eng;
}

Mass Flight::bodyMass() const {
    const auto intact=aggregate(stores,attached);
    auto mass=rig.start<0?intact:rig.retained(intact);
    if(rescue.tow.attached()) mass=addBuoy(mass);
    if(mobility) mass=mobility.redistribute(mass);
    if(egress.valve>=0) {
        const auto& gas=habitat.exchanged;
        mass=egress.redistribute(mass,gas[0]+gas[1]+gas[2]+gas[3]);
    }
    return mass;
}

Readings Flight::read() const {
    Readings r{};
    const auto& s=primary.s;
    r.orbit=elements(s,data::mu,data::radius);
    r.mass=bodyMass();
    r.height=s.r.length()-data::radius;
    r.air=atmosphere(r.height,options.atmosphere);
    const double sky=well.active()?well.exposure():1.;
    r.wind=windAt(s.r,world(),options.wind*sky);
    if (squall.started() && grounded())
        r.wind=r.wind+launchFrame(world()).global(squall.outflow(tick,r.height));
    r.relative=s.v-spin.cross(s.r)-r.wind;
    r.pressure=0.5*r.air.rho*r.relative.dot(r.relative);
    r.mach=r.air.sound>0 ? r.relative.length()/r.air.sound : 0;
    r.engine=engine(met(),seaLoad(r.air));
    const Vec3 thrust=primary.att.q.apply(Z)*r.engine.thrust;
    // A thermal failure freezes the same physical load on the final tick.
    const Vec3 d=sea.solved ? sea.now.total.force : rig.start>=0?rig.force:home.entry>=0?
        entryLoad(r.air,r.relative,primary.att.q,options.dragScale).force:
        drag(r.air,r.relative,areaFor(attached,r.mach)*options.dragScale);
    r.proper=grounded() ? (spin.cross(s.v)-attraction(s.r,options.j2)).length()
                        : (thrust+d).length()/r.mass.kg;
    if(phase==Phase::Escape) {
        const auto force=pullAway(primary,r.mass,world(),seconds(tick-escape.fired),0.,
                                  options.wind,options.atmosphere,options.dragScale,options.thrustScale);
        r.engine.outflow[ES]=force.flow;
        r.engine.thrust=force.thrust.length();
        r.engine.firing=r.engine.thrust>0.?bit(ES):0.;
        r.proper=escape.departed<0 ? (spin.cross(s.v)-attraction(s.r,options.j2)).length()
                                   : force.force.length()/r.mass.kg;
    } else if(phase==Phase::Reorient) {
        const auto load=entryLoad(r.air,r.relative,primary.att.q,options.dragScale);
        r.proper=load.force.length()*wakeExposure()/r.mass.kg;
    }
    if(sea.active() && !sea.solved) r.proper=sea.approachLoad;
    r.radial=s.v.dot(s.r.unit());
    r.elevation=scalar::asin(std::clamp(primary.att.q.apply(Z).dot(s.r.unit()),-1.,1.));
    return r;
}

double Flight::pitch(double t) const {
    const auto& times=data::pitch_times;
    const auto& a=data::elevation;
    for (unsigned i=1;i<times.size();i++) if (t<times[i]) {
        const double f=(t-times[i-1])/(times[i]-times[i-1]);
        return a[i-1]+f*(a[i]-a[i-1]) + options.pitchBias*std::clamp((t-10)/60,0.,1.);
    }
    double when=times.back(), angle=a.back()+options.pitchBias;
    const double commands[]={options.upperInitial,options.upperMiddle,options.upperFinal};
    for (unsigned i=0;i<data::upper_knots.size();i++) {
        const double next=data::upper_knots[i];
        if (t<next) return angle+(commands[i]-angle)*((t-when)/(next-when));
        when=next;
        angle=commands[i];
    }
    return angle;
}

Vec3 AscentControl::axes(int code) {
    // Balanced base 201. Bias first so integer division is nonnegative.
    const int n=code+full;
    return Vec3{double(n%span-100),double(n/span%span-100),double(n/span/span-100)}/100.;
}
void AscentControl::integrate() {
    constexpr double travel=3.*rad*dt;
    if (mode==1) {
        const auto approach=[travel](double now,double desired) {
            const double delta=desired*6.*rad-now;
            return now+std::clamp(delta,-travel,travel);
        };
        pitch=approach(pitch,-stick.x);
        yaw=approach(yaw,stick.y);
    } else if (mode==2) {
        pitch=std::clamp(pitch-stick.x*travel,-90.*rad,180.*rad);
        yaw=std::clamp(yaw+stick.y*travel,-85.*rad,85.*rad);
    }
}
void Flight::takeover(unsigned mode) {
    const auto aim=pilot.elevation(inserting()?0.:pitch(std::max(0.,met())));
    // Existing automatic flights retain their qualified trajectory. Once
    // the crew takes the stick, even a handback must use the same tank.
    if (inserting() && mode) insertionJets=true;
    pilot.pitch=mode==2?aim:0.;
    if (mode!=2) pilot.yaw=0.;
    pilot.mode=mode;
    pilot.stick={};
    mark("flight-control",0,mode);
}
StageAction Flight::readyStage() const {
    if (phase!=Phase::Ascent || upperStart>=0) return StageAction::None;
    if (attached&boosters)
        return solidOff && tick-launched>=ticks(data::booster_span+data::booster_delay)
            ?StageAction::Boosters:StageAction::None;
    if (attached&bit(LC)) return coreOff?StageAction::Core:StageAction::None;
    return tick-detached[LC].released>=ticks(data::upper_delay)?StageAction::Upper:StageAction::None;
}
bool Flight::stage() {
    switch (readyStage()) {
    case StageAction::Boosters: release(boosters,"booster-release"); break;
    case StageAction::Core: release(bit(LC),"core-release"); break;
    case StageAction::Upper:
        upperStart=tick;
        pilot.manualStages=false;
        mark("upper-start",bit(CY));
        break;
    default: return false;
    }
    return true;
}

Vec3 Flight::guidance(double t) const {
    return guidance(t, primary.s);
}
Vec3 Flight::launchTangent(double t,Vec3 up) const {
    const auto site=launchFrame(launched<0?world():seconds(launched));
    // Small trim in the upper-stage steering programme. The command
    // rotates the target plane, leaving attitude response to the servo.
    const auto& knots=data::upper_knots;
    const double u=std::clamp((t-knots[0])/(knots[1]-knots[0]),0.,1.);
    const auto heading=data::heading+u*data::upper_yaw;
    const auto bearing=site.east*scalar::sin(heading)+site.north*scalar::cos(heading);
    return site.up.cross(bearing).cross(up).unit();
}
Vec3 Flight::guidance(double t,State s) const {
    const auto up=s.r.unit();
    if (!insertionJets && (phase!=Phase::Ascent || cutoff>=0)) return orbitalTangent(s);
    const auto along=insertionJets?orbitalTangent(s):launchTangent(t,up);
    const double a=pilot.elevation(insertionJets?0.:pitch(t));
    const auto aim=up*scalar::sin(a)+along*scalar::cos(a);
    // Local cross-track steering remains effective at vertical pitch,
    // where changing a conventional compass heading has no effect.
    if (pilot.yaw==0.) return aim;
    return aim*scalar::cos(pilot.yaw)+along.cross(up)*scalar::sin(pilot.yaw);
}

void Flight::advanceFree(double t,double stepSize) {
    const auto middle=primary.s+State{primary.s.v,attraction(primary.s.r,options.j2)}*(stepSize/2);
    const double h=middle.r.length()-data::radius;
    const auto a=atmosphere(h,options.atmosphere);
    auto eng=engine(t+stepSize/2,seaLoad(a));
    const auto m=aggregate(stores,attached);
    double fraction=1;
    for (unsigned i=0;i<Count;i++) if (eng.outflow[i]>0) {
        const double reserve=i<=HS2?data::ejection_load:0.;
        fraction=std::min(fraction,std::max(0.,stores[i]-reserve)/(stepSize*eng.outflow[i]));
    }
    if (fraction<1) {
        // At most one bank is about to run dry. Keep the overlapping liquid
        // bank independent of the final fraction of an HS200 step.
        if ((eng.firing & boosters) && (eng.firing & bit(LC))) {
            const double base=data::core_thrust*options.thrustScale;
            eng.thrust=base+(eng.thrust-base)*fraction;
            eng.outflow[HS1]*=fraction;
            eng.outflow[HS2]*=fraction;
        } else {
            eng.thrust*=fraction;
            for (auto& f:eng.outflow) f*=fraction;
        }
    }
    // Re-evaluate the body-frame feedback at mid-step. Half a tick of
    // phase lag in steering and ambient thrust compounds over an orbit.
    const double limit=(attached & bit(LC)) ? 0.029 : 0.022;
    const auto moment=[&](Attitude att,Vec3 commanded) {
        const Vec3 desired=att.q.back(commanded);
        const Vec3 axis=Z.cross(desired);
        const Vec3 error=axis.unit()*scalar::atan2(axis.length(),desired.z);
        auto demand=error*1.44-att.rate*2.16;
        if (pilot.stick.z!=0.) demand.z+=2.16*pilot.stick.z*6.*rad;
        const auto angular=capped(demand,limit);
        return product(m.inertia,angular);
    };
    Attitude next;
    Vec3 axisMid;
    const double flow=eng.totalFlow();
    auto halfAttitude=primary.att.q;
    if (phase==Phase::Orbit || returning() || insertionJets) {
        auto angularMass=m.inertia;
        // Integrate the commanded torque with the propellant present at
        // mid-step. Leading-edge inertia biased which tick fired a jet.
        if (flow>0.) {
            auto half=stores;
            for (unsigned i=0;i<Count;++i) half[i]-=.5*eng.outflow[i]*stepSize;
            angularMass=aggregate(half,attached).inertia;
        }
        // The crew-controlled service module and later orbital manoeuvres use jets.
        // The pulse budget is shared by all substeps of one control tick.
        const auto couple=[&](Attitude att,State s,double offset) {
            auto torque=steering.pulse.torque;
            if (options.tidal) torque=torque+gradient(att.q.back(s.r),angularMass);
            if (phase==Phase::Entry) {
                const auto sample=atmosphere(s.r.length()-data::radius,options.atmosphere);
                const auto rel=s.v-spin.cross(s.r)-windAt(s.r,seconds(launched)+t+offset,options.wind);
                const auto load=entryLoad(sample,rel,att.q,options.dragScale);
                const auto acc=attraction(s.r,options.j2)+load.force/m.kg-spin.cross(s.v);
                const auto rate=rel.cross(acc)/std::max(1.,rel.dot(rel));
                torque=torque+entryTorque(load,att,angularMass,rate);
            }
            return torque;
        };
        auto applied=steering.pulse.torque;
        axisMid=primary.att.q.apply(Z);
        if (insertionJets || options.tidal || phase==Phase::Deboost || manoeuvre.running() || phase==Phase::Entry) {
            const auto half=rotate(primary.att,angularMass,couple(primary.att,primary.s,0.),stepSize/2);
            applied=couple(half,middle,stepSize/2);
            halfAttitude=half.q;
            axisMid=half.q.apply(Z);
        }
        next=rotate(primary.att,angularMass,applied,stepSize);
    } else {
        const auto prediction=moment(primary.att,guidance(t));
        const auto half=rotate(primary.att,m.inertia,prediction,stepSize/2);
        const auto torque=moment(half,guidance(t+stepSize/2,middle));
        next=rotate(primary.att,m.inertia,torque,stepSize);
        axisMid=half.q.apply(Z);
    }
    const auto force=axisMid*eng.thrust;
    if (phase==Phase::Circularize) {
        // Integrate the actual engine contribution. Gravity and drag
        // also change velocity and remain outside this accounting.
        const auto radial=middle.r.unit();
        const auto normal=middle.r.cross(middle.v).unit();
        const auto transverse=normal.cross(radial);
        const double dv=stepSize*eng.thrust/(m.kg-.5*flow*stepSize);
        serviceDv.total+=dv;
        serviceDv.radial+=dv*axisMid.dot(radial);
        serviceDv.transverse+=dv*axisMid.dot(transverse);
        serviceDv.normal+=dv*axisMid.dot(normal);
    }
    if (manoeuvre.running()) {
        manoeuvre.mainKg+=stepSize*eng.thrust/(g0*data::service_isp);
        manoeuvre.dv+=stepSize*eng.thrust/(m.kg-.5*flow*stepSize);
    }
    if (phase==Phase::Deboost) {
        home.mainKg+=stepSize*eng.thrust/(g0*data::service_isp);
        const double dv=stepSize*eng.thrust/(m.kg-.5*flow*stepSize);
        home.dv+=dv;
        home.impulseError=home.impulseError+(axisMid+orbitalTangent(middle))*dv;
    }
    primary.s=rk4(primary.s,0,stepSize,[&](State s,double offset) {
        const double alt=s.r.length()-data::radius;
        const auto air=atmosphere(alt,options.atmosphere);
        const auto rel=s.v-spin.cross(s.r)-windAt(s.r,seconds(launched)+t+offset,options.wind);
        const double mach=air.sound ? rel.length()/air.sound : 0.;
        const auto d=phase==Phase::Entry?
            entryLoad(air,rel,halfAttitude,options.dragScale).force:
            drag(air,rel,areaFor(attached,mach)*options.dragScale);
        return State{s.v,attraction(s.r,options.j2)+(force+d)/(m.kg-flow*offset)};
    });
    primary.att=next;
    for (unsigned i=0;i<Count;i++) stores[i]=std::max(0.,stores[i]-eng.outflow[i]*stepSize);
}

void Flight::release(unsigned parts,const char* reason) {
    // Open both booster interfaces without an instantaneous velocity jump.
    // Only their own motors accelerate the discarded bodies after release.
    const double kick=parts==boosters?0.:parts==bit(SM)?data::service_gap:data::gap_speed;
    const auto split=separate(primary,stores,attached,parts,kick);
    if (!split.count) return fail("invalid-release");
    primary=split.pieces[0].body;
    attached=split.pieces[0].mask;
    for (unsigned i=1;i<split.count;i++) {
        const auto& piece=split.pieces[i];
        for (unsigned j=0;j<Count;j++) if (piece.mask==(1u<<j)) {
            auto& tr=detached[j];
            tr.released=tick;
            tr.body=piece.body;
            tr.mass=data::dry[j]+stores[j];
            tr.area=data::radii[j]*data::lengths[j]; // rough tumbling CdA
        }
    }
    mark(reason,parts);
}

double Flight::jetFlow(unsigned part) const {
    if (part>HS2 || restrained(part) || detached[part].released<0 || detached[part].landed>=0) return 0;
    return ejectionRate(seconds(tick-detached[part].released));
}

MotorSample Flight::jettison() const {
    const auto& tr=detached[ES];
    if(tr.released<0 || tr.landed>=0) return {};
    return pulse(EscapeMotor::Jettison,seconds(tick-tr.released),
                 seaLoad(atmosphere(tr.body.s.r.length()-data::radius,options.atmosphere)));
}

void Flight::advanceTracks() {
    if(escape.active()) keepLower(world()+dt);
    for (unsigned i=0;i<Count;++i) {
        if(restrained(i)) continue;
        auto& tr=detached[i];
        if (tr.released<0 || tr.landed>=0) continue;
        auto& b=tr.body;
        const auto before=b.s;
        const Tick age=tick-tr.released;
        const bool cjm=i==ES && seconds(age)<actionTime(EscapeMotor::Jettison);
        const bool burning=cjm || (i<=HS2 && age<ticks(data::ejection_span));
        const unsigned n=(burning?8u:1u)*options.refinement;
        const double h=dt/n;
        const auto radius=data::radii[i], length=data::lengths[i];
        const double k=(3*radius*radius+length*length)/12;
        const Vec3 unitInertia{k,k,radius*radius/2};
        for (unsigned j=0;j<n;++j) {
            const double start=seconds(age)+j*h;
            double dm=0.;
            MotorLoad jets{};
            if(cjm) {
                const auto p=seaLoad(atmosphere(b.s.r.length()-data::radius,options.atmosphere));
                const auto a=pulse(EscapeMotor::Jettison,start,p);
                const auto z=pulse(EscapeMotor::Jettison,start+h,p);
                dm=z.spent-a.spent;
                jets.force=Z*(dm*a.exhaust/h);
            } else if(burning) {
                dm=ejectionSpent(start+h)-ejectionSpent(start);
                jets=ejection(i,dm/h);
            }
            const Vec3 inertia=unitInertia*(tr.mass-.5*dm);
            const auto half=burning?rotate(b.att,inertia,jets.torque,h/2):b.att;
            const Vec3 force=half.q.apply(jets.force);
            b.att=rotate(b.att,inertia,jets.torque,h);
            b.s=rk4(b.s,0,h,[&](State s,double offset) {
                const auto air=atmosphere(s.r.length()-data::radius,options.atmosphere);
                const auto flow=s.v-spin.cross(s.r)-windAt(s.r,world()+j*h+offset,options.wind);
                return State{s.v,attraction(s.r,options.j2)
                    +(force+drag(air,flow,tr.area*options.dragScale))/(tr.mass-dm*(offset/h))};
            });
            if (burning) {
                stores[i]=std::max(0.,stores[i]-dm);
                tr.mass=data::dry[i]+stores[i];
            }
        }
        if (b.s.r.length()<=data::radius) {
            const double alt=before.r.length()-data::radius;
            const auto f=alt/(before.r.length()-b.s.r.length());
            b.s=before*(1-f)+b.s*f;
            tr.landed=tick+1;
        }
    }
}

UpperGuide Flight::upperGuide(const Readings& r) const {
    // Estimate time by freezing the thrust projection onto velocity
    // and inverting the rocket equation. Neither the stopwatch nor the
    // speed cue advances the flight. Re-evaluate after every steering input.
    const auto& s=primary.s;
    const auto flow=r.engine.outflow[CY];
    if (flow<=0.) return {};
    const double goal=std::sqrt(std::max(0.,2*(transferEnergy+data::mu/s.r.length())));
    UpperGuide g{goal-s.v.length(),-1.,stores[CY]/flow};
    const double along=r.engine.thrust*primary.att.q.apply(Z).dot(s.v.unit());
    if (g.deltaV>=0 && along>0) {
        const double kg=r.mass.kg*(1.-scalar::exp(-g.deltaV*flow/along));
        if (kg<=stores[CY]) g.cutIn=kg/flow;
    }
    return g;
}

void Flight::finishUpper() {
    cutoff=tick;
    if (pilot.manualCut) mark("pilot-cutoff",bit(CY),stores[CY]);
    mark("upper-cutoff",bit(CY),stores[CY]);
}

bool Flight::orderUpper(unsigned order) {
    if (!upperFiring()) return false;
    if (order==2) {
        if (!pilot.manualCut || tick==upperStart) return false;
        finishUpper();
    } else {
        if (order>1 || pilot.manualCut==(order==1)) return false;
        pilot.manualCut=order==1;
        mark("manual-upper",bit(CY),order);
        if (!pilot.manualCut && elements(primary.s,data::mu,data::radius).energy>=transferEnergy)
            finishUpper();
    }
    return true;
}

InsertionGuide Flight::insertion(const Elements& e,double kg) const {
    const auto& s=primary.s;
    const double h=s.r.cross(s.v).length();
    if (phase==Phase::Transfer) {
        // Osculating Kepler arc. Recompute from this flight's state each
        // time because the perturbations move both apsides during coast.
        const double a=-data::mu/(2*e.energy);
        const double E=scalar::atan2(s.r.dot(s.v)/std::sqrt(data::mu*a),1-s.r.length()/a);
        const double M=E-e.eccentricity*scalar::sin(E);
        const double toApo=(pi-M)*e.period/tau;
        const double ap=e.apoapsis+data::radius;
        const double dv=std::sqrt(data::mu/ap)-h/ap;
        const double duration=kg*dv/data::service_thrust;
        return {toApo,toApo-duration/2,dv,E>0};
    }
    // The averaged radial J2 acceleration changes the circular-speed
    // target. Osculating apsides are still measured against central GM.
    const double k=data::radius/s.r.length();
    const double si=scalar::sin(e.inclination);
    const double correction=1.5*options.j2*k*k*(1-1.5*si*si);
    const double velocity=std::sqrt(data::mu/s.r.length()*(1+correction));
    return {0,0,velocity-h/s.r.length(),false};
}

void Flight::igniteService(double dv) {
    serviceStart=tick;
    transition(Phase::Circularize,"service-start",bit(SM),dv);
}

void Flight::finishInsertion(const Elements& e) {
    mark("service-cutoff",bit(SM),stores[SM]);
    if (!inBand(e)) return fail("insertion-outside-band");
    quiet=tick;
    minApsis=e.periapsis;
    maxApsis=e.apoapsis;
    sweep=0;
    transition(Phase::Qualify,"coast-test",module);
}

bool Flight::orderBurn(unsigned order) {
    if (!inserting()) return false;
    if (order<2) {
        if (manualBurn==bool(order)) return false;
        manualBurn=order!=0;
        mark("manual-insertion",bit(SM),order);
        return true;
    }
    if (!manualBurn) return false;
    if (order==2 && phase==Phase::Transfer && stores[SM]>0) {
        const auto r=read();
        if (!r.orbit.bound || r.orbit.intersects) return false;
        igniteService(insertion(r.orbit,r.mass.kg).deltaV);
        return true;
    }
    // An ignition and cutoff at the same tick would expend no propellant.
    if (order==3 && phase==Phase::Circularize && tick>serviceStart) {
        finishInsertion(elements(primary.s,data::mu,data::radius));
        return true;
    }
    return false;
}

void Flight::evaluate(const Vec3& prior) {
    const auto r=read();
    const auto t=tick-launched;
    const auto& e=r.orbit;
    const auto& s=primary.s;
    if (r.pressure>maxQ) { maxQ=r.pressure; peakTick=tick; }
    maxG=std::max(maxG,r.proper/g0);
    if (r.height<=0) return fail("surface-contact");
    if (returning()) return evaluateReturn(r);
    if (phase==Phase::Ascent) {
        if (!coreOn && t>=ticks(data::core_start)) {
            coreOn=true;
            mark("core-start",bit(LC));
        }
        if (!solidOff && t>=ticks(data::booster_span)) {
            solidOff=true;
            mark("solid-cutoff",boosters,stores[HS1]);
        }
        if (!pilot.manualStages && (attached&boosters) && solidOff) stage();
        if ((attached&bit(ES)) && r.height>=data::escape_ceiling)
            release(bit(ES),"escape-release");
        if (detached[HS1].released>=0 && tick-detached[HS1].released==ticks(data::ejection_span))
            mark("ejection-end",boosters,2*data::ejection_load);
        if (!coreOff && coreOn && t>=ticks(data::core_start+data::core_span)) {
            coreOff=true;
            mark("core-cutoff",bit(LC),stores[LC]);
        }
        if (!pilot.manualStages && coreOff && upperStart<0) stage();
        if (upperFiring()) {
            if (options.earlyCutoff>=0 && met()>=options.earlyCutoff) {
                cutoff=tick;
                mark("early-cutoff",bit(CY));
                return fail(e.intersects ? "surface-intersection":"missed-transfer");
            }
            if (pilot.manualCut && !upperTargetPassed && e.energy>=transferEnergy) {
                // A player who flies past the target can rewind to the
                // crossing even if the tank runs dry much later.
                upperTargetPassed=true;
                mark("upper-target",bit(CY),stores[CY]);
            }
            if (!pilot.manualCut && e.energy>=transferEnergy) finishUpper();
            else if (stores[CY]<1e-8) return fail("upper-depleted");
        }
        if (cutoff>=0 && tick-cutoff>=ticks(3)) {
            if (!e.bound || e.intersects || e.periapsis<100000) return fail("unsafe-transfer");
            release(bit(CY),"module-release");
            transition(Phase::Transfer,"coasting",module);
        }
    } else if (phase==Phase::Transfer) {
        if (insertionJets && stores[SM]<=0.) return fail("service-depleted");
        if (!e.bound || e.intersects) return fail("surface-intersection");
        const auto guide=insertion(e,r.mass.kg);
        if (!manualBurn && guide.ascending && guide.igniteIn<=0.) igniteService(guide.deltaV);
        else if (seconds(tick-cutoff)>e.period+10) return fail("burn-window-missed");
    } else if (phase==Phase::Circularize) {
        if (!manualBurn && insertion(e,r.mass.kg).deltaV<=0.) finishInsertion(e);
        else if (stores[SM]<=0) return fail("service-depleted");
    } else if (phase==Phase::Qualify) {
        if (r.engine.firing) return fail("powered-coast");
        minApsis=std::min(minApsis,e.periapsis);
        maxApsis=std::max(maxApsis,e.apoapsis);
        if (!inBand(e)) return fail("coast-outside-band");
        sweep+=normAngle(prior,s.r);
        if (sweep>=tau*data::revolutions)
            transition(Phase::Orbit,"orbit-certified",module,seconds(tick-quiet));
    }
}

void Flight::reportWarnings(unsigned before) {
    if (insertionJets && inserting() && !habitat.powered && pilot.mode) {
        pilot={};
        steering.pulse={};
        mark("attitude-unpowered",bit(SM));
    }
    const unsigned changed=before^habitat.warnings;
    if (changed&before) mark("cabin-clear",bit(CM),changed&before);
    if (changed&habitat.warnings) mark("cabin-alarm",bit(CM),changed&habitat.warnings);
}

void Flight::switchDevice(Device device,bool on) {
    const auto prev=habitat.warnings;
    const bool hadPower=habitat.powered;
    habitat.set(device,on);
    if(!habitat.powered) rescue.flash=false;
    mark(on?"circuit-on":"circuit-off",bit(CM),device);
    reportWarnings(prev);
    if (phase==Phase::Deboost && !habitat.powered) return fail("deboost-power-loss");
    if (phase==Phase::Orbit || returning()) {
        if (!habitat.powered) {
            cutManoeuvre("power");
            coast("attitude-unpowered");
            if (phase==Phase::Orbit && home.armed>=0) cancelReturn();
        }
        if ((phase==Phase::Approach || phase==Phase::Entry) && !hadPower && habitat.powered && stores[CM]>0) {
            steering.mode=Pointing::Shield;
            steering.selected=tick;
            steering.locked=-1;
            steering.stable=0;
            mark("shield-control-restored",bit(CM));
        }
        if (steering.observed<0 && (!habitat.powered || !habitat.enabled(ScienceDevice))) {
            if (steering.exposure>=ticks(1)) mark("observation-lost",bit(CM),seconds(steering.exposure));
            steering.exposure=0;
        }
    }
}

void Flight::advanceHabitat() {
    if (!boarded && phase!=Phase::Deck) return;
    const auto prior=habitat.warnings, priorSleep=habitat.asleep;
    const bool lit=habitat.light>=.5;
    const double opening=habitat.deployed;
    const bool deploy=!escape.active() && detached[CY].released>=0 && detached[CY].released<tick;
    const auto sun=solar(world()-.5*dt);
    const auto& s=primary.s;
    const bool external=grounded() && umbilical<1;
    const double t=grounded()?-seconds(remaining):seconds(tick-launched-1);
    habitat.advance({t,s.r-s.v*(.5*dt),sun,primary.att.q,bool(attached&bit(SM)),deploy,external},dt);
    if (opening==0 && habitat.deployed>0) mark("array-deploy",bit(SM));
    if (opening<1 && habitat.deployed==1) mark("array-online",bit(SM));
    if (deploy && lit!=(habitat.light>=.5))
        mark(lit?"eclipse-entry":"eclipse-exit",attached);
    if (habitat.asleep!=priorSleep) mark("watch-change",bit(CM),habitat.asleep);
    reportWarnings(prior);
}

void Flight::step() {
    if (terminal()) return;
    if (grounded()) {
        ++tick;
        if (yard.live()) yard.advance(*this);
        if (squall.started()) squall.advance(*this);
        restrain();
        advanceHabitat();
        if (phase==Phase::Count && !held) {
            if (remaining>0) --remaining;
            const auto move=[&](double& output,int first,const char* start,const char* clear) {
                const Tick begin=ticks(data::disconnects[first]);
                const Tick end=ticks(data::disconnects[first+1]);
                if (remaining==begin) mark(start);
                if (remaining<=begin && remaining>=end) {
                    output=stroke(begin-remaining,begin-end);
                    if (remaining==end) mark(clear);
                }
            };
            move(arm,0,"arm-moving","arm-clear");
            if (arm>=1) move(umbilical,2,"umbilical-moving","umbilical-clear");
            if (umbilical>=1 && habitat.externalFeed) {
                const auto warnings=habitat.warnings;
                habitat.disconnectGround();
                reportWarnings(warnings);
            }
            if (remaining==0) {
                if (!poll || !checked || !boarded || arm<1 || umbilical<1) {
                    hold(true);
                    return;
                }
                launched=tick;
                transition(Phase::Ascent,"ignition",boosters);
                const auto r=read();
                if (r.engine.thrust<=r.mass.kg*attraction(primary.s.r,options.j2).length())
                    return fail("insufficient-lift");
                mark("release",allParts,r.engine.thrust);
                mark("plug-free",boosters);
            }
        }
        return;
    }
    if (separating()) {
        escapeStep();
        return;
    }
    if (phase==Phase::Deboost && !checkDeboost()) return;
    if (phase==Phase::Afloat || phase==Phase::Secured || phase==Phase::Deck) {
        advanceTracks();
        ++tick;
        floatStep(dt);
        advanceHabitat();
        if(phase==Phase::Deck) stepExit();
        if(!terminal()) updateBoat();
        if(!terminal()) updateAids();
        return;
    }
    const auto previous=primary;
    const auto prior=primary.s.r;
    if ((phase==Phase::Entry || suspended()) && sea.origin<0 &&
        prior.length()<=data::radius+2800.) acquireWater();
    advanceTracks();
    const double interval=dt/options.refinement;
    const auto time=met();
    const bool canopy=suspended();
    const bool orbital=!canopy && (phase==Phase::Orbit || returning());
    if (pilot.mode) pilot.integrate();
    if (insertionJets && inserting()) steerInsertion();
    else if (orbital) beginControl();
    if (canopy) rig.advance(primary,bodyMass(),tick,descentAir(),options.refinement);
    else for (unsigned i=0;i<options.refinement;i++) advanceFree(time+i*interval,interval);
    ++tick;
    if (manoeuvre.running() && manoeuvre.axis==BurnAxis::Normal) manoeuvre.advanceCoast(primary.s,options.j2);
    if (tick==rescue.ship.stop) mark("vessel-on-station",0,rescue.ship.length);
    if (canopy) evaluateRig();
    if ((canopy || phase==Phase::Entry) && primary.s.r.length()<data::radius+8000. &&
        touchSurface(previous)) {
        advanceHabitat();
        return;
    }
    if (plug<1 && !escape.active()) {
        plug=stroke(tick-launched,ticks(data::rocker_return));
        if (plug==1) mark("plug-parked",boosters);
    }
    evaluate(prior);
    advanceHabitat();
    if (phase==Phase::Deboost && !habitat.powered) return fail("deboost-power-loss");
    if (orbital && !suspended() && (phase==Phase::Orbit || returning())) endControl();
    if (phase==Phase::Orbit && schedule.pending()) updateWindow();
}
} // namespace sitara
