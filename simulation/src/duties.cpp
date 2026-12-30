#include "sitara/scalar.hpp"
#include "sitara/flight.hpp"

namespace sitara {

bool AttitudeControl::attending(Tick now) const {
    return (exposure>0 && observed<0) || (observed>=0 && now-observed<ticks(5)) ||
        (locked>=0 && now-locked<ticks(2));
}

Vec3 AttitudeControl::requestedRate() const {
    // The same fixed instrument axes as the pilot's horizon. A positive
    // pitch turns +Z toward the top of the dial. Diagonals share the cap.
    const double az=data::heading+data::rail_yaw;
    const double s=scalar::sin(az),c=scalar::cos(az);
    const auto axes=Vec3{c*stick.x+s*stick.y,c*stick.y-s*stick.x,stick.z};
    return axes*(data::slew_rate/std::max(1.,stick.length()));
}

Attitude Flight::commandFrame() const {
    if (steering.mode==Pointing::Drift) return primary.att;
    if (steering.mode==Pointing::Hold && steering.stick.length()>0.)
        return {steering.hold,steering.requestedRate()};
    if (steering.mode==Pointing::Shield) {
        const auto& s=primary.s;
        const auto flow=s.v-spin.cross(s.r)-windAt(s.r,world(),options.wind);
        const auto z=-flow.unit();
        auto x=s.r.cross(flow).unit();
        if (x.length()<.5) x=z.cross(std::abs(z.z)>.9?X:Z).unit();
        auto q=Basis{x,z.cross(x),z}.rotation();
        auto rate=s.r.cross(s.v)/s.r.dot(s.r);
        if (phase==Phase::Entry) {
            const double height=s.r.length()-data::radius;
            const double ramp=std::clamp((data::entry_level-height-100.)/15000.,0.,1.);
            const double tilt=entryTrim(atmosphere(height,options.atmosphere),flow.length());
            q=(q*Quaternion::about(Z,entry.bank)*Quaternion::about(X,tilt*ramp)).unit();
            const auto acc=attraction(s.r,options.j2)-spin.cross(s.v)+entry.loads.force/aggregate(stores,attached).kg;
            if (flow.length()>1.) rate=flow.cross(acc)/flow.dot(flow);
        }
        return {q,q.back(rate)};
    }
    const auto sun=steering.mode==Pointing::Sun?solar(world()).direction:Vec3{};
    auto target=aim(steering.mode,primary.s,sun,steering.hold);
    if (phase==Phase::Deboost) {
        // Carry small accumulated lateral impulses into the next attitude
        // request. Only the physical jets can change the resulting thrust.
        const double expected=data::bias_time*data::service_thrust/aggregate(stores,attached).kg;
        const auto miss=target.q.back(home.impulseError);
        const auto axis=miss.cross(Z);
        const double angle=std::min(data::bias_angle,scalar::atan2(axis.length(),expected));
        const auto correction=Quaternion::about(axis.unit(),angle);
        target.q=(target.q*correction).unit();
        target.rate=correction.back(target.rate);
    }
    return target;
}

Misalignment Flight::aimError() const {
    return difference(primary.att,commandFrame());
}

Sight Flight::windowView() const {
    return window(primary.s,primary.att,solar(world()).direction,world());
}

void Flight::coast(const char* reason) {
    auto& c=steering;
    if (c.mode==Pointing::Drift) return;
    c.stick={};
    c.mode=Pointing::Drift;
    c.locked=-1;
    c.stable=0;
    c.selected=tick;
    mark(reason,attached);
}

bool Flight::point(Pointing mode) {
    if (home.armed>=0 || manoeuvre.running() || phase!=Phase::Orbit || attached!=module || mode==steering.mode ||
        !orbitalTarget(mode)) return false;
    if (mode!=Pointing::Drift && (!habitat.powered || stores[SM]<=0)) return false;
    auto& c=steering;
    c.stick={};
    c.mode=mode;
    c.hold=primary.att.q;
    c.locked=-1;
    c.stable=0;
    c.selected=tick;
    mark("attitude-mode",module,static_cast<int>(mode));
    return true;
}

bool Flight::trim(int axis) {
    if (phase!=Phase::Orbit || steering.mode!=Pointing::Hold || !habitat.powered ||
        steering.stick.length()>0. || stores[SM]<=0 || axis< -3 || axis>3 || !axis) return false;
    const Vec3 basis=std::abs(axis)==1?X:std::abs(axis)==2?Y:Z;
    auto& c=steering;
    // Increment the requested frame only. The real module still has to turn.
    c.hold=(c.hold*Quaternion::about(basis,(axis<0?-5:5)*rad)).unit();
    c.selected=tick;
    c.locked=-1;
    c.stable=0;
    mark("attitude-trim",module,axis);
    return true;
}

Misalignment Flight::insertionError() const {
    // Align the thrust axis with a local orbital direction. No demand
    // to undo a pilot's roll as part of a pitch or yaw correction.
    const auto& a=primary.att;
    const auto& s=primary.s;
    const auto desired=a.q.back(guidance(met()));
    const auto turn=Z.cross(desired);
    const auto axis=turn.length()<1.e-12 && desired.z<0.?X:turn.unit();
    const auto tracking=a.q.back(s.r.cross(s.v)/s.r.dot(s.r));
    const auto roll=Z*(pilot.stick.z*data::slew_rate);
    return {axis*scalar::atan2(turn.length(),desired.z),tracking+roll-a.rate};
}

void Flight::steerInsertion() {
    auto& c=steering;
    c.pulse={};
    if (!habitat.powered) return;
    // One opposed pair per axis, shared reservoir with main impulse.
    // Reserve this tick's main flow first so the last jet pulse can
    // never claim the same propellant as the main engine.
    const bool burning=phase==Phase::Circularize;
    const auto reserve=burning?dt*data::service_thrust/(g0*data::service_isp):0.;
    const auto roll=Z*(pilot.stick.z*data::slew_rate);
    c.pulse=jetCommand(insertionError(),aggregate(stores,attached).inertia,
                       stores[SM]-reserve,dt,false,burning,roll);
    c.spent+=c.pulse.kg;
}

void Flight::beginControl() {
    auto& c=steering;
    c.pulse={};
    if (c.mode==Pointing::Drift) return;
    if (!habitat.powered) return coast("attitude-unpowered");
    const bool crew=attached==bit(CM);
    const auto tank=crew?CM:SM;
    if (stores[tank]<=0) return coast("attitude-empty");
    const auto error=aimError();
    const auto pilotRate=c.stick.length()>0.?error.rate+primary.att.rate:Vec3{};
    c.pulse=jetCommand(error,aggregate(stores,attached).inertia,stores[tank],dt,
                       crew,phase==Phase::Deboost || manoeuvre.running(),pilotRate);
    if (manoeuvre.running()) manoeuvre.jetKg+=c.pulse.kg;
    if (crew) home.crewKg+=c.pulse.kg;
    else c.spent+=c.pulse.kg;
}

void Flight::endControl() {
    auto& c=steering;
    if (c.mode!=Pointing::Drift) {
        if (stores[attached==bit(CM)?CM:SM]<=0) coast("attitude-empty");
        else if (!habitat.powered) coast("attitude-unpowered");
        else {
            // Move the requested frame by one fixed tick. Only the jet
            // couples and other body torques change the actual attitude.
            const bool slewing=c.stick.length()>0.;
            if (slewing) {
                const auto rate=c.requestedRate();
                c.hold=(c.hold*Quaternion::about(rate.unit(),rate.length()*dt)).unit();
            }
            const auto error=aimError();
            if (!slewing && error.settled()) {
                ++c.stable;
                if (c.locked<0 && c.stable>=ticks(2)) {
                    c.locked=tick;
                    mark("attitude-locked",attached,static_cast<int>(c.mode));
                    if (phase==Phase::Orbit && home.armed>=0) reviewIgnition();
                }
            } else {
                c.stable=0;
                if (c.locked>=0 && (error.angle.length()>rad || error.rate.length()>.16*rad)) {
                    c.locked=-1;
                    mark("attitude-lost",attached);
                }
            }
        }
    }
    if (phase!=Phase::Orbit) return;
    if (manoeuvre.running()) {
        if (!habitat.powered) cutManoeuvre("power");
        else if (tick>=manoeuvre.cutoff()) cutManoeuvre("complete");
        else if (c.locked<0 || c.mode==Pointing::Drift) cutManoeuvre("alignment");
    }
    if (home.armed>=0) {
        if (c.mode==Pointing::Drift) cancelReturn();
        else if (c.locked>=0 && tick-home.reviewed>=ticks(20.)) reviewIgnition();
    }
    if (c.observed>=0) return;
    if (!habitat.powered || !habitat.enabled(ScienceDevice) ||
        habitat.drawnW+1.e-6<habitat.demandW) {
        c.exposure=0;
        return;
    }
    // A lit orbit is not necessarily over a lit patch of ground.
    const auto sight=windowView();
    if (!sight.steady || !sight.daylight) {
        if (c.exposure>=ticks(1)) mark("observation-lost",bit(CM),seconds(c.exposure));
        c.exposure=0;
        return;
    }
    ++c.exposure;
    if (c.exposure==ticks(data::observation_hold)) {
        c.observed=tick;
        c.fix=sight;
        mark("earth-observed",bit(CM),sight.elevation/rad);
    }
}
} // namespace sitara
