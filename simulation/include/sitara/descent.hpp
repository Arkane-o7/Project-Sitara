#pragma once

#include "voyage.hpp"

namespace sitara::works {
struct Descent {
    enum Phase {stowed,lowering,coasting,braking,approach,survey,landed,crashed} phase{};
    enum Control {guided,velocity,direct} control{};
    // Original, uncrewed lander carried inside a 1,600 kg payload.
    static constexpr double dry=555.,tank=765.,exhaust=3080.,maximum=3200.,foot=1.45;
    double fuel=tank,perilune{},spent{},ignitionHeight{},contactTilt{};
    int release{},turnEnd{};
    Vec3 command{},track{};
    std::vector<Drifting> parts;
    bool active() const {return phase!=stowed;}
    bool settled() const {return phase==landed;}
    double reserve() const;
    const char* releaseFrom(Workshop&,int target);
    void advance(Workshop&,int ticks,bool stopAtGate=false);
    void snapshot(const Workshop&,std::ostream&) const;
};
}
