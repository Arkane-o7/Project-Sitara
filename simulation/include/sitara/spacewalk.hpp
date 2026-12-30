#pragma once
#include "mechanics.hpp"
#include <iosfwd>
#include <string_view>

namespace sitara::works {
struct Workshop;

// Anvesh lab. The free suit has its own inertial trajectory. The local
// controls refer to +X to starboard, +Y towards the nose, +Z outboard.
struct Spacewalk {
    enum Mode {packed, opening, rail, manual, holding, guiding, panel,
               servicing, hauling, boarding, inside} mode{};
    static constexpr Vec3 home{0,2.18,2.56}, socket{.42,6.47,2.54};
    static constexpr double lineLimit=6.1, shell=650, charge=1.22;
    State astronaut{};
    Vec3 pulse{},force{};
    int age{},timer{},remaining{};
    bool fixed{},struck{};
    double gas{charge},tension{},peakTension{},watts{},energy{},deployed{},strike{};
    bool active() const {return mode!=packed;}
    bool occupied() const {return mode!=packed&&mode!=inside;}
    bool outside() const {return occupied()&&mode!=opening&&mode!=boarding;}
    double mass() const {return 220.-charge+gas;}
    double load(double base) const {
        return active()?base-2*shell-(outside()?220.:charge-gas):base;
    }
    double egress() const;
    double work() const;
    State local(const Workshop&) const;
    const char* start(Workshop&);
    const char* command(Workshop&,std::string_view);
    void advance(Workshop&,Rigid before);
    void snapshot(const Workshop&,std::ostream&) const;
};
}
