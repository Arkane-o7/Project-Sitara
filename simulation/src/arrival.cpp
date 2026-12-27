#include "sitara/scalar.hpp"
#include "sitara/arrival.hpp"
#include "sitara/entry.hpp"
#include "sitara/elevation.hpp"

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

Arrival predictArrival(State s,double world,double kg,const DescentAir& a,unsigned refinement) {
    if(kg<1000 || s.r.dot(s.v)>=0 || refinement<1 || refinement>8) return {};
    // Equivalent point mass while suspended. Drop the discarded cover and
    // drogues, retain the load carried on the lines. The live rig separately
    // integrates each body. Allow finite extension before reefed inflation.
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
                const auto lift=v.cross(y.r.cross(v));
                if(lift.dot(lift)>1.) force=force+lift.unit()*(force.length()*gain);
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
            return {footpoint(r,world+elapsed),elapsed,cover,-r.unit().dot(v)};
        }
        s=next;
        elapsed+=step;
    }
    return {};
}
} // namespace sitara
