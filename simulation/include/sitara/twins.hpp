#pragma once
#include "mechanics.hpp"
#include <iosfwd>
#include <string_view>

namespace sitara::works {
struct Microsat {
    Rigid body{};
    double fuel{12},energy{480},watts{};
    double mass() const {return 208+fuel;}
};

// The two centres, port normals and closing speed all live in inertial SI.
// The display rotates the separation into the target's local orbital basis.
struct Twins {
    enum Mode {stowed,departing,holding,manual,approach,latched,docked,backing,damaged} mode{};
    Microsat a,b;
    int ticks{},jetTicks{},docks{},captured{-1};
    Vec3 jet{},command{};
    double stopAt{15},contactSpeed{};
    double wing{},speed{},received{};
    int link{}; // 1 transfers A to B. -1 reverses the bus.
    bool cleared{},twoLaunch{};
    static constexpr double port=.61;
    bool flying() const {return mode!=stowed;}
    bool joined() const {return mode==latched||mode==docked;}
    struct Close {
        Basis axes{};
        Vec3 offset{},drift{};
        double gap{},range{},closing{},tilt{},cross{};
    };
    Close measure() const;
    std::string_view cue() const;
    void power(double world);
    void advance(double world);
    void snapshot(std::ostream&) const;
    void release();
};
}
