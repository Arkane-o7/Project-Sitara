#include "sitara/scalar.hpp"
#include "sitara/arrival.hpp"
#include "sitara/entry.hpp"
#include "sitara/elevation.hpp"
#include "sitara/flight.hpp"

namespace sitara {

namespace {
Footpoint nadirPoint(Vec3 position,double world) {
    if (position.dot(position)<1.) return {};
    const auto up=position.unit();
    const double lat=scalar::asin(std::clamp(up.z,-1.,1.));
    const double lon=std::remainder(scalar::atan2(up.y,up.x)-spin.z*world,tau);
    return {lat,lon,{}};
}
}

double terrainCandidate(Vec3 position,double world) {
    const auto p=nadirPoint(position,world);
    return relief(p.lat/rad,p.lon/rad);
}

Footpoint footpoint(Vec3 position,double world) {
    if(position.dot(position)<1.) return {};
    auto site=nadirPoint(position,world);
    site.chart=surface(site.lat/rad,site.lon/rad);
    if(site.chart.kind==SurfaceKind::Land) site.level=relief(site.lat/rad,site.lon/rad);
    return site;
}

namespace {
Arrival descend(State s,double world,double kg,const DescentAir& a,unsigned refinement,double bank,
                double heatBudget=-1.,double lastHeat=0.,ReturnTrack* track=nullptr) {
    const double since=track && !track->samples.empty()?track->samples.back().offset:0.;
    if(kg<1000 || s.r.dot(s.v)>=0 || refinement<1 || refinement>8) return {};
    // Equivalent point mass while suspended. Drop the discarded cover and
    // drogues, retain the load carried on the lines. The live rig separately
    // integrates each body. Allow finite extension before reefed inflation.
    const double cosine=scalar::cos(bank),sine=scalar::sin(bank);
    Rig nominal;
    nominal.fabric[firstDrogue].stretch=0;
    nominal.fabric[firstMain].stretch=0;
    const auto extraDrag=[&](unsigned id,double age) {
        nominal.fabric[id].fill=nominal.openingAt(id,age);
        return nominal.areaCd(id);
    };
    double elapsed=0.,cover=-1.,pilots=-1.;
    while(elapsed<1800.) {
        const double height=s.r.length()-data::radius;
        if (!(height>0.)) return {};
        if(cover<0. && height<=data::cover_gate) {
            const auto air=atmosphere(height,a.density);
            const auto rel=s.v-spin.cross(s.r)-windAt(s.r,world+elapsed,a.wind);
            if(air.sound<=0. || rel.length()>=.75*air.sound || .5*air.rho*rel.dot(rel)>=13000.)
                return {};
            cover=elapsed;
            kg-=data::cover_kg+2*data::chute_mass[CoverLines];
        }
        if(pilots<0. && height<=data::pilot_gate && cover>=0. && elapsed-cover>6.) {
            pilots=elapsed;
            kg-=2*data::chute_mass[Drogues]+3*data::chute_mass[Pilots];
        }
        const double step=(height>15000.?1.:.25)/refinement;
        const auto next=rk4(s,elapsed,step,[&](State y,double t) {
            const auto air=atmosphere(y.r.length()-data::radius,a.density);
            const auto v=y.v-spin.cross(y.r)-windAt(y.r,world+t,a.wind);
            const double speed=v.length();
            const double mach=air.sound>0?speed/air.sound:(speed>1500.?data::cm_mach.back():0.);
            const double area=crewArea*entryCd(mach)*a.dragScale;
            auto force=drag(air,v,area);
            if(cover<0.) {
                const double gain=data::cm_ld*scalar::sin(entryTrim(air,speed))/scalar::sin(data::trim_angle);
                const auto left=y.r.cross(v);
                const auto lift=v.cross(left);
                if(lift.dot(lift)>1.) {
                    auto axis=lift.unit();
                    if(bank!=0.) axis=axis*cosine+left.unit()*sine;
                    force=force+axis*(force.length()*gain);
                }
            } else {
                // Allow for cover clearance and drogue line stretch, then pilot
                // inflation and main line extension. These two delays are estimates.
                const auto areaCd=pilots<0.?2*extraDrag(firstDrogue,t-cover-1.4)
                                           :3*extraDrag(firstMain,t-pilots-1.8);
                force=force+drag(air,v,areaCd);
            }
            return State{y.v,attraction(y.r,a.j2)+force/kg};
        });
        const double after=next.r.length()-data::radius;
        if(cover<0. && heatBudget>=0.) {
            // Carry the actual remaining energy budget into the reduced
            // descent. Match the live trapezoid on the coarser time grid.
            const auto air=atmosphere(after,a.density);
            const auto rel=next.v-spin.cross(next.r)-windAt(next.r,world+elapsed+step,a.wind);
            const double heat=entryHeat(air,rel.length());
            heatBudget-=.5*(lastHeat+heat)*step;
            if(heatBudget<=0.) return {};
            lastHeat=heat;
        }
        if(after<8000. && after<=terrainCandidate(next.r,world+elapsed+step) &&
           after<=footpoint(next.r,world+elapsed+step).level) {
            double l=0.,t=1.;
            for(int i=0;i<20;++i) {
                const double x=.5*(l+t);
                const auto r=s.r+(next.r-s.r)*x;
                if(r.length()>data::radius+footpoint(r,world+elapsed+x*step).level) l=x;
                else t=x;
            }
            const auto r=s.r+(next.r-s.r)*t, v=s.v+(next.v-s.v)*t;
            elapsed+=t*step;
            if(pilots<0.) return {};
            if(track) track->record(since+elapsed,r,true);
            return {footpoint(r,world+elapsed),elapsed,cover,-r.unit().dot(v)};
        }
        s=next;
        elapsed+=step;
        if(track) track->record(since+elapsed,s.r);
    }
    return {};
}
} // namespace

Arrival predictArrival(State s,double world,double kg,const DescentAir& a,unsigned refinement,ReturnTrack* track) {
    return descend(s,world,kg,a,refinement,0.,-1.,0.,track);
}

Arrival predictTouchdown(const Flight& live,double requested) {
    if(live.phase!=Phase::Entry || live.attached!=bit(CM) || live.rig.fault ||
       live.steering.mode!=Pointing::Shield || !live.habitat.powered || live.stores[CM]<=0. ||
       !std::isfinite(requested) || std::abs(requested)>90.*rad ||
       (requested!=live.entry.bank && !live.canBank())) return {};
    // A finite roll changes the lift during the most consequential part of
    // entry. Propagate the actual attitude, tilt, pulses and mass loss in a
    // copy until the roll settles or the air can no longer sustain lift.
    auto trial=live;
    trial.entry.bank=requested;
    for(;;) {
        const auto error=trial.aimError();
        if((std::abs(error.angle.z)<.5*rad && std::abs(error.rate.z)<.12*rad) ||
           (trial.entry.loads.trim<.2*rad && trial.primary.s.r.length()<data::radius+23000.)) break;
        // Allow twice the nominal half-turn time. Damping can delay
        // lock while the transonic trim falls away after a reversal.
        if(trial.tick-live.tick>=ticks(tau/data::slew_rate)) return {};
        trial.step();
        if(trial.phase!=Phase::Entry || trial.steering.mode!=Pointing::Shield) return {};
    }
    auto a=descend(trial.primary.s,trial.world(),trial.bodyMass().kg,trial.descentAir(),1,requested,
                   trial.entry.shield.left()*data::heat_limit,trial.entry.loads.heat);
    if(a.valid()) {
        const auto turn=seconds(trial.tick-live.tick);
        a.duration+=turn;
        a.cover+=turn;
    }
    return a;
}
} // namespace sitara
