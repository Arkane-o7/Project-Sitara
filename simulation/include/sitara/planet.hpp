#pragma once

#include "voyage.hpp"
#include <string_view>

namespace sitara::works {
constexpr double marsMu=4.2828375816e13, marsRadius=3389500.;
constexpr double probeDry=600., probeLoad=720., probeVe=3080., probeThrust=1760.;
constexpr int calendarEnd=420*86400*20;

struct PlanetRoute {
    int delay{},ticks{},brakeAt{},intercept{},clockAngle{};
    bool corrected{};
    long long forward{},up{},normal{};
    double height{},speed{},infinity{},brake{};
    Vec3 earth{},mars{},craft{};
    std::vector<Vec3> points,earthTrack,marsTrack;
    void snapshot(std::ostream&) const;
};

struct Expedition {
    bool active{},entered{},captured{};
    int release{},anchorTick{},nearest{};
    double propellant{},minimum{},highest{},stageFuel{};
    State anchor{}; // heliocentric, SI in the workshop's fixed epoch axes
    Quaternion initial{};
    std::vector<Drifting> nearby;
    void separate(Workshop&);
    void advance(Workshop&,int ticks);
    double reserve() const;
    void snapshot(const Workshop&,std::ostream&) const;
};
const char* leaveEarth(Workshop&,int delay,long long forward,long long up,long long normal);
const char* plotMars(const Workshop&,int days,int altitude,int along,int vertical,PlanetRoute&,Workshop&);
const char* capture(Workshop&,int requested);
const char* refineMars(const Workshop&,int intercept,int altitude,int angle,int along,int up,PlanetRoute&,Workshop&);
const char* afterCutoff(const Workshop&,int intercept,PlanetRoute&);
const char* redirect(Workshop&,long long a,long long b,long long c);
State planetEarth(double world);
State planetMars(double world);
Quaternion marsRotation(double world);
State solarStep(State,double time,double seconds,Vec3 force={},double mass=1,double flow=0.);
int solarSpan(State,double time);
}
