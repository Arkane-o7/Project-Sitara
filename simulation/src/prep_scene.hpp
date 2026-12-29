#pragma once
#include "preparation.hpp"
#include <string>

namespace sitara {
// Shared presentation joints in the room frame. None drives completion
// of a check or a measured value. The room is a local stage in metres.
inline double easeSuit(double t) {
    t=std::clamp(t,0.,1.);
    return t*t*(3.-2.*t);
}

inline double shieldAngle(const SuitCheck& suit) {
    using Step=SuitCheck::Step;
    const auto time=seconds(suit.elapsed);
    double raised=0;
    if(suit.step==Step::Gloves || suit.step==Step::Donning) raised=1.;
    if(suit.step==Step::Closing && suit.trials==0) raised=1.-easeSuit((time-3.35)/1.45);
    if(suit.step==Step::Starting) raised=easeSuit(time/1.65);
    if(suit.step==Step::Portable) raised=1.;
    return -raised*72*rad;
}

template<class Emit>
void crewPart(Emit emit,unsigned i,const char* prefix,Vec3 position,Quaternion q) {
    std::string name="REC.";
    name+=prefix;
    name+=static_cast<char>('1'+i);
    emit(name.c_str(),position,q);
}

// The leg roots sit on opposite sides of the pelvis. Opposite rotations
// about local Z allow open knees and close boots without scaling the suit.
template<class Part>
void pairedLegs(Part part,Vec3 hip,Quaternion thigh,Quaternion shin,
                double outward=0.,double inward=0.) {
    for (int side:{-1,1}) {
        const auto socket=hip+thigh.apply({side*.093,0,0});
        const auto upper=thigh*Quaternion::about(Z,side*outward*rad);
        const auto lower=shin*Quaternion::about(Z,-side*inward*rad);
        const auto knee=socket+upper.apply({0,-.412,0});
        part(side==1?"ThighL":"ThighR",socket,upper);
        part(side==1?"KneeL":"KneeR",knee,(upper+lower).unit());
        part(side==1?"BootL":"BootR",knee,lower);
    }
}

template<class Emit>
void suitRoom(const Preparation& room, Tick tick, Emit emit) {
    using Step=SuitCheck::Step;
    const auto pitch=[](double degrees){return Quaternion::about(X,degrees*rad);};
    const auto yaw=[](double degrees){return Quaternion::about(Y,degrees*rad);};
    emit("REC.Fitting",Vec3{},Quaternion{});
    for (unsigned i=0;i<room.suits.size();++i) {
        const auto& suit=room.suits[i];
        const auto part=[&](const char* prefix,Vec3 position,Quaternion q=Quaternion{}) {
            crewPart(emit,i,prefix,position,q);
        };
        const auto x=(static_cast<double>(i)-1)*2.4;
        const auto localTime=seconds(suit.elapsed);
        const auto life=seconds(tick-room.began)+i*1.92;
        const auto dressing=suit.step==Step::Donning;
        const auto liner=suit.step==Step::Change || (dressing && localTime<10.);
        const Vec3 bay{x,0.,0.},hip{x,-.118,.524};
        part("Rig",bay);
        part("Dial",{x-.565,.644,1.01},yaw(-130.+260.*suit.pressure/40000.));
        if(dressing) {
            const auto drop=easeSuit((localTime-3.)/2.8)-easeSuit((localTime-14.)/2.8);
            if(drop>.001) part("Blind",bay+Z*(.265+2.316*(1.-drop)));
        }
        // G135 lateral and G144–145 oblique and foot-end analogues.
        const auto back=pitch(29.);
        pairedLegs(part,hip,pitch(-75.),pitch(34.),10.5,11.2);
        const auto joint=[&](const char* key,Vec3 at,Quaternion q){
            part(key,hip+back.apply(at),back*q);
        };
        const bool fastening=suit.step==Step::Closing;
        const auto attention=fastening?easeSuit(localTime/.65)-easeSuit((localTime-3.8)/1.2):0.;
        const auto testing=suit.step==Step::Charging;
        const auto glance=testing?easeSuit(localTime/1.6)*(.5+.5*scalar::cos(life*.51)):0.;
        joint("Head",{0,.659,.029},yaw(scalar::sin(life*.68)*2.-6.*glance)*pitch(3.*attention+scalar::sin(.83*life)));
        if(liner) {
            part("Liner",hip,back);
            continue;
        }
        part("Suit",hip,back);
        const bool connected=(suit.step>=Step::Test && suit.step<=Step::Fan) ||
                             (suit.step==Step::Closing && suit.trials!=0);
        if(connected) part("Feed",bay);
        for (int side:{-1,1}) {
            const auto delay=side==1?.35:1.95;
            const auto fit=fastening?easeSuit((localTime-delay)/.7)-easeSuit((localTime-delay-.78)/.82):0.;
            const auto lift=easeSuit(double(suit.arms)/SuitCheck::reach);
            const auto shoulder=Vec3{side*.201,.409,.034};
            // The sleeve swings outside the raised knee, then comes back
            // in beside the visor. Retrace the same path on early relief.
            const auto flare=12.-6.*lift+39.*lift*(1.-lift);
            const auto upper=pitch(-12.-30.*lift)*Quaternion::about(Z,side*flare*rad);
            const auto elbow=shoulder+upper.apply({side*.020,-.259,.017});
            joint(side==1?"UpperL":"UpperR",shoulder,upper);
            const auto breathe=scalar::sin(1.31*life+.2*side)*.54;
            const auto turn=Quaternion::about(Z,-side*rad*(2.+fit*9.));
            const bool high=side==(i==0?-1:1);
            const auto wrist=(high?-13.:-19.)+8.*lift;
            joint(side==1?"ForeL":"ForeR",elbow,
                  pitch(breathe-5.*fit+wrist)*yaw(side*(18.+25.*lift-6.*fit))*turn);
        }
    }
}

// Rear axle at grade. Axes are right, forward and up. A positive heading
// turns the nose to the right. The outer tyre travels farther on the bend.
template<class Emit>
void crewTransport(const Preparation& prep,Tick tick,Emit emit) {
    const auto& trip=prep.trip;
    const auto pose=CrewTrip::pose(trip.distance);
    const auto chassis=Quaternion::about(Z,-pose.heading);
    const auto point=[&](Vec3 p) {return pose.rear+chassis.apply(p);};
    emit("REC.Van",pose.rear,chassis);
    const double opening=static_cast<double>(trip.door)/CrewTrip::doorTime;
    emit("REC.Slide",point({-.108*easeSuit(opening/.2),-1.02*easeSuit((opening-.2)/.8),0.}),chassis);
    constexpr const char* tyres[]={"REC.WheelLR","REC.WheelRR","REC.WheelLF","REC.WheelRF"};
    for(unsigned i=0;i<trip.wheels.size();++i) {
        const auto x=(i%2?1.:-1.)*CrewTrip::halfTrack;
        const auto y=i>=2?CrewTrip::wheelbase:0.;
        const auto k=pose.curvature;
        const double angle=scalar::atan2(y*k,1.-x*k);
        const auto spin=Quaternion::about(X,-trip.wheels[i]);
        emit(tyres[i],point({x,y,CrewTrip::radius}),chassis*Quaternion::about(Z,-angle)*spin);
    }
    if(trip.stage==CrewTrip::Stage::Walk || trip.stage==CrewTrip::Stage::Deck) return;
    // Astronaut local +Y follows the spine, +Z points out of the visor.
    constexpr Vec3 seats[]={{-.46,.52,.935},{.46,.52,.935},{.46,1.66,.935}};
    const auto forward=Quaternion::about(Z,pi);
    const auto back=forward*Quaternion::about(X,82.*rad);
    const auto thigh=forward*Quaternion::about(X,-6.*rad);
    const auto shin=forward*Quaternion::about(X,83.*rad);
    for(unsigned i=0;i<prep.suits.size();++i) {
        const auto hip=seats[i];
        const auto part=[&](const char* key,Vec3 p,Quaternion q) {
            crewPart(emit,i,key,point(p),chassis*q);
        };
        pairedLegs(part,hip,thigh,shin);
        part("Suit",hip,back);
        const auto watch=seconds(tick-prep.began)*.43+i*1.6;
        const auto glance=rad*(5.*scalar::sin(watch)-8.*easeSuit(opening));
        part("Head",hip+back.apply({0,.659,.029}),back*Quaternion::about(Y,glance));
        for(int s:{1,-1}) {
            part(s==1?"UpperL":"UpperR",hip+back.apply({s*.201,.409,.034}),back);
            part(s==1?"ForeL":"ForeR",hip+back.apply({s*.221,.15,.051}),back);
        }
    }
}
}
