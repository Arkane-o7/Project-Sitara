#include "sitara/scalar.hpp"
#include "sitara/flight.hpp"

namespace sitara {
double seaRange(Vec3 a,Vec3 b) {
    return data::radius*scalar::atan2(a.cross(b).length(),a.dot(b));
}

Vec3 displace(Vec3 here,Vec3 tangentMetres) {
    const double h=tangentMetres.length()/data::radius;
    return (here*scalar::cos(h)+tangentMetres.unit()*scalar::sin(h)).unit();
}

Vec3 towards(Vec3 here,Vec3 there) {
    return (there-here*here.dot(there)).unit();
}

Basis seaAxes(Vec3 up) {
    const auto east=Z.cross(up).unit();
    return {east,up.cross(east),up};
}

Vec3 ShipRoute::at(Tick now) const {
    if (start<0 || now<=start) return origin;
    if (now>=stop) return destination;
    const double t=seconds(now-start),u=seconds(stop-now);
    // Integrate a trapezoidal speed curve, with a triangular profile on
    // short repositioning legs. Use the tick-rounded duration throughout.
    const double peak=length/(seconds(stop-start)-ramp);
    const double along=t<ramp?.5*peak*t*t/ramp:u<ramp?length-.5*peak*u*u/ramp:peak*(t-.5*ramp);
    return displace(origin,towards(origin,destination)*along);
}

double ShipRoute::speed(Tick now) const {
    if(start<0 || now<=start || now>=stop) return 0.;
    const double t=std::min(seconds(now-start),seconds(stop-now));
    return length*std::min(1.,t/ramp)/(seconds(stop-start)-ramp);
}

bool ShipRoute::sail(Vec3 goal,Tick now,Tick deadline) {
    // Once moving, finish the leg before accepting a different order.
    // An immediate reversal would reset speed to zero in a single tick.
    if(now<stop && now>start) return false;
    const auto here=at(now);
    const double d=seaRange(here,goal);
    if(!std::isfinite(d) || d>2.1*data::return_radius || goal.dot(goal)<.99) return false;
    const auto heading=towards(here,goal);
    const double rise=std::min(90.,d/data::ship_speed);
    const Tick arrival=now+std::max<Tick>(1,static_cast<Tick>(std::ceil((d/data::ship_speed+rise)*hz)));
    if(arrival>deadline) return false;
    // Check the open-sea assumption at one-kilometre or closer intervals.
    // A nearshore route needs a chart of much finer resolution.
    const int count=std::max(1,int(std::ceil(d/1000.)));
    for(int i=0;i<=count;++i) {
        const auto p=displace(here,heading*(d*i/count));
        const auto chart=surface(scalar::asin(std::clamp(p.z,-1.,1.))/rad,scalar::atan2(p.y,p.x)/rad);
        if(chart.kind!=SurfaceKind::Ocean || chart.nearShore) return false;
    }
    *this={here,goal,now,arrival,d,rise};
    return true;
}

void Recovery::resetSite(bool alternate) {
    training=alternate;
    const auto& a=alternate?data::exercise_site:data::return_site;
    const auto station=geographic(a[0],a[1]);
    const auto start=displace(station.up,-station.north*data::station_offset);
    ship={start,start};
}

bool Flight::placeShip(bool alternate) {
    if(phase!=Phase::Pad || alternate==rescue.training) return false;
    rescue.resetSite(alternate);
    mark(alternate?"exercise-vessel":"nominal-vessel",0);
    return true;
}

void Flight::stationShip(const ReturnPlan& plan) {
    rescue.withdraw();
    if(!plan.arrival.valid() || plan.arrival.site.chart.kind!=SurfaceKind::Ocean) return;
    const auto& a=plan.arrival;
    const auto target=geographic(a.site.lat,a.site.lon);
    const auto station=displace(target.up,-target.north*data::station_offset);
    // A manual deboost may already be out of range. Keep the preceding
    // deployment if the new leg cannot be completed before splash.
    const Tick due=plan.at+ticks(plan.flight+a.duration);
    auto& r=rescue;
    r.estimate={target.up,due,due,data::return_drift,Source::Estimate};
    r.predicted=tick;
    r.assigned=r.ship.sail(station,tick,due-ticks(120.));
    if(r.assigned)
        mark("vessel-underway",0,r.ship.length);
    else mark("vessel-unavailable",0,seaRange(r.ship.at(tick),station));
}
} // namespace sitara
