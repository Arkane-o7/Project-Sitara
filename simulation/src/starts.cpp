#include "loader.hpp"
#include <algorithm>

using namespace sitara;

namespace {
// Input programs for tests/mission.py. A start replays the operations of
// the uninterrupted flight. No position, load, resource or event is stored.
constexpr std::string_view tested="ca8b66ed8ec3bcc6cec15097150eef8cd5a7d7fc8b6fde44d59b15992648d479";
struct Destination {
    Tick tick;
    Phase phase;
    unsigned role;
    Tick eventTick;
    std::string_view event;
};
constexpr Destination stops[]{
    {176595,Phase::Orbit,SI_PILOT,176595,"orbit-certified"},
    {5088110,Phase::Entry,SI_PILOT,5088110,"entry-interface"},
    {5106282,Phase::Afloat,SI_PILOT,5106282,"splashdown"},
    {5136220,Phase::Afloat,SI_RECOVERY,5136220,"stern-handoff"},
    {239938,Phase::Entry,SI_PILOT,227762,"entry-interface"},
    {245999,Phase::Afloat,SI_PILOT,245999,"splashdown"},
    {5146158,Phase::Recovered,SI_RECOVERY,5146158,"crew-recovered"},
    {1060,Phase::Count,SI_PILOT,1060,"hold"}
};
static_assert(std::size(stops)==SI_START_LAST);
struct Briefing {
    const char *name, *prior, *condition, *next;
};
constexpr Briefing cards[]{
    {"First orbit","The crew has completed one unpowered orbit.",
     "The solar wings are deployed. No burn is booked.","Try G for the Earth sight or N to plan the return."},
    {"Atmospheric entry","The crew made a call and observed Earth.",
     "Burn complete. The service module is clear.","Follow heating, bank and radio loss with N."},
    {"Night splashdown","The capsule has landed on the third night.",
     "The recovery ship was sent at burn approval.","Check flotation in N and select Recovery team."},
    {"Stern handoff","The boat has towed the crew to the ship.",
     "Three people are still inside. The winches are free.","Transfer the lines and bring the capsule aboard."},
    {"Parachute descent","An early burn brought the crew home in daylight.",
     "The cover is due to release in five seconds.","Follow the two drogues and three mains in N."},
    {"Daylight splashdown","The crew returned early to a training area.",
     "A practice ship is nearby. Flotation is automatic.","Open N and send the recovery team."},
    {"Recovery report","All three crew members are aboard the ship.",
     "The full rehearsal is available for review.","Use F6 for events or F8 to replay the flight."},
    {"Pad escape","Crew aboard. The count is held at T-7 seconds.",
     "Arm and umbilical clear. Wind is blowing offshore.","Open N and confirm escape to leave the booster."}
};
static_assert(std::size(cards)==std::size(stops));

bool practice(unsigned id) { return id==SI_START_DROP || id==SI_START_PRACTICE; }
}

int si_describe_start(uint32_t id,si_start_info* out) {
    if (!id || id>std::size(stops) || !out) return SI_INVALID;
    if (tested!=data::checksum) return SI_INCOMPATIBLE;
    const auto& b=cards[id-1];
    const auto& d=stops[id-1];
    *out={b.name,b.prior,b.condition,b.next,d.tick-ticks(data::countdown),d.role,practice(id)||id==SI_START_ESCAPE};
    return SI_OK;
}

int si_loader::plan(unsigned id) {
    if (!id || id>std::size(stops)) return SI_INVALID;
    if (tested!=data::checksum) return SI_INCOMPATIBLE;
    candidate=std::make_unique<si_session>(data::seed,1);
    source=id;
    target=stops[id-1].tick;
    const auto order=[this](Tick tick,unsigned actor,unsigned part,unsigned action,double value=0.) {
        const auto next=static_cast<unsigned>(commands.size())+1;
        commands.push_back({tick,tick,next,actor,part,action,value});
    };
    const auto crew=[&](Tick tick,unsigned action,double value=0.) {
        order(tick,SI_PILOT,SI_CAPSULE,action,value);
    };
    if(id==SI_START_ESCAPE) {
        order(0,SI_INSTRUCTOR,SI_RANGE,SI_ESCAPE,1);
        crew(0,SI_BOARD);
        crew(0,SI_READY);
        order(0,SI_PILOT,SI_RANGE,SI_COUNT);
        order(target,SI_PILOT,SI_RANGE,SI_HOLD);
        return SI_OK;
    }
    const bool shortCourse=practice(id);
    if (shortCourse) order(0,SI_INSTRUCTOR,SI_RANGE,SI_STATION,1);
    crew(0,SI_BOARD);
    crew(0,SI_READY);
    order(0,SI_PILOT,SI_RANGE,SI_COUNT);
    order(0,SI_PILOT,SI_CLOCK,SI_RATE,1000);
    if (source==SI_START_ORBIT) return SI_OK;
    if (shortCourse) {
        crew(176596,SI_RETURN,1);
        crew(193041,SI_RETURN,2);
        return SI_OK;
    }
    crew(176596,SI_WINDOW,1);
    crew(176596,SI_WINDOW,3);
    order(176596,SI_PILOT,SI_CLOCK,SI_ROLE,SI_COMMS);
    order(176596,SI_COMMS,SI_RANGE,SI_CALL);
    order(176596,SI_COMMS,SI_CLOCK,SI_ROLE,SI_PILOT);
    crew(176596,SI_POINTING,4);
    crew(176596,SI_CIRCUIT,32);
    crew(195527,SI_READBACK);
    crew(234439,SI_CIRCUIT,-32);
    crew(234439,SI_POINTING,0);
    if (source!=SI_START_STERN && source!=SI_START_REPORT) return SI_OK;
    order(5106283,SI_PILOT,SI_CLOCK,SI_ROLE,SI_RECOVERY);
    const auto ship=[&](Tick tick,unsigned action,double value) {
        order(tick,SI_RECOVERY,SI_VESSEL,action,value);
    };
    ship(5106762,SI_RECOVER,1);
    ship(5110348,SI_RECOVER,5);
    ship(5111001,SI_RECOVER,6);
    if (source==SI_START_STERN) return SI_OK;
    ship(5136220,SI_WELL,1);
    ship(5136435,SI_WELL,2);
    ship(5139417,SI_WELL,4);
    ship(5139417,SI_WELL,5);
    ship(5139777,SI_WELL,6);
    ship(5144522,SI_EXIT,1);
    ship(5144618,SI_EXIT,2);
    ship(5144658,SI_EXIT,4);
    ship(5145158,SI_EXIT,3);
    ship(5145658,SI_EXIT,5);
    return SI_OK;
}

bool si_loader::arrived() const {
    const auto& s=candidate->state;
    const auto& f=s.flight;
    const auto& d=stops[source-1];
    if(source==SI_START_ESCAPE && !(f.held && f.canEscape() && f.escape.drill)) return false;
    return f.tick==target && f.phase==d.phase && s.role==d.role &&
        std::any_of(f.events.begin(),f.events.end(),[&](const Event& e) {
            return e.tick==d.eventTick && e.key==d.event;
        });
}
