#include "sitara/forecast.hpp"

namespace sitara {
double lineTension(double length,double rest,double speed) {
    if(length<=rest || rest<=0.) return 0.;
    const double strain=(length-rest)/rest;
    const auto& e=data::tow_curve;
    const unsigned i=strain<e[0]?0:strain<e[1]?1:2;
    const double lower=i>0?e[i-1]:0.;
    const double load=.1*data::tow_strength*(i+(strain-lower)/(e[i]-lower));
    return std::max(0.,load+speed*data::tow_damping);
}
TowLine cable(const Rigid& cm,const Mass& m,Vec3 eye,Vec3 velocity,double rest) {
    const auto q=cm.att.q;
    const auto to=q.back(eye-cm.s.r);
    const auto& ring=data::buoy_ring;
    const auto radial=Vec3{to.x,to.y,0}.unit();
    // A sliding bridle distributes load over the near side of the ring.
    const auto arm=radial*ring[0]+Z*(data::stations[CM]+ring[2])-m.centre;
    const auto bridle=cm.s.r+q.apply(arm);
    const auto v=cm.s.v+q.apply(cm.att.rate.cross(arm));
    const auto length=(eye-bridle).length();
    const auto axis=(eye-bridle).unit();
    const double speed=axis.dot(velocity-v);
    const double tension=lineTension(length,rest,speed);
    return {eye,bridle,axis*tension,-axis*tension,length,rest,speed,tension};
}

namespace {
Vec3 tugTarget(Vec3 origin,Vec3 target,double cruise) {
    const double distance=seaRange(origin,target);
    return towards(origin,target)*std::min({cruise,distance*.18,std::sqrt(distance*.28)});
}
} // namespace

bool Flight::weakenTow(double fraction) {
    auto& t=rescue.tow;
    if(!(fraction>0. && fraction<1.) || t.capacity<data::tow_release || t.underway>=0 ||
       (phase!=Phase::Afloat && !returning() && phase!=Phase::Orbit)) return false;
    t.capacity=data::tow_release*fraction;
    mark("tow-link-damage",0,t.capacity);
    return true;
}

bool Flight::canTow() const {
    const auto& t=rescue.tow;
    return boatReady() && t.aboard>=0 && t.underway<0 && t.secured>=0 && t.fill==1.;
}

bool Flight::beginTow() {
    if(!canTow()) return false;
    auto& b=rescue.boat;
    b.order=BoatOrder::Tow;
    b.limit=data::boat_speeds[2];
    rescue.tow.underway=tick;
    mark("tow-started");
    return true;
}

SurfaceForce Flight::towLoad(double h) {
    auto& b=rescue.boat;
    auto& t=rescue.tow;
    const auto now=world()-h;
    const auto earth=Quaternion::about(Z,spin.z*now);
    const auto eye=earth.apply(b.up*(data::radius+b.eyeHeight()));
    const auto wave=sea.patch.sample(eye,now);
    const auto v=spin.cross(eye)+earth.apply(b.velocity)+wave.up*wave.up.dot(wave.water);
    t.line=cable(primary,bodyMass(),eye,v,data::tow_length);
    auto& line=t.line;
    if(line.tension>t.capacity) {
        t.parted=tick;
        mark("tow-released",0,line.tension);
        line.force=line.reaction={};
        line.tension=0.;
        b.propel(sea.patch,now,{}, {},h);
        return {};
    }
    if(line.tension>0. && t.hauling<0) {
        t.hauling=tick;
        mark("line-taut",0,line.tension);
    }
    t.peak=std::max(t.peak,line.tension);
    const auto& limits=data::tow_approach;
    const auto ship=rescue.ship.at(tick);
    const auto axis=seaAxes(ship).north;
    const auto staging=displace(ship,axis*limits[0]);
    if(t.aligned<0 && seaRange(staging,b.up)<limits[2]) {
        t.aligned=tick;
        mark("stern-alignment");
    }
    // Aft approaches use the straight approach lane once lined up.
    const auto aim=t.aligned<0?staging:displace(ship,axis*limits[1]);
    b.goal=avoidHull(ship,b.up,aim,b.avoiding,25.);
    const double ramp=t.hauling<0?0.:std::clamp(seconds(tick-t.hauling)/12.,0.,1.);
    const auto wanted=tugTarget(b.up,b.goal,std::min(b.limit,.42+(b.limit-.42)*ramp));
    b.propel(sea.patch,now,wanted,earth.back(line.reaction),h);
    const auto q=primary.att.q;
    return {line.force,q.back((line.bridle-primary.s.r).cross(line.force))};
}

void Flight::finishTow() {
    auto& t=rescue.tow;
    auto& b=rescue.boat;
    t.heel=std::max(t.heel,sea.now.tilt);
    if(t.arrived>=0) return;
    if(sea.unsteady>ticks(4.)) return fail("tow-instability");
    if(tick-t.underway>ticks(2.*data::boat_radius/data::boat_speeds[2])) return fail("tow-stalled");
    const bool holding=t.aligned>=0 && b.velocity.length()<.5 && seaRange(b.up,b.goal)<3. &&
                       b.sight(tick) && sea.upright>=0;
    t.steady=holding?t.steady+1:0;
    if(t.steady>=ticks(4.)) {
        t.arrived=tick;
        mark("stern-handoff",0,t.peak);
    }
}
} // namespace sitara
