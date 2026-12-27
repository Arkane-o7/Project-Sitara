#pragma once

#include "mechanics.hpp"
#include "tick.hpp"

namespace sitara {

struct HandOver {
    Tick start{-1},released{-1},outside{-1},aboard{-1};
    Vec3 position{}; // local origin of the assisted transfer, vehicle datum
    double weight{1.}; // fraction of suited weight still applied to the vehicle
};

struct Egress {
    std::array<HandOver,3> crew{};
    unsigned active{},unbelted{},received{};
    Tick valve{-1},steady{},balanced{-1},opening{-1},open{-1};
    double flow{},travel{};
    bool moving() const {return opening>=0 && open<0;}
    static Vec3 seat(unsigned index);
    static Vec3 carriage(unsigned index,Tick roll);
    Vec3 position(unsigned index) const;
    Mass redistribute(Mass full,double airChange) const;
};

} // namespace sitara
