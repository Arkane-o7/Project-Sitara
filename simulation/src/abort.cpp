#include "sitara/flight.hpp"
#include "sitara/scalar.hpp"
#include <tuple>

namespace sitara {
namespace {
constexpr unsigned crewStack=bit(CM)|bit(ES);

// Conservative rounded bounds verified on both exports by sweep_escape.py.
// The collar stays on the carrier. Bound radial displacement at both ends
// of the contained cylinder, including the relative angle of the bodies.
struct Fit { double radial, axial; };
Fit clearance(Rigid shell,double centre,Rigid inner,unsigned part) {
    constexpr double lip=34.44,bore=2.14;
    const auto axis=shell.att.q.apply(Z);
    const auto normal=inner.att.q.apply(Z);
    const auto edge=shell.s.r+axis*(lip-centre);
    const auto offset=inner.s.r-edge;
    const auto foot=offset+normal*((part==SM?34.:36.70)-data::stations[part]);
    const auto head=offset+normal*((part==SM?36.79:39.70)-data::stations[part]);
    const double radius=part==SM?2.11:data::radii[CM];
    const double drift=std::max(foot.cross(axis).length(),head.cross(axis).length());
    return {bore-radius-drift,-std::max(foot.dot(axis),head.dot(axis))-radius*normal.cross(axis).length()};
}

Rigid parked(const Basis& site,Vec3 station) {
    const auto installed=installation(site);
    const auto position=site.up*(data::radius+data::deck)+installed.apply(station);
    return {{position,spin.cross(position)},{installed,installed.back(spin)}};
}

// The offshore duty vessel exists independently of the planned deorbit
// station. No landing point is sent to its navigator at activation.
Vec3 standby() {
    const auto frame=geographic(data::latitude,data::longitude);
    return displace(frame.up,frame.east*data::pad_ship[0]+frame.north*data::pad_ship[1]);
}
}

bool Flight::escapeDrill(bool on) {
    if(phase!=Phase::Pad || escape.drill==on) return false;
    escape.drill=on;
    if(on) escape.beforeWind=options.wind;
    options.wind=on?data::pad_wind:escape.beforeWind;
    mark(on?"pad-exercise":"pad-reset",bit(ES),options.wind);
    return true;
}

bool Flight::canEscape() const {
    return phase==Phase::Count && arm>=1. && umbilical>=1. && boarded && checked &&
        remaining>0 && attached==allParts && !escape.active();
}

bool Flight::startEscape() {
    if(!canEscape()) return false;
    held=poll=false;
    escape.fired=launched=tick;
    attached=crewStack;
    // Positions and tangential velocities are evaluated from the same
    // rotating launch frame, without a separation velocity jump.
    restrain();
    keepLower(world());
    const auto warnings=habitat.warnings;
    habitat.leaveService();
    escape.peakHeight=primary.s.r.length()-data::radius;
    rescue.withdraw();
    const auto ship=standby();
    rescue.ship={ship,ship};
    rescue.assigned=true;
    transition(Phase::Escape,"pad-abort",crewStack,seconds(remaining));
    reportWarnings(warnings);
    mark("escape-ignition",bit(ES));
    mark("local-standby",0,seaRange(ship,geographic(data::latitude,data::longitude).up));
    return true;
}

void Flight::keepLower(double time) {
    const auto frame=launchFrame(time);
    for(unsigned i=HS1;i<=SM;++i) {
        auto& part=detached[i];
        part.body=parked(frame,station(i));
        part.mass=data::dry[i]+stores[i];
        part.released=escape.fired;
    }
}

// First approximation to pressure recovery in the departing fairing wake.
// H06 constrains the length scale only. Do not apply full free-stream
// moments while the capsule is still inside the shroud.
double Flight::wakeExposure() const {
    const double x=std::clamp(escape.opening/data::escape_geometry[1],0.,1.);
    return .15+.85*x*x*(3.-2.*x);
}

void Flight::escapeStep() {
    const auto prior=primary;
    if(phase==Phase::Reorient && sea.origin<0 && primary.s.r.length()<data::radius+2800.
       && primary.s.r.dot(primary.s.v)<0.) acquireWater();
    advanceTracks();
    const bool tower=phase==Phase::Escape;
    const unsigned count=10*options.refinement;
    const double slice=dt/count;
    const auto release=seconds(escape.fired);
    const auto frame=launchFrame(world()+.5*dt);
    for(unsigned i=0;i<count;++i) {
        double age=seconds(tick-escape.fired)+i*slice;
        double h=slice;
        if(escape.departed<0) {
            // Until breakaway the deck supplies the remaining normal force.
            // Consume the actual charge while restrained. Solve inside this
            // substep so changing integration rate doesn't change the kick.
            const auto supported=[&](double t) {
                auto tank=stores;
                const double burned=pulse(EscapeMotor::Low,t,0.).spent+
                    4.*pulse(EscapeMotor::High,t,0.).spent+
                    pulse(EscapeMotor::Pitch,t-data::pitch_times_es[0],0.).spent;
                tank[ES]=inventory()[ES]-burned;
                const auto mass=aggregate(tank,crewStack);
                const auto axes=launchFrame(release+t);
                const auto hold=parked(axes,mass.centre);
                const auto load=pullAway(hold,mass,release+t,t,0.,options.wind,options.atmosphere,
                                         options.dragScale,options.thrustScale);
                const auto net=attraction(hold.s.r,options.j2)+load.force/mass.kg-spin.cross(hold.s.v);
                return std::tuple{net.dot(axes.up)<=0.,hold,tank[ES]};
            };
            auto end=age+slice;
            const auto [still,deck,left]=supported(end);
            if(still) {
                primary=deck;
                stores[ES]=left;
                continue;
            }
            double low=age,high=end;
            for(unsigned j=0;j<32;++j) {
                const double mid=(low+high)*.5;
                if(std::get<0>(supported(mid))) low=mid;
                else high=mid;
            }
            const auto lift=supported(high);
            primary=std::get<1>(lift);
            stores[ES]=std::get<2>(lift);
            escape.departed=tick+1;
            escape.deckTime=age=high;
            h=end-high;
            if(h<=0.) continue;
        }
        const double now=release+age;
        const auto m=bodyMass();
        const auto forces=[&](Rigid state,double offset,double sample) {
            const double when=now+offset;
            if(tower) return pullAway(state,m,when,age+offset,sample,options.wind,
                                     options.atmosphere,options.dragScale,options.thrustScale);
            const auto& s=state.s;
            const auto air=atmosphere(s.r.length()-data::radius,options.atmosphere);
            const auto rel=s.v-spin.cross(s.r)-windAt(s.r,when,options.wind);
            auto loads=entryLoad(air,rel,state.att.q,options.dragScale);
            const double exposure=wakeExposure();
            loads.q*=exposure;
            const auto force=loads.force*exposure;
            const auto acc=attraction(s.r,options.j2)+force/m.kg-spin.cross(s.v);
            const auto rate=rel.cross(acc)/std::max(1.,rel.dot(rel));
            return EscapeLoads{force,entryTorque(loads,state.att,m.inertia,rate)};
        };
        const auto& state=primary.s;
        const auto first=forces(primary,0.,0.);
        const auto g=attraction(state.r,options.j2);
        const auto half=h*.5;
        const Rigid midpoint{{state.r+state.v*half,state.v+(g+first.force/m.kg)*half},
                             rotate(primary.att,m.inertia,first.torque,half)};
        const auto load=forces(midpoint,half,h);
        const double spent=load.flow*h;
        if(tower) stores[ES]-=spent;
        const double kg=m.kg-spent*.5;
        const auto acceleration=load.force/kg;
        const auto net=attraction(midpoint.s.r,options.j2)+acceleration;
        primary.s={state.r+midpoint.s.v*h,state.v+net*h};
        primary.att=rotate(primary.att,m.inertia,load.torque,h);
        escape.peakLoad=std::max(escape.peakLoad,acceleration.length()/g0);
        maxG=std::max(maxG,escape.peakLoad);
        if(tower) escape.peakLateral=std::max(escape.peakLateral,std::abs(frame.east.dot(acceleration)));
    }
    ++tick;
    checkEscape();
    if(!tower && !terminal() && phase==Phase::Reorient) touchSurface(prior);
    advanceHabitat();
}

void Flight::checkEscape() {
    const auto r=read();
    auto& e=escape;
    const double age=seconds(tick-e.fired);
    if(r.pressure>maxQ) {maxQ=r.pressure;peakTick=tick;}
    if(r.height>e.peakHeight) {e.peakHeight=r.height;e.peak=tick;}
    if(phase==Phase::Escape) {
        if(tick==e.departed) mark("escape-liftoff",bit(ES),e.deckTime);
        // Both bounds from integer ticks. Subtracting dt from 0.95 can
        // move the previous endpoint below the already crossed 0.90 s.
        const double previous=seconds(tick-e.fired-1);
        const auto crosses=[&](double edge) {return previous<edge && age>=edge;};
        if(crosses(data::grid_span)) mark("grids-open",bit(ES));
        if(crosses(data::pitch_times_es[0])) mark("pitch-ignition",bit(ES));
        for(const auto motor:{EscapeMotor::High,EscapeMotor::Low}) {
            const auto end=actionTime(motor);
            if(crosses(end)) mark(motor==EscapeMotor::High?"high-tail":"low-tail",bit(ES));
        }
        if(e.departed<0 && age>=1.) return fail("escape-no-lift");
        if(e.departed>=0 && r.radial<0. && r.height<1000.) return fail("escape-too-low");
        if(e.moduleFree<0) {
            const auto fit=clearance(primary,r.mass.centre.z,detached[SM].body,SM);
            e.wingMargin=std::min(e.wingMargin,fit.radial);
            if(fit.radial<=0.) return fail("service-contact");
            if(fit.axial>=0.) {
                e.moduleFree=tick;
                mark("service-clear",bit(SM),fit.axial);
            }
        }
        if(age>=data::escape_clocks[0] && r.pressure<=data::escape_q[0] && r.height>=1000.) {
            e.separationQ=r.pressure;
            release(bit(ES),"escape-release");
            if(terminal()) return;
            transition(Phase::Reorient,"shield-free",bit(CM),r.pressure);
        }
    }
    if(phase!=Phase::Reorient) return;
    const auto& tower=detached[ES];
    const auto axis=tower.body.att.q.apply(Z);
    const auto delta=tower.body.s.r-primary.s.r;
    e.opening=axis.dot(delta)-(data::stations[ES]-data::stations[CM]);
    if(e.clear<0) {
        const auto fit=clearance(tower.body,data::stations[ES],primary,CM);
        e.crewMargin=std::min(e.crewMargin,fit.radial);
        if(e.opening<-.01 || fit.radial<=0.) return fail("fairing-contact");
        if(e.opening>=data::escape_geometry[0] && fit.axial>=0.) {
            e.clear=tick;
            mark("shroud-clear",bit(ES),e.opening);
        }
    }
    const auto now=read();
    const auto attitude=entryLoad(now.air,now.relative,primary.att.q,options.dragScale);
    e.alpha=attitude.alpha;
    if(e.clear>=0 && seconds(tick-tower.released)>=data::escape_clocks[1] &&
       e.alpha<=data::escape_alpha && now.radial<0. && now.mach<.75 &&
       now.pressure>=data::escape_q[1] && now.pressure<data::escape_q[2] &&
       now.height<=data::cover_gate && habitat.powered && rig.fault!=8)
        deployCover();
}
} // namespace sitara
