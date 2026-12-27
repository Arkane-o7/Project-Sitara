#pragma once

namespace sitara {
enum class SurfaceKind { Unknown, Land, Ocean };
struct Surface {
    SurfaceKind kind{};
    // Generalized chart. Approximate three-kilometre warning, not a clearance.
    bool nearShore{};
};
Surface surface(double latitudeDeg, double longitudeDeg);
}
