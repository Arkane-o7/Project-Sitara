#pragma once

#include "mechanics.hpp"

namespace sitara {
constexpr double crewArea=pi*data::radii[CM]*data::radii[CM];
struct EntryLoad {
    Vec3 force{},incident{}; // ECI, N and unit vector towards capsule apex at zero incidence
    double drag{},lift{},cd{},q{},alpha{},trim{},heat{},damping{};
};

double entryCd(double mach);
double entryTrim(Air air,double speed);
double entryHeat(Air air,double speed);
EntryLoad entryLoad(Air air,Vec3 relative,Quaternion attitude,double scale);
Vec3 entryTorque(const EntryLoad& load,Attitude a,Vec3 inertia,Vec3 flowRate);
struct ThermalShield {
    double skin{295.}, load{}, fraction{1.};
    double left() const {return std::max(0.,fraction-load/data::heat_limit);}
    void advance(const EntryLoad& now,double interval);
};
} // namespace sitara
