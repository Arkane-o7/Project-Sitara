#pragma once
#include "sitara/flight.hpp"
#include <array>

namespace sitara {
// Rehearsal only. The final bend, straight and service stairs are in
// SLP local coordinates. No real crew origin or access route is implied.
struct CrewTrip {
    enum class Stage {Room,Ride,Parked,Walk,Deck};
    Stage stage=Stage::Room;
    bool hold{},brakeApplied{};
    static constexpr double wheelbase=3.488, halfTrack=.797, radius=.345;
    struct Pose {Vec3 rear; double heading,curvature;};
    struct Walker {Vec3 feet,look; double fraction;};
    static constexpr Tick doorTime=ticks(2);
    double distance{}, speed{}, walkTime{};
    // Left rear, right rear, left front, right front in radians.
    std::array<double,4> wheels{};
    Tick door{};

    const char* name() const;
    static double length();
    static Pose pose(double s);
    Walker walker() const;
    int next(Flight& f);
    int stop(Flight& f,bool wait);
    void advance(Flight& f);
};
}
