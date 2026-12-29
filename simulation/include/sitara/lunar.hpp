#pragma once
#include "math.hpp"

namespace sitara {

// Apparent lighting geometry in the flight's ECI frame. Does not exert
// forces on vehicles or participate in the flight's command history.
struct Moon {
    Vec3 centre;           // Earth centre to Moon, metres
    double illuminated;   // Fraction of the geocentric disc facing the Sun
};

Moon lunar(double seconds);

} // namespace sitara
