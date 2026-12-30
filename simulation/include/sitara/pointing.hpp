#pragma once
#include "mechanics.hpp"

namespace sitara {
enum class Pointing { Drift, Hold, Track, Sun, Window, Retro, Shield, Normal, Antinormal };
// Shield is reserved for the autonomous crew module during return.
constexpr bool orbitalTarget(Pointing mode) {
    return mode>=Pointing::Drift && mode<=Pointing::Antinormal && mode!=Pointing::Shield;
}
const char* name(Pointing mode);
struct Misalignment {
    Vec3 angle,rate; // shortest corrective rotation and rate delta in current body axes
    bool settled() const {return angle.length()<.5*rad && rate.length()<.08*rad;}
};
struct JetPulse {
    Vec3 torque; // mean body torque over one controller interval
    unsigned count{}; // active nozzles
    double kg{}; // mass emitted over that same interval
};
struct Sight {
    double angle{},rate{},distance{},lat{},lon{},elevation{};
    bool hit{},steady{},daylight{};
};

Attitude aim(Pointing mode,State orbit,Vec3 sun,Quaternion hold);
Vec3 gradient(Vec3 radialBody,Vec3 inertia);
Misalignment difference(Attitude actual,Attitude wanted);
JetPulse jetCommand(Misalignment error,Vec3 inertia,double available,double interval,
                    bool crew=false,bool burning=false,Vec3 pilotRate={});
Sight window(State s,Attitude a,Vec3 sun,double world);
} // namespace sitara
