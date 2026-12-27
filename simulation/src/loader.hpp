#pragma once
#include "session.hpp"

// The active game is never used as scratch space. A load can be dropped
// during replay without touching the game or the recording it came from.
struct si_loader {
    std::unique_ptr<si_session> candidate;
    std::vector<sitara::Command> commands;
    sitara::Tick target{};
    unsigned source{};
    int failure{};
    bool ready{};
    int decode(std::string_view data);
    int plan(unsigned id);
    bool arrived() const;
    int work(sitara::Tick budget);
};
