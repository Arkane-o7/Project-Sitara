#pragma once
#include "arrival.hpp"
#include "entry.hpp"
#include "sea.hpp"
#include <iosfwd>

namespace sitara::works {
struct Workshop;
// Sagar is an uncrewed workshop payload, distinct from the spaceflight
// rehearsal. All integer events refer to the workshop's 20 Hz clock.
struct Capsule {
    enum Phase { packed, coast, entry, hot, braking, dragPair, trio, final, water, splash, landfall, lost } phase{};
    static constexpr double gross=4900., shoulder=1.15;
    int release{-1},drogues{-1},mains{-1},target{};
    double bank{},heat{},peakHeat{},maxLoad{},area{},extra{},early{};
    double spread{},spreadRate{},touch{-1.},vertical{},seaLoad{},volume{},heel{},gap{};
    SeaPatch patch;
    Fills bags{};
    int steady{};
    double primary{-1},secondary{-1};
    Footpoint site;
    HullContact hit;
    ThermalShield shield;
    bool automatic{true},failure{};
    bool active() const {return phase!=packed;}
    bool recovered() const {return phase==splash;}
    double mass() const;
    Mass properties() const;
    const char* detach(Workshop&);
    const char* open(Workshop&,bool main);
    void floatStep(Workshop&,double span);
    void advance(Workshop&,int ticks,bool single=false);
    void snapshot(const Workshop&,std::ostream&) const;
};
}
