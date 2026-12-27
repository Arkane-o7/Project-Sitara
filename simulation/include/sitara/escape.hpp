#pragma once
#include "mechanics.hpp"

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
} // namespace sitara
