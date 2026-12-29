#include "../src/crew_trip.hpp"
#include "sitara/api.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
using namespace sitara;

#define CHECK(x) do { if(!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while(0)

namespace {
// Bound a corner's distance to an actual point on the road centreline,
// including the mirror envelope. The body need not be tangent to the
// front axle's motion. Test the rear axle tangent and rigid offsets.
double margin(Vec3 p) {
    const auto t=std::clamp(std::atan2(-p.x/26.1,(-84.5-p.y)/21.6),0.,pi*.5);
    const auto turn=std::hypot(-26.1*std::sin(t)-p.x,-84.5-21.6*std::cos(t)-p.y);
    const auto line=std::hypot(-26.1-p.x,std::clamp(p.y,-84.5,-25.1)-p.y);
    if(p.y>-25.1) {
        CHECK(p.y<-16.43 && p.x>-29.5 && p.x<-22.04);
        return std::min(p.x+29.5,-22.04-p.x);
    }
    return 2.75-std::min(turn,line);
}
}

int main() {
    using Stage=CrewTrip::Stage;
    Flight f;
    CrewTrip trip;
    CHECK(trip.next(f)==SI_OK);
    double clearance=10.,maxLat=0.;
    unsigned n=0;
    while(trip.stage==Stage::Ride) {
        const auto prev=trip;
        const auto rear=CrewTrip::pose(prev.distance).rear;
        trip.advance(f);
        CHECK(++n<600);
        const auto a=(trip.speed-prev.speed)/dt;
        CHECK(a>=-1.500001 && a<=1.000001);
        const auto pose=CrewTrip::pose(trip.distance);
        const auto r=pose.rear;
        CHECK(trip.speed<=5. && trip.speed>=0.);
        const auto forward=Vec3{std::sin(pose.heading),std::cos(pose.heading),0.};
        const auto right=forward.cross(Z);
        for(auto side:{-1.1275,1.1275})for(auto along:{-1.037,0.,4.421})
            clearance=std::min(clearance,margin(r+forward*along+right*side));
        const auto ds=trip.distance-prev.distance;
        CHECK(ds>0. && ds<=.25000001);
        CHECK(std::abs((r-rear).length()-ds)<.00005);
        maxLat=std::max(maxLat,trip.speed*trip.speed*pose.curvature);
        CHECK(std::abs(CrewTrip::radius*(trip.wheels[0]+trip.wheels[1])*.5-trip.distance)<1.e-9);
        CHECK(trip.wheels[2]>trip.wheels[0] && trip.wheels[3]>trip.wheels[1]);
        // Try holding at every possible instant. Even within the stopping
        // envelope the same state must eventually reach the kerb.
        auto variant=prev;
        CHECK(variant.stop(f,true)==SI_OK);
        for(unsigned i=0;i<70;++i) variant.advance(f);
        CHECK(variant.speed==0.);
        CHECK(std::abs(variant.distance-prev.distance-prev.speed*prev.speed/3.)<1.e-7);
        if(variant.stage==Stage::Ride)CHECK(variant.stop(f,false)==SI_OK);
        for(unsigned i=0;i<600 && variant.stage==Stage::Ride;++i)variant.advance(f);
        CHECK(variant.stage==Stage::Parked);
        CHECK(std::abs(variant.distance-CrewTrip::length())<1.e-8);
    }
    CHECK(clearance>.60 && maxLat<1.41);
    const auto difference=CrewTrip::radius*(trip.wheels[0]-trip.wheels[1]);
    CHECK(std::abs(difference-pi*CrewTrip::halfTrack)<.0001);
    for(int i=0;i<CrewTrip::doorTime;++i) {
        CHECK(trip.next(f)==SI_INTERLOCK);
        trip.advance(f);
    }
    CHECK(trip.next(f)==SI_OK);
    unsigned steps=0;
    auto prev=trip.walker();
    while(trip.stage==Stage::Walk) {
        trip.advance(f);
        const auto now=trip.walker();
        const auto delta=now.feet-prev.feet;
        CHECK(delta.z>=0 && delta.z<.022);
        CHECK(delta.length()<=dt*1.22001);
        CHECK(std::abs(now.look.length()-1.)<1.e-6);
        CHECK(now.look.dot(prev.look)>.994);
        // Look down over the unseen landing and keep the first stringer
        // and step edges in frame until the walker clears the well.
        if(now.feet.z>-6.94 && now.feet.z<-4.86) CHECK(now.look.z<-.04);
        if(now.feet.z==-4.85) CHECK(now.look.z<-.18);
        if(now.feet.z>-4.85 && now.feet.z<-3.08) CHECK(now.look.z<.21);
        CHECK(now.fraction>prev.fraction && now.fraction<=1.);
        CHECK(++steps<1600);
        prev=now;
    }
    CHECK((prev.feet-Vec3{0,4.25,0}).length()<1.e-8 && prev.look.y==1.);
    std::printf("%u possible stops, corner clearance %.4f m, peak lateral %.4f m/s^2, walk %.2f s\n",
                n,clearance,maxLat,dt*steps);
}
