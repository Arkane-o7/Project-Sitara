#include "sitara/scalar.hpp"
#include "sitara/shore.hpp"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace sitara {
namespace coast {
namespace {
#include "sitara/shore.inc"

using Index=std::uint32_t;
constexpr int units=10000;
constexpr double rad=0.017453292519943295;
constexpr double margin=3000.*units/111195.;
constexpr Index byte(Index n) {
    return static_cast<unsigned char>(blocks[n>>12][n&4095]);
}
constexpr Index offset(int band) {
    const Index p=8+4*band;
    return byte(p)|(byte(p+1)<<8)|(byte(p+2)<<16)|(byte(p+3)<<24);
}
static_assert(offset(0)==8+4*361 && offset(360)<=sizeof(blocks));

int decode(Index& p) {
    Index code{},shift{},next;
    do {
        next=byte(p++);
        code|=(next&127)<<shift;
        shift+=7;
    } while(next&128);
    return (code&1) ? -int(code>>1)-1 : int(code>>1);
}

struct Query {
    double x,y,scale;
    int winding{};
    bool close{};

    void edge(int x0,int y0,int x1,int y1,bool count) {
        // Signed crossings on a northward ray. A half-open rule counts a vertex once.
        if(count && ((x0<=x)!=(x1<=x))) {
            const double side=(y0-y)*(x1-x0)+(x-x0)*(y1-y0);
            if(x1>x0 && side>0.) ++winding;
            else if(x1<x0 && side<0.) --winding;
        }
        if(close || (y0<y-margin && y1<y-margin) || (y0>y+margin && y1>y+margin)) return;
        // The polygon seam at the date line is an artifact of the flat map.
        if((x0==x1 && std::abs(x0)==180*units) || (y0==y1 && y0==-90*units)) return;
        const double dx=(x1-x0)*scale, dy=y1-y0;
        const double ax=(x0-x)*scale, ay=y0-y;
        const double length2=dx*dx+dy*dy;
        const double t=length2>0 ? std::clamp(-(ax*dx+ay*dy)/length2,0.,1.) : 0.;
        const double e=ax+dx*t, n=ay+dy*t;
        if(e*e+n*n<=margin*margin) close=true;
    }

    void scan(int band,bool count) {
        Index p=offset(band);
        const Index end=offset(band+1);
        while(p<end) {
            const int size=decode(p);
            const Index stop=p+size;
            int x0=decode(p), y0=decode(p);
            while(p<stop) {
                const int x1=x0+decode(p), y1=y0+decode(p);
                edge(x0,y0,x1,y1,count);
                x0=x1;
                y0=y1;
            }
        }
    }
};
} // namespace
} // namespace coast

Surface surface(double lat,double lon) {
    using namespace coast;
    if(!std::isfinite(lat) || !std::isfinite(lon) || std::abs(lat)>90.) return {};
    lon=std::remainder(lon,360.);
    if(lon==180.) lon=-180.;
    const int band=std::clamp(int(std::floor(lon))+180,0,359);
    // Neither pole has coastline within 3 km. Bound neighbour searches there.
    Query q{lon*units,lat*units,std::max(.002,scalar::cos(lat*rad))};
    q.scan(band,true);
    const double reach=margin/(units*q.scale);
    for(int direction:{-1,1}) {
        for(int b=band+direction; !q.close && b-180<=lon+reach && b-179>=lon-reach; b+=direction) {
            q.x=(lon+(b<0 ? 360 : b>=360 ? -360 : 0))*units;
            q.scan((b+360)%360,false);
        }
    }
    return {q.winding ? SurfaceKind::Land : SurfaceKind::Ocean,q.close};
}
}
