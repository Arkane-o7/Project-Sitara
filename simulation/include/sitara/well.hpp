#pragma once
#include "tow.hpp"

namespace sitara {
// The origin is at the waterline in the centre of the stern gate. East,
// north, up in metres. Negative north is inside the south-facing ship.
struct Well {
    Tick start{-1},clear{-1},begin{-1},brake{-1},entered{-1},ready{-1},steady{};
    Tick latch{-1},closing{-1},closed{-1},drain{-1},resting{-1},dry{-1},supported{};
    Vec3 gate,local,velocity,smooth;
    std::array<TowLine,5> lines{};
    double depth{data::well_depth},gateFraction{},support{},peak{},pumped{},volume{},tightest{100.};
    bool moving{};
    bool active() const {return start>=0;}
    bool locked() const {return latch>=0;}
    double exposure() const {
        return std::clamp((local.y+data::well_sea[1])/(data::well_sea[0]+data::well_sea[1]),0.,1.);
    }
    void measure(const State& state,double epoch,double h);
    Vec3 fairlead(unsigned index,double epoch) const;
    SurfaceForce windIn(const Rigid& cm,const Mass& mass,double now,double h);
    SurfaceForce restrain(const Rigid& cm,const Mass& mass,double now);
};

double wetClearance(Vec3 local,const Rigid& cm,const Mass& mass,const Fills& fill);
} // namespace sitara
