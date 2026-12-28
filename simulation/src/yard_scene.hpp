#pragma once
#include "sitara/yard.hpp"

namespace sitara {
// R03/R04/R05, research/pad.md. Each rigid transform acts on the authored
// pad in metres, before the pad installation yaw. For a part with GLB pivot
// p, the renderer places its root at offset + rotation(p), and composes its
// own animated joint on the right. No previous-frame pose or time delta.
struct YardScene {
    rail::Pose deck;
    std::array<rail::Truck,4> trucks;

    explicit YardScene(const Yard& y):deck(rail::pose(y.travel)) {
        for (unsigned i=0;i<trucks.size();++i)
            trucks[i]=rail::truck(y.travel-y.retreat,i);
    }

    template<class Emit> void place(const Yard& y,Emit emit) const {
        const auto hall=Quaternion::about(Z,rail::pose(0).yaw-data::rail_yaw);
        for (unsigned i=0;i<3;++i) {
            char name[]="HSD1L";
            name[3]=static_cast<char>('1'+i);
            const auto shift=hall.apply(Y*(data::svab_front[i]*.5*y.gate()));
            emit(name,shift,Quaternion{});
            name[4]='R';
            emit(name,-shift,Quaternion{});
        }
        const auto bed=Quaternion::about(Z,data::rail_yaw).back(deck.enu);
        const auto frame=Quaternion::about(Z,deck.yaw-data::rail_yaw);
        const auto table=bed+Z*y.jack();
        emit("MOUNT",table,frame);
        emit("T0",table,frame);
        // The empty frame returns on the last straight. Its height and
        // heading there coincide with the anchored pedestal's reference.
        const auto chassis=bed-frame.apply(X*y.retreat);
        emit("CARRIER",chassis,frame);

        constexpr double outer=data::carrier[1],half=data::carrier[2]*.5;
        constexpr std::array<double,4> axles{-half-outer,-half,half,half+outer};
        constexpr double radius=data::carrier[3]*.5;
        constexpr auto foot=Z*(-data::pedestal_height);
        for (unsigned i=0;i<trucks.size();++i) {
            const auto& t=trucks[i];
            const auto wheel=frame*Quaternion::about(Z,t.swivel)*Quaternion::about(Y,-scalar::atan(t.grade));
            const auto spin=wheel*Quaternion::about(Y,t.roll);
            const Vec3 neutral{((i&2) ? .5 : -.5)*data::carrier[0],
                               ((i&1) ? .5 : -.5)*data::rail_pair[0],foot.z};
            const auto centre=chassis+frame.apply(foot+t.pivot);
            const auto corner=static_cast<char>('0'+i);
            char truck[]="TRUCK0",jack[]="JACK0",axle[]="AXLE00";
            truck[5]=jack[4]=axle[4]=corner;
            // Jacks stay on the cross frame. The trucks can swivel under
            // them and take up the small lateral shift through each curve.
            emit(jack,chassis+Z*y.ram(),frame);
            emit(truck,centre-wheel.apply(neutral),wheel);
            for (unsigned j=0;j<axles.size();++j) {
                axle[5]=static_cast<char>('0'+j);
                const auto arm=X*axles[j]+Z*radius;
                const auto pin=centre+wheel.apply(arm);
                emit(axle,pin-spin.apply(neutral+arm),spin);
            }
        }
    }
};
} // namespace sitara
