#pragma once

#include "sitara/api.h"
#include "sitara/flight.hpp"
#include "control.hpp"
#include "field.hpp"
#include "preparation.hpp"
#include "vent.hpp"
#include <string>
#include <string_view>
#include <deque>
#include <memory>

namespace sitara {
constexpr Tick maxTick=ticks(604800); // initial one-week recorder window
constexpr std::size_t maxCommands=65536, maxPending=2048;
struct Command {
    Tick issued{}, at{};
    std::uint32_t sequence{}, actor{}, target{}, action{};
    double value{};
};
// Samples in rotating launch ENU, retained in flight checkpoints so a seek
// far from the pad can hear emissions made before the restored tick.
struct AcousticSample {
    Tick age;
    Vec3 source;
    double thrust,flow;
    Vec3 side{},forward{},wind{}; // optional pad escape trail, launch ENU
    bool free{};
    static AcousticSample from(const Flight& f,const Readings& r);
};
struct TrackSample { Tick tick; Vec3 position; };
struct Live {
    Flight flight;
    std::array<std::deque<TrackSample>,Count+1> traces;
    void sampleTracks();
    std::deque<AcousticSample> soundPath;
    void sampleSound();
    VentTrace vapour;
    Access access;
    Preparation preparation;
    Field field;
    Control control;
    std::uint32_t random{}, role{SI_PILOT}, crew{1};
    double requested{1};
    Tick coastEnd{-1};
    bool paused{};
    std::vector<Command> pending;
    unsigned manualSuit() const {return role==SI_PILOT && !preparation.delegate?crew:0;}
    double limit() const;
    double effective() const;
    bool canCoast() const;
    bool canUnbuckle() const;
    int moveCrew(double value);
    void stepCabin();
    void secure();
    void updateCoast(bool cancel=false);
    int apply(const Command& c);
};
struct Checkpoint {
    Live state;
    std::size_t count;
};
// A replay prefix is sufficient for a durable restart. Keep the live
// checkpoint cache separate from the lightweight publication hints.
struct Boundary {
    Tick tick{};
    std::size_t count{};
    Phase phase{},next{};
    Job work{};
    bool checked{},delegated{};
};
struct Recording {
    std::vector<Command> input;
    std::deque<Checkpoint> snapshots;
    Tick end;
};
}

struct si_session {
    sitara::Live state;
    std::vector<sitara::Command> log;
    std::deque<sitara::Checkpoint> checkpoints;
    std::unique_ptr<const sitara::Recording> playback;
    std::uint32_t run, branch;
    si_session(std::uint32_t seed,std::uint32_t run,std::uint32_t branch=1);
    int send(sitara::Command command);
    std::size_t escapeCommand() const;
    sitara::Tick advance(sitara::Tick limit,std::uint32_t stop);
    bool seekFrom(const std::vector<sitara::Command>& input,
                  const std::deque<sitara::Checkpoint>& snapshots,sitara::Tick tick);
    std::array<sitara::Boundary,4> edges{};
    unsigned edgeCount{};
    bool continueHere{};
    sitara::Boundary& protect(sitara::Tick tick,sitara::Phase previous);
    std::string save(sitara::Tick tick,std::size_t count) const;
    std::string save() const {return save(state.flight.tick,log.size());}
    int restore(std::string_view data);
    std::string read(std::uint32_t section,std::uint32_t first) const;
};
