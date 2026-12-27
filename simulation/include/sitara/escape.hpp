#pragma once
#include "mechanics.hpp"
#include "tick.hpp"

namespace sitara {
// H13 gives individual test-motor charges and vacuum peaks. Forces for
// HEM are along one motor, before projection on the vehicle axis.
enum class EscapeMotor { Low, High, Jettison, Pitch };

struct MotorSample {
    double spent{};     // kg since ignition
    double flow{};      // kg/s
    double force{};     // N
    double exhaust{};   // effective m/s at this ambient pressure
};

MotorSample pulse(EscapeMotor motor,double age,double pressureRatio);
double actionTime(EscapeMotor motor);

// One vehicle continues to carry the crew. On the pad the lower assembly
// stays restrained and every socket follows Earth's rotation.
struct Escape {
    bool drill{};
    double beforeWind{};
    Tick fired{-1},departed{-1},moduleFree{-1},clear{-1},peak{-1};
    double deckTime{},wingMargin{1.},crewMargin{1.};
    double peakHeight{},peakLateral{},peakLoad{},opening{},separationQ{},alpha{};
    bool active() const {return fired>=0;}
    double grids(Tick now) const;
};

// Offsets act on ES-local coordinates. For each fin the material groups
// are the grid with both lugs, the pair of barrels and both sliding rods.
struct GridPose { Vec3 offset; Quaternion rotation; };
std::array<GridPose,12> gridPoses(double stroke);
double gridArea(double stroke);

struct EscapeLoads {
    Vec3 force{},torque{}; // inertial N and local Nm
    Vec3 thrust{};         // local N
    double flow{};         // kg/s for the complete active group
};
EscapeLoads pullAway(Rigid vehicle,Mass mass,double time,double age,double step,double wind,
                     double density,double dragScale,double thrustScale);

} // namespace sitara
