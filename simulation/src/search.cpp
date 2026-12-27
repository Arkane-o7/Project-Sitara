#include "sitara/scalar.hpp"
#include "sitara/forecast.hpp"

namespace sitara {
namespace {
Vec3 towardGoal(Vec3 origin,Vec3 goal,double limit) {
    const double d=seaRange(origin,goal);
    const double speed=std::min({limit,d*.37,std::sqrt(1.28*d)});
    return towards(origin,goal)*speed;
}
Vec3 shipLocal(Vec3 ship,Vec3 pos) {
    return seaAxes(ship).local((pos-ship)*data::radius);
}
Vec3 shipPoint(Vec3 ship,double east,double north) {
    const auto axes=seaAxes(ship);
    return displace(ship,axes.east*east+axes.north*north);
}
bool alongsideShip(Vec3 local,double margin) {
    return std::abs(local.x)<=data::ship_scale[1]*.5+margin &&
        local.y>=-data::ship_scale[0]-margin && local.y<=margin;
}
} // namespace

// Route a navigator around the occupied ship rectangle in the tangent
// chart. The standby berth is just outside the north-facing stern gate.
Vec3 avoidHull(Vec3 ship,Vec3 here,Vec3 goal,bool& changed,double margin) {
    const auto start=shipLocal(ship,here),end=shipLocal(ship,goal);
    const auto d=end-start;
    double lo=0.,hi=1.;
    const auto slab=[&](double x,double v,double left,double right) {
        if(std::abs(v)<1.e-10) return x>=left && x<=right;
        auto a=(left-x)/v,b=(right-x)/v;
        lo=std::max(lo,std::min(a,b));
        hi=std::min(hi,std::max(a,b));
        return hi>=lo;
    };
    const double half=.5*data::ship_scale[1]+margin,bow=-data::ship_scale[0]-margin;
    changed=slab(start.x,d.x,-half,half) && slab(start.y,d.y,bow,margin);
    if(!changed) return goal;
    const auto side=std::copysign(half+24.,std::abs(start.x)>half?start.x:end.x);
    const double north=margin+7.;
    const double tip=start.y>=margin?north:start.y<=bow?bow-15.:end.y>0.?north:bow-15.;
    if(std::abs(start.x)>half && (start.y>=margin || start.y<=bow))
        return shipPoint(ship,side,end.y>=margin?north:bow-15.);
    return shipPoint(ship,side,tip);
}

Vec3 Recovery::berth(Tick now) const {return shipPoint(ship.at(now),0.,data::boat_reach[0]);}

bool Flight::delayBoat(double extra) {
    auto& b=rescue.boat;
    if(extra<=0. || extra>data::boat_schedule[1] || !std::isfinite(extra) ||
        b.out() || b.delay || extra!=std::trunc(extra) || (phase!=Phase::Orbit && !returning() && phase!=Phase::Afloat)) return false;
    b.delay=ticks(extra);
    if(!b.delay) return false;
    mark("response-delayed",0,seconds(b.delay));
    return true;
}
Tick Flight::dispatchAt() const {
    return sea.touch<0?-1:std::max(rescue.ship.stop,sea.touch+ticks(data::boat_schedule[0])+rescue.boat.delay);
}
bool Flight::dispatchable() const {
    if(phase!=Phase::Afloat || rescue.boat.out() || tick<dispatchAt()) return false;
    const auto report=rescue.latest(tick);
    return report.valid() && seaRange(rescue.ship.at(tick),report.up)<=data::boat_radius;
}
bool Flight::boatReady() const {
    const auto& b=rescue.boat;
    return phase==Phase::Afloat && b.order!=BoatOrder::Helm && b.order!=BoatOrder::Recall &&
           b.alongside>=0 && b.sight(tick) && sea.upright>=0;
}

bool Flight::orderBoat(BoatOrder mode) {
    auto& b=rescue.boat;
    if(phase!=Phase::Afloat || rescue.tow.active() || b.order==mode || mode==BoatOrder::Search || mode==BoatOrder::Berth ||
       mode==BoatOrder::Helm || mode==BoatOrder::Tow) return false;
    if(!b.out()) {
        if((mode!=BoatOrder::Track && mode!=BoatOrder::Fix) || !dispatchable()) return false;
        b.started=tick;
        b.up=rescue.berth(tick);
        const auto earth=Quaternion::about(Z,spin.z*world());
        const auto wave=sea.patch.sample(earth.apply(b.up*data::radius),world());
        b.level=wave.level;
        b.normal=earth.back(wave.gradient).unit();
        b.heading=seaAxes(b.up).north;
        mark("boat-launched");
    }
    b.order=mode;
    b.leg=0;
    if(mode==BoatOrder::Track || mode==BoatOrder::Fix) b.assigned=rescue.latest(tick);
    if(mode==BoatOrder::Hold) b.goal=b.up;
    if(mode==BoatOrder::Recall) b.goal=rescue.berth(tick);
    mark("boat-order",0,static_cast<unsigned>(mode));
    return true;
}

bool Flight::steerBoat(double bearing) {
    auto& b=rescue.boat;
    if(phase!=Phase::Afloat || rescue.tow.active() || !b.out() || !(bearing>=0. && bearing<360.) ||
       (b.order==BoatOrder::Helm && b.course==bearing*rad)) return false;
    b.order=BoatOrder::Helm;
    b.course=bearing*rad;
    mark("boat-course",0,bearing);
    return true;
}
bool Flight::throttleBoat(double speed) {
    auto& b=rescue.boat;
    const auto& tow=rescue.tow;
    const auto maximum=data::boat_speeds[tow.deployed()?2:0];
    if(phase!=Phase::Afloat || (tow.active() && !tow.deployed()) || tow.arrived>=0 ||
       !b.out() || !(speed>=0. && speed<=maximum) ||
       b.limit==speed) return false;
    b.limit=speed;
    mark("boat-speed",0,speed);
    return true;
}

// Guidance can see the ship, received reports and the boat's own instruments.
// No Flight, CM state, splash point or sensor truth enters this calculation.
Vec3 Recovery::steer(Tick now) {
    auto& b=boat;
    const auto axes=seaAxes(b.up);
    const auto fix=latest(now);
    const bool close=b.sight(now);
    const auto vessel=ship.at(now);
    const double cap=b.limit;
    b.avoiding=false;
    const bool tracking=b.order==BoatOrder::Track || b.order==BoatOrder::Search;
    if(tracking && (close || (fix.source!=Source::Estimate && fix.measured>b.assigned.measured))) {
        b.order=BoatOrder::Track;
        b.leg=0;
        b.assigned=fix;
    }
    if(b.order==BoatOrder::Helm)
        return (axes.north*scalar::cos(b.course)+axes.east*scalar::sin(b.course))*cap;
    if(b.order==BoatOrder::Track || b.order==BoatOrder::Fix) {
        b.goal=b.assigned.up;
        if(!close && seaRange(b.up,b.goal)<12. && (b.assigned.source==Source::Estimate ||
            now-b.assigned.measured>ticks(10))) {
            b.order=BoatOrder::Search;
            b.leg=0;
        }
    }
    if(b.order==BoatOrder::Search && (!b.leg || seaRange(b.up,b.goal)<9.)) {
        // Expanding square from the last report. Alternate north, east,
        // south, west, increasing travel after each pair of legs.
        const auto end=seaAxes(b.goal);
        const unsigned n=b.leg++;
        const double width=.9*data::boat_eye[1];
        const auto d=n%2?end.east:end.north;
        b.goal=displace(b.goal,d*((n&2?-width:width)*(1.+n/2)));
    }
    if((tracking || b.order==BoatOrder::Fix) && close) {
        // Approach on the side towards the ship. This leaves room for
        // swimmers and a future tow without passing through the capsule.
        const auto p=b.project(now);
        const auto axis=towards(p,berth(now));
        const double gap=data::boat_reach[1];
        b.goal=displace(p,axis*gap);
        const auto toBoat=towards(p,b.up);
        if(toBoat.dot(axis)<.78 && seaRange(b.up,p)<3.*gap) {
            // A single flank waypoint can become a trap when the boat
            // reaches it with the same cross-track angle. Aim one short
            // arc ahead and leave room inside the chord for the hull.
            const double a=scalar::atan2(p.dot(toBoat.cross(axis)),toBoat.dot(axis));
            const double step=std::clamp(a,-50.*rad,50.*rad);
            b.goal=displace(p,Quaternion::about(p,step).apply(toBoat)*(gap*1.48));
        }
        const double maxV=std::min(cap,data::boat_speeds[1]+std::max(0.,(b.range(now)-22.)*.075));
        auto v=towardGoal(b.up,avoidHull(vessel,b.up,b.goal,b.avoiding),maxV)+b.drift;
        return v*(cap/std::max({1.e-10,v.length(),cap}));
    }
    const auto goal=avoidHull(vessel,b.up,b.goal,b.avoiding);
    return towardGoal(b.up,goal,cap);
}

void Flight::watchBoat() {
    auto& b=rescue.boat;
    const bool prior=b.sight(tick-1);
    const auto me=fixedAt(primary.s.r,world()).unit();
    if((tick-b.started)%ticks(data::boat_stable[1])==0) {
        const bool day=solar(world()).direction.dot(primary.s.r)>0.;
        b.watch(me,tick,well.entered<0 && b.lineOfSight(primary.s.r,sea.patch,world(),day),seed);
    }
    if(!prior && b.sight(tick))
        mark(b.lost>=0?"boat-reacquired":"boat-sighting",0,b.range(tick));
    if(prior && !b.sight(tick)) {
        b.lost=tick;
        mark("boat-lost-sight");
    }
    const double gap=b.range(tick);
    const bool near=b.sight(tick) && gap>=data::boat_reach[2] && gap<=data::boat_reach[3];
    const bool stable=near && b.order!=BoatOrder::Tow && b.order!=BoatOrder::Helm && b.order!=BoatOrder::Recall &&
                      (b.velocity-b.drift).length()<data::boat_motion[0] &&
                      sea.upright>=0 && sea.now.tilt<data::heel_limits[0] && b.visible;
    b.steady=stable?b.steady+1:0;
    if(b.alongside<0 && b.steady>=ticks(data::boat_stable[0])) {
        b.alongside=tick;
        mark("boat-alongside",0,gap);
    } else if(b.alongside>=0 && !stable) {
        b.alongside=-1;
        mark("boat-stand-off");
    }
    // Round-ended planform. Test the whole keel, including a bow-first
    // approach. The physical collision test never feeds the navigator.
    const double halfBeam=.5*data::boat_scale[1];
    const double halfKeel=.5*data::boat_scale[0]-halfBeam;
    const Vec3 offset=(me-b.up)*data::radius;
    const double along=std::clamp(b.heading.dot(offset),-halfKeel,halfKeel);
    if((offset-b.heading*along).length()<data::boat_reach[4]+halfBeam) {
        fail("boat-contact");
        return;
    }
    const auto local=shipLocal(rescue.ship.at(tick),b.up);
    if(alongsideShip(local,data::boat_scale[0]*.5)) fail("vessel-contact");
    else if(!well.active() && alongsideShip(shipLocal(rescue.ship.at(tick),me),2.25)) fail("capsule-vessel-contact");
}

void Flight::updateBoat() {
    auto& b=rescue.boat;
    if(!rescue.tow.active() && b.alongside<0 && tick-sea.touch>=ticks(data::boat_schedule[2])) return fail("response-missed");
    if(!b.out()) return;
    if(rescue.tow.parted==tick) return fail("tow-link-lost");
    if(!rescue.tow.deployed()) {
        const auto prior=b.order;
        const auto cmd=rescue.steer(tick-1);
        if(prior!=b.order) mark(b.order==BoatOrder::Search?"boat-search":"boat-track");
        b.propel(sea.patch,world()-dt,cmd);
    }
    watchBoat();
    if(terminal()) return;
    if(rescue.tow.deployed()) finishTow();
    else if(rescue.tow.active()) swim();
    const auto range=seaRange(b.up,rescue.ship.at(tick));
    if(range>data::boat_radius) return fail("boat-out-of-area");
    if(b.order==BoatOrder::Recall && seaRange(b.up,rescue.berth(tick))<.65 && b.velocity.length()<.35) {
        const auto wait=b.delay;
        b=Boat{};
        b.delay=wait;
        mark("boat-returned");
    }
}

} // namespace sitara
