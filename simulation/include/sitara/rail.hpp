#pragma once
#include "sitara/math.hpp"
#include "sitara/data.hpp"

namespace sitara::rail {
// Centreline lengths measured horizontally. Height is relative to the
// anchored pedestal datum. Neither the grade nor jack stroke alters yaw.
inline constexpr auto lengths=data::rail_segments;
inline constexpr double mainBend=lengths[0]+lengths[1];
inline constexpr double junction=mainBend+lengths[2]-lengths[3];
inline constexpr double bay=lengths[5]+data::svab_body[3];
inline constexpr double spur=lengths[4]+bay;
inline constexpr double reverse=spur+data::rail_stop;
inline constexpr double distance=reverse+data::rail_stop+junction;

struct Pose {
    Vec3 enu;
    Vec3 tangent; // derivative of ENU position per metre of travel
    double yaw, yawRate; // body +X orientation and its derivative per metre
    int direction; // -1 backing out, +1 drawing forward
};

// For both the carrier and independent geometry checks. A line extends
// beyond each endpoint so that a wheelset can straddle the reference point.
Pose pose(double travelled);

struct Truck {
    Vec3 pivot;    // offset from carrier centre in body axes, m
    double swivel; // relative yaw, rad
    double roll;   // rotation about local +Y, rad
    double grade;  // rise per horizontal metre along local +X
};
// The low bit selects the +Y rail pair, the next bit selects the +X end.
Truck truck(double travelled,unsigned corner);
} // namespace sitara::rail
