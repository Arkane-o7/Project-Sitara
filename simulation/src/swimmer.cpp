#include "sitara/forecast.hpp"

namespace sitara {
Mass addBuoy(Mass m) {
    const auto& ring=data::buoy_ring;
    const double kg=data::responder_mass[1];
    const double station=data::stations[CM]+ring[2];
    const double z=(m.kg*m.centre.z+kg*station)/(m.kg+kg);
    const double dz=m.centre.z-z;
    const double shift=m.kg*dz*dz+kg*(station-z)*(station-z);
    // A thin circular band of fixed mass. Inflation increases displaced
    // volume. Retain the same mass and approximate inertia throughout.
    const double transverse=shift+.5*kg*ring[0]*ring[0];
    m.kg+=kg;
    m.centre.z=z;
    m.inertia=m.inertia+Vec3{transverse,transverse,kg*ring[0]*ring[0]};
    return m;
}

bool Flight::sendSwimmer() {
    if(!boatReady() || rescue.tow.active()) return false;
    auto& t=rescue.tow;
    auto& b=rescue.boat;
    t.start=tick;
    t.swimmer=displace(b.up,towards(b.up,b.project(tick))*(.5*data::boat_scale[1]));
    t.velocity=b.velocity;
    b.kg-=t.inWater();
    b.order=BoatOrder::Track;
    b.limit=data::boat_speeds[1];
    mark("swimmer-away",0,t.inWater());
    return true;
}

void Flight::swim() {
    auto& t=rescue.tow;
    auto& b=rescue.boat;
    if(!t.active() || t.aboard>=0) return;
    const double elapsed=seconds(tick-t.start);
    if(elapsed>=data::buoy_time[2] || seaRange(b.up,t.swimmer)>data::buoy_reach[2])
        return fail("swimmer-separated");
    const auto eyes=b.project(tick);
    const Vec3 side=towards(eyes,b.up);
    const bool inbound=t.secured>=0;
    const Vec3 goal=inbound?b.up:displace(eyes,side*data::buoy_reach[0]);
    const double remaining=seaRange(t.swimmer,goal);
    const auto here=Quaternion::about(Z,spin.z*world()).apply(t.swimmer*data::radius);
    const auto flow=fixedAt(sea.patch.sample(here,world()).water,world());
    const auto toward=towards(t.swimmer,goal);
    const auto drive=toward*(b.sight(tick) || inbound?std::min(data::boat_speeds[3],remaining):0.);
    const auto target=flow-t.swimmer*t.swimmer.dot(flow)+drive;
    const auto change=target-t.velocity;
    t.velocity=t.velocity+change*std::min(.1,.12/std::max(.001,change.length()));
    t.swimmer=displace(t.swimmer,t.velocity*dt);
    // A unilateral contact excludes the shoulder and the expanding
    // tube. Only the normal component directed into the hull is lost.
    const auto fixed=fixedAt(primary.s.r,world()).unit();
    const auto& ring=data::buoy_ring;
    const double exclusion=.25+(t.attached()?ring[0]+ring[1]*std::sqrt(t.fill):1.75);
    if(seaRange(fixed,t.swimmer)<exclusion) {
        const auto n=towards(fixed,t.swimmer);
        t.swimmer=displace(fixed,n*exclusion);
        const auto v=fixedAt(primary.s.v-spin.cross(primary.s.r),world());
        t.velocity=t.velocity-n*std::min(0.,(t.velocity-v).dot(n));
    }
    t.velocity=t.velocity-t.swimmer*t.velocity.dot(t.swimmer);
    t.travel+=t.velocity.length()*dt;
    if(inbound) {
        if(seaRange(t.swimmer,b.up)<.5*data::boat_scale[1]+.35) {
            t.aboard=tick;
            b.kg+=data::responder_mass[0];
            mark("swimmer-aboard",0,t.travel);
        }
        return;
    }
    if(!b.sight(tick) || seaRange(t.swimmer,goal)>data::buoy_reach[1] || sea.upright<0 || !b.visible) return;
    if(!t.attached()) {
        const auto prior=bodyMass();
        t.met=tick;
        const auto offset=primary.att.q.apply(bodyMass().centre-prior.centre);
        // Reference the new combined centre, preserving the world position
        // and rigid velocity of every point on the capsule.
        primary.s.r=primary.s.r+offset;
        primary.s.v=primary.s.v+primary.att.q.apply(primary.att.rate).cross(offset);
        sea.now.wave=sea.patch.sample(primary.s.r,world());
        mark("recovery-buoy",bit(CM),data::responder_mass[1]);
    }
    ++t.work;
    const auto& timing=data::buoy_time;
    const double u=std::clamp((seconds(t.work)-timing[0]+timing[1])/timing[1],0.,1.);
    t.fill=u*u*(3.-2.*u);
    if(t.work>=ticks(timing[0])) {
        t.secured=tick;
        mark("buoy-secured",bit(CM));
    }
}
} // namespace sitara
