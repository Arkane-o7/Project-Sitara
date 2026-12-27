#include "sitara/flight.hpp"

namespace sitara {

bool AttitudeControl::attending(Tick now) const {
    return (exposure>0 && observed<0) || (observed>=0 && now-observed<ticks(5)) ||
        (locked>=0 && now-locked<ticks(2));
}

Misalignment Flight::aimError() const {
    if (steering.mode==Pointing::Drift) return {};
    const auto sun=steering.mode==Pointing::Sun?solar(world()).direction:Vec3{};
    return difference(primary.att,aim(steering.mode,primary.s,sun,steering.hold));
}

Sight Flight::windowView() const {
    return window(primary.s,primary.att,solar(world()).direction,world());
}

void Flight::coast(const char* reason) {
    auto& c=steering;
    if (c.mode==Pointing::Drift) return;
    c.mode=Pointing::Drift;
    c.locked=-1;
    c.stable=0;
    c.selected=tick;
    mark(reason,module);
}

bool Flight::point(Pointing mode) {
    if (phase!=Phase::Orbit || attached!=module || mode==steering.mode ||
        mode<Pointing::Drift || mode>Pointing::Retro) return false;
    if (mode!=Pointing::Drift && (!habitat.powered || stores[SM]<=0)) return false;
    auto& c=steering;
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
        stores[SM]<=0 || axis< -3 || axis>3 || !axis) return false;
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

void Flight::beginControl() {
    auto& c=steering;
    c.pulse={};
    if (c.mode==Pointing::Drift) return;
    if (!habitat.powered) return coast("attitude-unpowered");
    if (stores[SM]<=0) return coast("attitude-empty");
    c.pulse=jetCommand(aimError(),aggregate(stores,attached).inertia,stores[SM],dt);
    c.spent+=c.pulse.kg;
}

void Flight::endControl() {
    auto& c=steering;
    if (c.mode!=Pointing::Drift) {
        if (stores[SM]<=0) coast("attitude-empty");
        else if (!habitat.powered) coast("attitude-unpowered");
        else {
            const auto error=aimError();
            if (error.settled()) {
                ++c.stable;
                if (c.locked<0 && c.stable>=ticks(2)) {
                    c.locked=tick;
                    mark("attitude-locked",module,static_cast<int>(c.mode));
                }
            } else {
                c.stable=0;
                if (c.locked>=0 && (error.angle.length()>rad || error.rate.length()>.16*rad)) {
                    c.locked=-1;
                    mark("attitude-lost",module);
                }
            }
        }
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
