#include "sitara/scalar.hpp"
#include "sitara/data.hpp"
#include "sitara/elevation.hpp"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <limits>

namespace sitara {
namespace {
#include "sitara/elevation.inc"

using Offset=std::uint32_t;
constexpr Offset byte(Offset n) {
    return static_cast<unsigned char>(blocks[n>>12][n&4095]);
}
constexpr Offset word(Offset n) {
    return byte(n)|(byte(n+1)<<8);
}
constexpr Offset inland=word(8)|(word(10)<<16);
constexpr Offset island=word(12)|(word(14)<<16);
static_assert(island==inland+2*361*361 && island+721*721<=sizeof(blocks));

// Quarter-degree grid in 8 x 8 tiles. Omit the duplicate date line.
double altitude(Offset y,Offset x) {
    if(x>=1440) x=0;
    const auto tile=word(16+2*((y>>3)*180+(x>>3)));
    return word(16+2*91*180+128*tile+2*((y&7)*8+(x&7)));
}

template<typename F>
double sample(double y,double x,Offset last,F at) {
    const auto i=std::min(Offset(y),last-1),j=Offset(x);
    const double a=at(i,j),b=at(i+1,j);
    const double low=a+(x-j)*(at(i,j+1)-a);
    return low+(y-i)*(b+(x-j)*(at(i+1,j+1)-b)-low);
}
double fade(double x) {
    x=std::clamp(x,0.,1.);
    return x*x*(3.-2.*x);
}
double detail(double y,double x,double base,bool shar) {
    // Blend the outer 0.01 degree of each local tile into the parent field.
    const double mix=fade(std::min({x,y,.2-x,.2-y})*100.);
    const double fine=shar?
        sample(y*3600.,x*3600.,720,[](Offset i,Offset j) {return .25*byte(island+i*721+j);}):
        sample(y*1800.,x*1800.,360,[](Offset i,Offset j) {return word(inland+2*(i*361+j));});
    return base+mix*(fine-base);
}
} // namespace

double relief(double lat,double lon) {
    if(!std::isfinite(lat) || !std::isfinite(lon) || std::abs(lat)>90.)
        return std::numeric_limits<double>::quiet_NaN();
    lon=std::remainder(lon,360.);
    if(lon==180.) lon=-180.;
    const double base=sample(4.*(lat+90.),4.*(lon+180.),720,altitude);
    if(lat>18.1 && lat<18.3 && lon>16.9 && lon<17.1)
        return detail(lat-18.1,lon-16.9,base,false);
    if(lat<=13.6 || lat>=13.8 || lon<=80.1 || lon>=80.3) return base;
    const double z=detail(lat-13.6,lon-80.1,base,true);
    // G19 site centres. Apply the same estimated foot levels and transition
    // lengths as the authored launch-site mesh. Local ellipsoidal scales.
    const double east=(lon-80.2304)*108164.,north=(lat-13.7199)*110637.;
    const double d=std::max(std::abs(east),std::abs(north));
    constexpr double foot=data::deck-data::pedestal_height-.16;
    const double h=foot+(z-foot)*fade((d-85.)/145.);
    const double flp=scalar::hypot((lon-80.235)*108164.,(lat-13.733)*110637.);
    return 7.+(h-7.)*fade((flp-65.)/85.);
}
}
