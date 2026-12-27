#pragma once

#include "mechanics.hpp"
#include "tick.hpp"

namespace sitara {
struct SeaSample {
    Vec3 up,gradient,water; // ECI directions, unnormalized wave normal, water velocity above Earth rotation
    double level{},clearance{}; // elevation over the datum and signed CG height over the local surface
};
struct SeaPatch {
    Basis axes{Y,Z,X}; // Earth-fixed tangent at first acquisition
    Vec3 current{data::surface_current[0],data::surface_current[1],0};
    double swell{1.};
    double phase{};
    Vec3 gate; // Earth-fixed unit vector, zero means open sea
    double drawdown{},drainRate{};
    void setOrigin(Vec3 position,double world);
    SeaSample sample(Vec3 position,double world) const;
};
struct HullContact {
    Vec3 local{},velocity{};
    double gap{},normalSpeed{},sideSpeed{},angle{};
};
HullContact hullContact(const Rigid& body,const Mass& mass,const SeaSample& wave);
struct WaterLoads {
    Vec3 force{},moment{}; // force in ECI, moment in body axes
    double volume{},bags{},collar{}; // submerged hull and submerged floats, m3
};
using Fills=std::array<double,6>;
Vec3 floatStation(unsigned id);
double floatRadius(unsigned id,double fill);
WaterLoads waterLoads(const Rigid& body,const Mass& mass,const SeaSample& wave,
                      const Fills& inflation,unsigned rings=24,double collar=0.);
struct SurfaceForce {
    Vec3 force{},moment{}; // ECI force, body-axis moment
};
struct Immersion {
    SeaSample wave;
    WaterLoads hydro;
    SurfaceForce total;
    double peakG{},tilt{};
};
Immersion advanceWater(Rigid& body,const Mass& mass,const SeaPatch& patch,const Fills& inflation,
                       double world,double duration,double age,SurfaceForce external,
                       double wind,double j2,unsigned refinement=1,unsigned sectors=24,double collar=0.);
} // namespace sitara
