#pragma once
#include "preparation.hpp"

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
void suitRoom(const Preparation& room, Tick tick, Emit emit) {
    using Step=SuitCheck::Step;
    const auto pitch=[](double degrees){return Quaternion::about(X,degrees*rad);};
    const auto yaw=[](double degrees){return Quaternion::about(Y,degrees*rad);};
    emit("REC.Fitting",Vec3{},Quaternion{});
    for (unsigned i=0;i<room.suits.size();++i) {
        const auto& suit=room.suits[i];
        const auto part=[&](const char* prefix,Vec3 position,Quaternion q=Quaternion{}) {
            char name[32]="REC.";
            int n=4;
            while(*prefix) name[n++]=*prefix++;
            name[n]=static_cast<char>('1'+i);
            emit(name,position,q);
        };
        const auto x=(static_cast<double>(i)-1)*2.4;
        const auto localTime=seconds(suit.elapsed);
        const auto life=seconds(tick-room.began)+i*1.92;
        const auto dressing=suit.step==Step::Donning;
        const auto liner=suit.step==Step::Change || (dressing && localTime<10.);
        const Vec3 bay{x,0.,0.},hip{x,-.118,.486};
        part("Rig",bay);
        part("Dial",{x-.565,.644,1.01},yaw(-130.+260.*suit.pressure/40000.));
        if(dressing) {
            const auto drop=easeSuit((localTime-3.)/2.8)-easeSuit((localTime-14.)/2.8);
            if(drop>.001) part("Blind",bay+Z*(.265+2.316*(1.-drop)));
        }
        // G135 lateral and G137 foot-end posture estimates. A single
        // hip origin closes two rigid joint chains on the real sockets.
        const auto back=pitch(29.),thigh=pitch(-68.5),lower=pitch(40.);
        const auto knee=hip+thigh.apply({0,-.412,0});
        part("Thigh",hip,thigh);
        part("Knee",knee,(thigh+lower).unit());
        part("Boot",knee,lower);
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
            const auto upper=pitch(-18.*lift);
            const auto elbow=shoulder+upper.apply({side*.020,-.259,.017});
            joint(side==1?"UpperL":"UpperR",shoulder,upper);
            const auto breathe=scalar::sin(1.31*life+.2*side)*.54;
            const auto turn=Quaternion::about(Z,-side*rad*(2.+fit*14.));
            // The gloves overlap in a different order for each couch.
            // Clear the bent thighs before reaching forward, retracing
            // this arc even if the operator stops the test mid-reach.
            const bool high=side==(i==0?-1:1);
            const auto rest=high?-1.:(i==2?-15.5:-10.5);
            const auto wrist=rest*(1.-lift)+(high?9.:3.)*lift-48.*lift*(1.-lift);
            joint(side==1?"ForeL":"ForeR",elbow,
                  pitch(breathe-17.*fit+wrist)*yaw(side*(45.*lift-1.-15.*fit))*turn);
        }
    }
}
}
