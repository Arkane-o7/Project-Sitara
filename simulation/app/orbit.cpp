#include "sitara/orbit.hpp"

#include <cstdio>
#include <cstdlib>

using namespace sitara;

static void write(const Orbit& orbit, double mu, double radius) {
    const auto [r, v] = orbit.state();
    const auto e = elements(orbit.state(), mu, radius);
    std::printf("%.17g,%.17g,%.17g,%.17g,%.17g,%.17g,%.17g,%.17g,%.17g,%d\n",
                orbit.time(), r.x, r.y, r.z, v.x, v.y, v.z, e.energy, e.periapsis, e.intersects);
}

int main(int argc, char** argv) {
    if (argc < 12) {
        std::fputs("orbit mu radius x y z vx vy vz step frame_hz event_s [next_s ...]\n", stderr);
        return 2;
    }
    double values[10]{};
    auto parse = [](const char* text, double& result) {
        char* end;
        result = std::strtod(text, &end);
        return end != text && !*end && std::isfinite(result);
    };
    for (int i=0; i<10; ++i)
        if (!parse(argv[i+1], values[i])) return 2;
    const auto [mu, radius, x, y, z, vx, vy, vz, step, hz] = values;
    const State initial{{x,y,z}, {vx,vy,vz}};
    if (mu <= 0 || radius <= 0 || initial.r.length() < 1 || step <= 0 || hz < 0) return 2;

    Orbit orbit(initial, mu, step);
    std::puts("s,x_m,y_m,z_m,vx_m_s,vy_m_s,vz_m_s,energy_j_kg,peri_m,intersects");
    write(orbit, mu, radius);
    std::uint64_t frame = 0;
    for (int i=11; i<argc; ++i) {
        double event;
        if (!parse(argv[i], event) || event <= orbit.time()) return 2;
        do {
            const double available = hz == 0 ? event : frame / hz;
            while (orbit.advance(available, event)) write(orbit, mu, radius);
            if (available >= event) break;
            ++frame;
        } while (true);
    }
}
