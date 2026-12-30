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
