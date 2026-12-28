#include "sitara/flight.hpp"
#include <algorithm>
#include <cmath>

namespace sitara {
double Squall::distance(Tick now) const {
    const double x=east(now);
    return std::sqrt(x*x+offset*offset);
}

double Squall::overcast(Tick now) const {
    if (!started()) return 0.;
    const double r=distance(now)/6000.;
    const double column=std::max(0.,1.-r*r);
    return column*column;
}

Tick Squall::remaining(Tick now) const {
    if (!started()) return 0;
    // Earliest review under constant translation and no further discharge.
    const double exit=std::sqrt(exclusion*exclusion-offset*offset);
    const Tick past=onset+static_cast<Tick>(std::ceil((approach+exit)*hz/speed));
    const Tick ready=lastFlash<0?past:std::max(past,lastFlash+guard);
    return std::max<Tick>(0,ready-now);
}

void Squall::advance(Flight& f) {
    const double t=seconds(f.tick-onset);
    // A dimensionless mixed-phase charge reservoir with leakage. The
    // electrical activity wanes independently of the surface gust front.
    if (t<=520.) {
        const double vigor=std::min(1.,(520.-t)/120.)*(1.+.27*scalar::sin(.043*t));
        charge+=dt*(vigor/51.-charge/180.);
        if (charge>=1.) {
            charge-=1.;
            lastFlash=f.tick;
            ++flashes;
            f.mark("weather-flash",0,distance(f.tick));
        }
    }
    if (remaining(f.tick-1)>0 && !remaining(f.tick)) f.mark("weather-window",0,flashes);
}

Vec3 Squall::outflow(Tick now,double height) const {
    if (!started()) return {};
    // Rain-cooled air spreading away from the downburst. This radial
    // profile vanishes at both the centre and the outside of the gust front.
    const double x=east(now),r=4250.;
    const double y2=(x*x+offset*offset)/(r*r);
    if (y2>=1.) return {};
    constexpr double peak=17.;
    const double scale=peak*(1.-y2)*2.598076211353316/r*
        scalar::exp(-std::max(0.,height-data::deck)/620.);
    return Vec3{-x*scale,-offset*scale,0.};
}

double Squall::extinction(Tick now,Vec3 local) const {
    if (!started()) return 0.;
    // Illustrative peak meteorological optical range 3 km, F43. The
    // envelope follows the rain shaft, separate from background haze.
    constexpr double beta=2.995732273553991/3000.; // -ln(0.05) / MOR, m^-1
    const double dx=east(now)-local.x,dy=offset-local.y;
    const double u=std::clamp((std::sqrt(dx*dx+dy*dy)-1150.)/2130.,0.,1.);
    return beta*(1.-u*u*(3.-2.*u));
}

double Squall::pathAverage(Tick now,Vec3 observer) const {
    constexpr int slices=24;
    double sum=0.;
    for (int i=0;i<slices;i++) sum+=extinction(now,observer*((i+.5)/slices));
    return sum/slices;
}

Vec3 padWind(const Flight& f,const Basis& site,double height) {
    const auto base=windAt(site.up*(data::radius+height),f.world(),f.options.wind);
    return base+site.global(f.squall.outflow(f.tick,height));
}

WeatherSample WeatherSample::observe(const Flight& f,const Basis& site) {
    const auto wind=padWind(f,site);
    const auto surface=site.local(wind);
    const auto low=padWind(f,site,2000.);
    const auto high=padWind(f,site,6000.);
    const auto& cell=f.squall;
    return {surface.x,surface.y,low.length(),high.length(),(low-wind).length(),
        cell.overcast(f.tick),cell.started()?cell.distance(f.tick):-1.,
        cell.lastFlash,cell.remaining(f.tick),cell.flashes};
}
} // namespace sitara
