#include "loader.hpp"
#include <algorithm>

using namespace sitara;

namespace {
// Input programs for tests/mission.py. A start replays the operations of
// the uninterrupted flight. No position, load, resource or event is stored.
constexpr std::string_view tested="3688a2e43536c9334389e7102797f3f961b768b28a05a89f894e5e7fd59a8ab0";
struct Destination {
    Tick tick;
    Phase phase;
    unsigned role;
    Tick eventTick;
    std::string_view event;
};
constexpr Destination stops[]{
    {176595,Phase::Orbit,SI_PILOT,176595,"orbit-certified"},
    {5088109,Phase::Entry,SI_PILOT,5088109,"entry-interface"},
    {5106282,Phase::Afloat,SI_PILOT,5106282,"splashdown"},
    {5140128,Phase::Afloat,SI_RECOVERY,5140128,"stern-handoff"},
    {239937,Phase::Entry,SI_PILOT,227762,"entry-interface"},
    {246000,Phase::Afloat,SI_PILOT,246000,"splashdown"},
    {5150096,Phase::Recovered,SI_RECOVERY,5150096,"crew-recovered"},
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
    crew(234437,SI_CIRCUIT,-32);
    crew(234437,SI_POINTING,0);
    if (source!=SI_START_STERN && source!=SI_START_REPORT) return SI_OK;
    order(5106283,SI_PILOT,SI_CLOCK,SI_ROLE,SI_RECOVERY);
    const auto ship=[&](Tick tick,unsigned action,double value) {
        order(tick,SI_RECOVERY,SI_VESSEL,action,value);
    };
    ship(5106762,SI_RECOVER,1);
    ship(5110806,SI_RECOVER,5);
    ship(5111462,SI_RECOVER,6);
    if (source==SI_START_STERN) return SI_OK;
    ship(5140128,SI_WELL,1);
    ship(5140344,SI_WELL,2);
    ship(5143355,SI_WELL,4);
    ship(5143355,SI_WELL,5);
    ship(5143715,SI_WELL,6);
    ship(5148460,SI_EXIT,1);
    ship(5148556,SI_EXIT,2);
    ship(5148596,SI_EXIT,4);
    ship(5149096,SI_EXIT,3);
    ship(5149596,SI_EXIT,5);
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
