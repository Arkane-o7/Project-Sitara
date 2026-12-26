#pragma once

#include "sitara/api.h"
#include "sitara/flight.hpp"
#include "access.hpp"
#include <string>
#include <string_view>
#include <deque>

namespace sitara {
constexpr Tick maxTick=ticks(604800); // initial one-week recorder window
constexpr std::size_t maxCommands=65536, maxPending=2048;
struct Command {
    Tick issued{}, at{};
    std::uint32_t sequence{}, actor{}, target{}, action{};
    double value{};
};
struct Live {
    Flight flight;
    Access access;
    std::uint32_t random{}, role{SI_PILOT}, crew{1}, authority{};
    double requested{1};
    bool paused{};
    std::vector<Command> pending;
    double limit() const;
    double effective() const;
    int apply(const Command& c);
};
struct Checkpoint {
    Live state;
    std::size_t count;
};
}

struct si_session {
    sitara::Live state;
    std::vector<sitara::Command> log;
    std::deque<sitara::Checkpoint> checkpoints;
    std::uint32_t run, branch;
    si_session(std::uint32_t seed,std::uint32_t run,std::uint32_t branch=1);
    int send(sitara::Command command);
    sitara::Tick advance(sitara::Tick limit,std::uint32_t stop);
    bool seekFrom(const si_session& source,sitara::Tick tick);
    std::string save() const;
    int restore(std::string_view data);
    std::string read(std::uint32_t section,std::uint32_t first) const;
};
