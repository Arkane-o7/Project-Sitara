#pragma once
#include "sea.hpp"

namespace sitara {
double lineTension(double length,double rest,double speed);
Mass addBuoy(Mass mass);
struct TowLine {
    Vec3 eye,bridle; // ECI anchor points at solve time
    Vec3 force,reaction; // applied to the capsule and the towing vessel, ECI
    double length{},rest{},speed{},tension{};
};

TowLine cable(const Rigid& cm,const Mass& m,Vec3 eye,Vec3 velocity,double rest);

struct Tow {
    Tick transferred{-1};
    Tick start{-1},met{-1},secured{-1},aboard{-1},underway{-1},arrived{-1},parted{-1};
    Tick work{},steady{},hauling{-1},aligned{-1};
    Vec3 swimmer,velocity;
    double fill{},peak{},heel{},capacity{data::tow_release},travel{};
    TowLine line;
    bool active() const {return start>=0;}
    bool attached() const {return met>=0;}
    bool deployed() const {return underway>=0 && parted<0 && transferred<0;}
    double inWater() const {
        return !active() || aboard>=0?0.:data::responder_mass[0]+(attached()?0.:data::responder_mass[1]);
    }
};
} // namespace sitara
