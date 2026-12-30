#pragma once

#include "twins.hpp"
#include "meeting.hpp"
#include "spacewalk.hpp"
#include "voyage.hpp"
#include "planet.hpp"
#include "descent.hpp"
#include "capsule.hpp"
#include <deque>
#include <iosfwd>
#include <string>
#include <string_view>
#include <vector>

// Fictional modular rockets. The rehearsal's vehicle, command log and
// interlocks remain separate. SI units, bottom stage first, ticks of 50 ms.
namespace sitara::works {
struct Stage {
    int tank{}, engines{}, fill{};
    double capacity() const;
    double dry() const;
    double length() const;
    double rate() const;
    double exhaust(double pressure) const;
};
struct Design {
    int payload{}, pairs{};
    // First liquid stage only. Zero at liftoff, -1 on pilot command.
    int coreDelay{};
    std::vector<Stage> stages;
    double payloadMass() const;
    double payloadLength() const;
    double base(unsigned index) const;
    double height() const;
};
// Requested change along horizontal prograde, local vertical and orbit
// normal. Components are continually referred to the current orbital frame.
struct Burn {
    enum Mode { idle, turning, firing, complete, cancelled, stopped } mode{};
    Vec3 request{};
    int target{}, ignition{-1}, finish{-1};
    double delivered{};
    bool injection{},braking{},planetary{},correction{};
    bool running() const {return mode==turning || mode==firing;}
    const char* status() const {
        constexpr const char* names[]={"idle","turning","firing","complete","cancelled","stopped"};
        return names[mode];
    }
};
struct Workshop {
    std::string request(std::string_view input,bool* accepted=nullptr);
    Design design;
    Burn burn{};
    Meeting meeting{};
    // Record the target at the exact intercept tick, even when a frame
    // or time jump on a different vehicle carries the fleet past it.
    struct Watch {
        int chaser{},tick{};
        State at{};
        bool recorded{};
    } watch;
    Twins twins{};
    int busLink{}; // Flight sharing the two deployed single-bus payloads.
    bool alignedForRelease() const;
    Microsat releaseBus(int other);
    Spacewalk lab{};
    Voyage voyage{};
    Expedition expedition{};
    Descent landing{};
    Capsule capsule{};
    Rigid body{};
    std::vector<double> fuel;
    std::vector<Loose> debris;
    // Ascent samples are local to each rocket and rebuilt by replay.
    struct Reading {
        int tick;
        Vec3 position;
        double speed, pitch, target, load, pressure, mass;
        unsigned stage;
        int solids;
    };
    std::vector<Reading> history;
    Reading reading() const;
    void sample();
    void trace(std::ostream&) const;
    std::deque<std::array<long long,6>> soundPath;
    unsigned active{};
    long long departure{-1};  // Common 20 Hz epoch. Negative in isolated flights.
    int tick{}, solids{}, lever{100}, bank{}, start{7200};
    int coreTrigger{},coreLit{-1};
    bool liquidEnabled() const {return active>0||(coreTrigger>=0&&tick>=coreTrigger);}
    double pitch{90}, heading{90}, solidFuel{}, peak{}, peakQ{}, load{}, peakLoad{};
    double thrust{}, boosterThrust{}, pressure{}, startMass{}, estimate{}, lift{}, throttle{};
    bool launched{}, assisted{true}, automatic{true}, inserted{}, impact{}, torn{};
    double payload() const {return capsule.active()?capsule.mass():landing.active()?Descent::dry+landing.fuel:expedition.active?probeDry+expedition.propellant:busLink?580.:twins.flying()?360.:lab.load(design.payloadMass());}
    Mass mass() const;
    bool done() const { return impact || torn || landing.settled() || capsule.recovered(); }
    double time() const { return tick*.05-capsule.early; }
    double world() const {
        // Sagar uses the same integer epoch in solo and fleet. Avoid
        // amplifying a rounded time difference at wave contact. Preserve
        // the previous epoch ordering for existing non-return journals.
        if(departure<0&&design.payload!=1)return start+time();
        const auto epoch=departure<0?20LL*start:departure;
        return (epoch+tick)*.05-capsule.early;
    }
    double altitude() const { return body.s.r.length()-data::radius; }
    void prepare(Design,int epoch=7200,long long firstTick=-1);
    void drop();
    void deploy();
    double reserve() const;
    void finishBurn(Burn::Mode);
    void throughBurn();
    void armBurn(int delay,Vec3 change);
    double cue() const;
    void advance();
    void pass(int ticks);
    void snapshot(std::ostream&) const;
};
}
