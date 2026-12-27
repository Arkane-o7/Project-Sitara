#pragma once

#include "mechanics.hpp"
#include "tick.hpp"

namespace sitara {
using Group=unsigned;
constexpr Group CoverLines=0, Drogues=1, Pilots=2, Mains=3;
constexpr unsigned firstDrogue=2, firstPilot=4, firstMain=7, coverNode=10;
constexpr Group canopyGroup(unsigned i) {
    return i<firstDrogue?CoverLines:i<firstPilot?Drogues:i<firstMain?Pilots:Mains;
}
enum class Opening { Packed,Stretch,Inflating,Reefed,Expanding,Full,Failed };
const char* name(Opening step);
struct Canopy {
    Opening phase{Opening::Packed};
    Tick fired{-1},stretch{-1},cut{-1},full{-1},released{-1};
    Vec3 spread{};
    double fill{},tension{},peak{},extension{},delay{};
    bool linked() const {return fired>=0 && released<0;}
};
using ChuteNodes=std::array<State,11>;
struct Suspension {
    Vec3 force{},torque{};
    std::array<double,10> loads{};
    std::array<Vec3,11> accel{};
};
struct DescentAir {
    double j2{data::j2}, density{data::density_scale}, wind{data::wind}, dragScale{data::drag_scale};
};
struct Rig {
    std::array<Canopy,10> fabric{};
    ChuteNodes nodes{}; // ten centres of pressure and one protective cover
    std::array<bool,11> landed{};
    Tick start{-1},cover{-1},drogues{-1},pilots{-1},mains{-1},settled{-1};
    int fault{};
    Tick manualCover{-1},manualPilots{-1};
    unsigned openCount() const;
    double peakG{},peakTension{};
    Vec3 force{},moment{};
    bool active(unsigned i) const {return i==coverNode?cover>=0:fabric[i].fired>=0;}
    double weight(unsigned i) const;
    double stationZ(unsigned i) const;
    double areaCd(unsigned i) const;
    Mass retained(Mass intact) const;
    void deploy(unsigned id,Tick tick,Rigid& cm,Mass intact,Vec3 spread);
    int parent(unsigned id) const;
    State anchor(unsigned id,const Rigid& cm) const;
    void inflate(const Rigid& cm,Tick tick);
    double openingAt(unsigned i,double time) const;
    void advance(Rigid& cm,Mass m,Tick tick,const DescentAir& air,unsigned refinement);
    void drift(Rigid& cm,Mass m,Tick end,const DescentAir& env,unsigned refinement,const struct SeaPatch& patch);
    void measure(const Rigid& cm,Mass m,Tick tick,const DescentAir& air);
private:
    void integrate(Rigid& cm,Mass m,Tick tick,const DescentAir& env,unsigned refinement,bool carry);
    State root(unsigned id,const Rigid& cm,const ChuteNodes& points) const;
    Suspension forces(const Rigid& cm,Mass m,const ChuteNodes& points,double time,const DescentAir& air) const;
};
double rigLine(double rest,double length,double speed,Group g);
} // namespace sitara
