#pragma once

#include "math.hpp"
#include <iosfwd>
#include <vector>

namespace sitara::works {
struct Workshop;

// The target keeps its own independent flight. A plan is two finite burns
// in local horizontal, radial and orbit-normal axes. Times are chaser ticks.
struct Meeting {
    enum Mode {idle, depart, drift, braking, settling, complete, cancelled, failed} mode{};
    int target{}, gap{}, departure{}, coast{}, brake{}, match{}, arrival{};
    Vec3 first{},second{};
    State endpoint{};
    double miss{},mismatch{};
    bool matched{};
    void assess(State reference);
    bool running() const {return mode>=depart && mode<=settling;}
    void start(Workshop&);
    void update(Workshop&);
    int next(int tick) const;
    void fields(std::ostream&) const;
    void snapshot(std::ostream&) const;
};
struct MeetingPath {
    Meeting plan{};
    double miss{},mismatch{},reserve{},minHeight{},closest{};
    std::vector<Vec3> arc,reference;
    void snapshot(std::ostream&) const;
};
const char* intercept(const Workshop& chaser,const Workshop& target,
                      int id,int delay,int trim,int gap,MeetingPath&);
}
