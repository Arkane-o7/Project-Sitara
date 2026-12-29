#include "crew_trip.hpp"
#include "sitara/scalar.hpp"
#include "sitara/api.h"
#include <algorithm>
#include <cmath>

namespace sitara {
namespace {
// G34 P20, P21. Same ellipse as blender/apron.py. Arc-length lookup
// follows the rear axle. A uniform angle would speed up through the bend.
constexpr double a=26.1,b=21.6,y=-84.5,stopY=-23.6;
struct Bend {
    static constexpr unsigned count=256;
    static constexpr double step=pi/(2*count);
    std::array<double,count+1> s{};
    Bend() {
        auto slope=[](double t){return scalar::hypot(a*scalar::cos(t),b*scalar::sin(t));};
        for(unsigned i=0;i<count;++i)
            s[i+1]=s[i]+step/6*(slope(i*step)+4*slope((i+.5)*step)+slope((i+1)*step));
    }
    double angle(double at) const {
        const auto next=std::upper_bound(s.begin(),s.end(),at);
        const auto i=static_cast<unsigned>(next-s.begin())-1;
        return step*(i+(at-s[i])/(s[i+1]-s[i]));
    }
};
const Bend& bend() {static const Bend curve;return curve;}

constexpr double g=-data::pedestal_height;
static_assert(data::pedestal_height>5.5);
// Left sliding door to the service face. Lower stair arrangement is
// estimated under the visible G15 green landing. Speed follows the slope.
constexpr Vec3 path[]={
    {-27.85,-21.96,g},{-27.85,-18.23,g},{-8.815,-18.23,g},
    {-8.815,-15.86,g},{-8.815,-11.48,-4.85},{-8.815,-10.91,-4.85},
    {-7.505,-10.91,-4.85},{-7.505,-11.48,-4.85},{-7.505,-13.95,-3.},
    {-7.505,-14.64,-3.},{-8.815,-14.64,-3.},{-8.815,-13.95,-3.},
    {-8.815,-10.59,0},{-8.815,-8.21,0},{-8.21,-7.35,0},
    {-8.21,3.44,0},{-7.29,4.25,0},{0,4.25,0}
};
struct Approach {
    static constexpr auto size=std::size(path);
    std::array<double,size> t{};
    Approach() {
        for(unsigned i=1;i<size;++i) {
            const auto d=path[i]-path[i-1];
            t[i]=t[i-1]+d.length()/(d.z>.05?.63:1.22);
        }
    }
    Vec3 point(double at) const {
        if(at<=0)return path[0];
        if(at>=t.back())return path[size-1];
        const auto i=std::upper_bound(t.begin(),t.end(),at)-t.begin();
        return path[i-1]+(path[i]-path[i-1])*((at-t[i-1])/(t[i]-t[i-1]));
    }
};
const Approach& approach() {static const Approach route;return route;}
}

const char* CrewTrip::name() const {
    static constexpr const char* names[]={"room","ride","parked","walk","deck"};
    return names[static_cast<unsigned>(stage)];
}

double CrewTrip::length() {return bend().s.back()+stopY-y;}

CrewTrip::Pose CrewTrip::pose(double s) {
    const auto& curve=bend();
    if(s>=curve.s.back()) return {{-a,y+(s-curve.s.back()),g},0.,0.};
    const double t=curve.angle(std::max(0.,s)),sn=scalar::sin(t),cs=scalar::cos(t);
    const double r=scalar::hypot(a*cs,b*sn);
    return {{-a*sn,y-b*cs,g},scalar::atan2(-a*cs,b*sn),a*b/(r*r*r)};
}

CrewTrip::Walker CrewTrip::walker() const {
    const auto& route=approach();
    const auto feet=route.point(walkTime);
    // Anticipate the landing without steering the feet through its rails.
    // Pitch is independent of the route tangent. In the well, look down
    // towards the upcoming treads. Let the view rise as the sky opens up.
    const auto ahead=route.point(walkTime+1.42)-route.point(walkTime-.31);
    const auto ramp=[&](int vertex,double lead,double duration) {
        const double u=std::clamp((walkTime-route.t[vertex]+lead)/duration,0.,1.);
        return u*u*(3.-2.*u);
    };
    const double pitch=-.105*ramp(3,1.3,1.45)
                       -.30*(ramp(4,1.8,1.85)-ramp(7,.86,1.65))
                       +.18*(ramp(7,.15,1.5)-ramp(8,1.8,1.3))
                       -.18*(ramp(8,1.,1.1)-ramp(11,.98,1.65))
                       +.315*ramp(11,.3,2.4)-.21*ramp(13,1.9,2.5);
    const Vec3 gaze=Vec3{ahead.x,ahead.y,0}.unit()+Z*pitch;
    const double end=ramp(17,1.65,1.65);
    return {feet,(gaze.unit()*(1-end)+Y*end).unit(),walkTime/route.t.back()};
}

int CrewTrip::next(Flight& f) {
    if(stage==Stage::Room) {
        stage=Stage::Ride;
        f.mark("crew-van");
    } else if(stage==Stage::Parked && door==doorTime) {
        stage=Stage::Walk;
        brakeApplied=false;
        f.mark("crew-approach");
    } else return SI_INTERLOCK;
    return SI_OK;
}

int CrewTrip::stop(Flight& f,bool wait) {
    if((stage!=Stage::Ride && stage!=Stage::Walk) || wait==hold) return SI_INTERLOCK;
    hold=wait;
    if(stage==Stage::Ride && speed==0.) brakeApplied=wait;
    f.mark(hold?"crew-transfer-hold":"crew-transfer-go");
    return SI_OK;
}

void CrewTrip::advance(Flight& f) {
    if(stage==Stage::Parked) {
        if(door<doorTime && ++door==doorTime) f.mark("crew-door-open");
        return;
    }
    if(hold && (stage==Stage::Walk || speed==0)) return;
    if(stage==Stage::Walk) {
        walkTime+=dt;
        if(walkTime>=approach().t.back()) {
            walkTime=approach().t.back();
            stage=Stage::Deck;
            f.mark("crew-on-deck");
        }
        return;
    }
    if(stage!=Stage::Ride) return;

    // Limit next speed by remaining braking room *after* this tick.
    // Integrate partial ticks at rest exactly, including a requested stop.
    constexpr double acceleration=1., brake=1.5, limit=5.;
    const auto room=length()-distance;
    const auto half=brake*dt*.5;
    const auto safe=std::sqrt(std::max(0.,half*half+2*brake*(room-speed*dt*.5)))-half;
    const auto slow=std::max(0.,speed-brake*dt);
    const auto nextSpeed=hold?slow:std::max(slow,std::min({limit,speed+acceleration*dt,safe}));
    auto ds=nextSpeed==0.?speed*speed/(2*brake):(speed+nextSpeed)*.5*dt;
    brakeApplied=nextSpeed<speed;
    speed=nextSpeed;
    if(room-ds<1.e-8) {
        ds=room;
        stage=Stage::Parked;
        brakeApplied=true;
        speed=0.;
        hold=false;
        f.mark("crew-parked");
    }
    // The outer tyres travel farther. Include Ackermann geometry at
    // the front axle, and split the final interval at the tangent.
    auto roll=[&](double span,double curvature) {
        for(unsigned i=0;i<2;++i) {
            const double rear=1.+(i==0?1.:-1.)*halfTrack*curvature;
            wheels[i]+=span*rear/radius;
            wheels[i+2]+=span*scalar::hypot(rear,wheelbase*curvature)/radius;
        }
    };
    const auto turning=std::clamp(bend().s.back()-distance,0.,ds);
    if(turning>0) roll(turning,pose(distance+.5*turning).curvature);
    if(ds>turning) roll(ds-turning,0.);
    distance+=ds;
}
}
