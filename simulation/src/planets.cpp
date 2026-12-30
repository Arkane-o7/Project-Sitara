#include "sitara/planet.hpp"

namespace sitara::works {
namespace {
constexpr double sunMu=1.32712440041279419e20;

// Positions are at 00:25 UT. Work with differences inside the Hermite
// polynomial so the 1 AU origin does not enter the differentiated terms.
template<int Days> struct Track {
    static constexpr int n=420/Days;
    State samples[n+1];
    State at(double t) const {
        constexpr double span=Days*day;
        const double index=std::clamp(t/span,0.,double(n));
        const int i=std::min(n-1,int(index));
        const double u=index-i;
        const auto a=samples[i],b=samples[i+1];
        const auto delta=b.r-a.r;
        const auto c=delta*3-(a.v*2+b.v)*span;
        const auto d=(a.v+b.v)*span-delta*2;
        return {a.r+(a.v*span+(c+d*u)*u)*u,a.v+(c*2+d*(3*u))*(u/span)};
    }
};
#include "planet_track.inc"

Vec3 acceleration(Vec3 r,double t){
    const auto earth=earthSeries.at(t).r;
    const auto pair=[&](Vec3 p,double mu){
        return gravity(r-p,mu)-gravity(-p,mu);
    };
    // Sun-centred axes require the acceleration of the origin too.
    return gravity(r,sunMu)+attraction(r-earth,data::j2)-gravity(-earth,data::mu)
        +pair(marsSeries.at(t).r,marsMu)+pair(earth+moonSeries.at(t).r,moonMu)
        +pair(venusSeries.at(t).r,3.24858592e14)+pair(mercurySeries.at(t).r,2.2031868551e13)
        +pair(jupiterSeries.at(t).r,1.267127641e17)+pair(saturnSeries.at(t).r,3.79405848418e16);
}
}
State planetEarth(double world){return earthSeries.at(world);}
State planetMars(double world){return marsSeries.at(world);}

State solarStep(State x,double t,double seconds,Vec3 force,double mass,double flow){
    return rk4(x,0,seconds,[&](State at,double d){
        return State{at.v,acceleration(at.r,t+d)+force/(mass-d*flow)};
    });
}

int solarSpan(State x,double t){
    const auto earth=planetEarth(t),mars=planetMars(t);
    const double a=(x.r-earth.r).length(),b=(x.r-mars.r).length();
    const double d=std::min(a,b);
    if(d<12.e6)return 40;
    if(d<32.e6)return 160;
    if(d<100.e6)return 600;
    if(d<300.e6)return 2400;
    if(d<800.e6)return 6000;
    if(d<3.e9)return 18000;
    if(d<12.e9)return 72000;
    return 288000;
}

Quaternion marsRotation(double t){
    // NAIF PCK 00011, IAU Mars. Pole RA, Dec and prime meridian include
    // their periodic terms. TDB-UT is approximated by 69.184 seconds.
    const double days=2461401.517361111-2451545.+(t+69.184)/day,T=days/36525.;
    const auto s=[T](double a,double b){return scalar::sin((a+b*T)*rad);};
    const auto c=[T](double a,double b){return scalar::cos((a+b*T)*rad);};
    const double alpha=(317.269202-.10927547*T+.000068*s(198.991226,19139.4819985)
         +.000238*s(226.292679,38280.8511281)+.000052*s(249.663391,57420.7251593)
         +.000009*s(266.183510,76560.6367950)+.419057*s(79.398797,.5042615))*rad;
    const double dec=(54.432516-.05827105*T+.000051*c(122.433576,19139.9407476)
         +.000141*c(43.058401,38280.8753272)+.000031*c(57.663379,57420.7517205)
         +.000005*c(79.476401,76560.6495004)+1.591274*c(166.325722,.5042615))*rad;
    const double angle=(176.049863+350.891982443297*days+.000145*s(129.071773,19140.0328244)
         +.000157*s(36.352167,38281.0473591)+.000040*s(56.668646,57420.9295360)
         +.000001*s(67.364003,76560.2552215)+.000001*s(104.792680,95700.4387578)
         +.584542*s(95.391654,.5042615))*rad;
    const auto pole=(icrfX*scalar::cos(alpha)+icrfY*scalar::sin(alpha))*scalar::cos(dec)+icrfZ*scalar::sin(dec);
    const auto equinox=icrfZ.cross(pole).unit();
    const auto prime=Quaternion::about(pole,angle).apply(equinox);
    // Longitude zero +X, north +Y, increasing longitude toward -Z.
    return Basis{prime,pole,prime.cross(pole)}.rotation();
}
}
