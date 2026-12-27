#pragma once
#include <cstdint>

namespace sitara {
using Tick = std::int64_t;
constexpr Tick hz = 20;
constexpr double dt = 1./hz;
constexpr double seconds(Tick n) { return n/static_cast<double>(hz); }
constexpr Tick ticks(double s) { return static_cast<Tick>(s*hz+0.5); }
} // namespace sitara
