#include "sitara/lunar.hpp"
#include "sitara/mechanics.hpp"

namespace sitara {
namespace {
constexpr double au=149597870700., solarMu=1.32712440041279419e20;
constexpr double moonMu=4.902800118e12; // P01, m^3/s^2
constexpr double start=1798331100.-data::epoch;
constexpr double d0=(data::epoch-946728000.)/86400.;
constexpr double meridian=(18.697375+24.065709824279*d0)*tau/24.;
constexpr double step=21600.;
constexpr int intervals=128;

// P60. Geocentre, apparent equator of date, 27 Dec 2026 00:20,
// 00:25 and 00:30 UTC. The short arc supplies the initial state only.
State initial() {
    const auto position=[](double ra, double dec, double km) {
        return geographic(dec*rad,ra*rad-meridian).up*(1000.*km);
    };
    const auto before=position(139.392182768,16.193285219,363261.11759);
    const auto after=position(139.490339597,16.153802200,363293.21199);
    return {position(139.441268417,16.173548413,363277.15739),(after-before)/600.};
}

State derivative(State state,double t) {
    const auto sun=solar(t);
    const Vec3 s=sun.direction*(sun.distanceAU*au);
    // Acceleration relative to the Earth, including the solar tide.
    return {state.v,gravity(state.r,data::mu+moonMu)+
        (gravity(state.r-s,solarMu)-gravity(-s,solarMu))};
}

// P61. Almanac short series for dates outside the integrated rehearsal.
// Applied as a position estimate in the same equatorial axes as solar().
Vec3 approximate(double seconds) {
    const double days=d0+seconds/86400.;
    const double t=days/36525.;
    const auto argument=[t](double phase,double rate){return (phase+rate*t)*rad;};
    const double a=argument(134.9,477198.85), b=argument(259.2,-413335.38);
    const double c=argument(235.7,890534.23), d=argument(269.9,954397.70);
    const double lon=argument(218.32,481267.833)+rad*(6.29*scalar::sin(a)-1.27*scalar::sin(b)
        +.66*scalar::sin(c)+.21*scalar::sin(d)-.19*scalar::sin(argument(357.5,35999.05))
        -.11*scalar::sin(argument(186.6,966404.05)));
    const double lat=rad*(5.13*scalar::sin(argument(93.3,483202.03))
        +.28*scalar::sin(argument(228.2,960400.87))-.28*scalar::sin(argument(318.3,6003.18))
        -.17*scalar::sin(argument(217.6,-407332.20)));
    const double parallax=rad*(.9508+.0518*scalar::cos(a)+.0095*scalar::cos(b)
        +.0078*scalar::cos(c)+.0028*scalar::cos(d));
    const auto tilt=Quaternion::about(X,(23.439-.00000036*days)*rad);
    const auto ecliptic=geographic(lat,lon).up*(data::radius/scalar::sin(parallax));
    return Quaternion::about(Z,-meridian).apply(tilt.apply(ecliptic));
}

Vec3 positionAt(double t) {
    const double index=(t-start)/step;
    if(index<=-4. || index>=intervals)return approximate(t);
    // Immutable integration boundaries make a seek independent of all
    // previous reads. Advance the residual time from its exact boundary.
    static const auto states=[]{
        std::array<State,intervals> grid{};
        grid[0]=initial();
        for(int i=1;i<intervals;++i)
            grid[i]=rk4(grid[i-1],start+(i-1)*step,step,derivative);
        return grid;
    }();
    const int i=static_cast<int>(std::max(0.,index));
    const double origin=start+i*step;
    const auto r=rk4(states[i],origin,t-origin,derivative).r;
    // Only for a different epoch or a very long free flight. Crossfade
    // over one day at the edge of the supported integration window.
    const double fade=std::max(-index,index-(intervals-4))*.25;
    return fade>0?r+(approximate(t)-r)*(fade*fade*(3.-2.*fade)):r;
}
} // namespace

Moon lunar(double seconds) {
    const auto r=positionAt(seconds);
    const auto sun=solar(seconds);
    const auto beam=sun.direction*(sun.distanceAU*au)-r;
    const double cosine=-r.unit().dot(beam.unit());
    return {r,.5*(1.+std::clamp(cosine,-1.,1.))};
}

} // namespace sitara
