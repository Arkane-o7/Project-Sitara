#pragma once
#include "workshop.hpp"
#include <map>
#include <optional>

namespace sitara::works {

// The player can experiment on the bench without advancing live missions.
// A roster is replayed from its accepted commands in chronological order.
class Programme {
public:
    std::string request(std::string_view line);
private:
    Workshop bench;
    // Solo ascent history is reconstructed alongside the saved command log.
    // Checkpoints are pre-input so an action at the boundary can be changed.
    struct Control { int tick; std::string line; };
    struct Replay {
        std::vector<Control> actions;
        std::map<int,Workshop> anchors;
        int end{-1};
        bool finished{},overload{};
    } replay;
    void remember(std::string_view line);
    std::string review(std::string_view line,bool branch);
    std::map<int,Workshop> ships;
    int active{};
    long long clock{};
    std::optional<MeetingPath> forecast;
    std::string parameters;
    bool observe();
    std::string deployPair(bool turn);
    Workshop& current(){return active?ships.at(active):bench;}
    std::string reply(std::string_view error={},std::string response={});
    void roster(std::ostream&) const;
};
}
