#include "preparation.hpp"
#include "sitara/scalar.hpp"
#include "sitara/api.h"
#include <algorithm>
#include <cmath>

namespace sitara {
using Step=SuitCheck::Step;
using Result=SuitCheck::Result;

const char* SuitCheck::name() const {
    static constexpr const char* names[]={"change","donning","gloves","closing","test","charging",
                                          "relief","refit","fan","starting","portable"};
    return names[static_cast<unsigned>(step)];
}
const char* SuitCheck::result() const {
    static constexpr const char* names[]={"none","pass","leak","stopped"};
    return names[static_cast<unsigned>(outcome)];
}
void SuitCheck::begin(Step phase,Tick span) {
    step=phase;
    elapsed=0;
    duration=span;
}
int SuitCheck::next() const {
    switch (step) {
    case Step::Change: return 1;
    case Step::Gloves: case Step::Refit: return 2;
    case Step::Test: return 3;
    case Step::Fan: return 4;
    default: return 0;
    }
}
int SuitCheck::start(Flight& f,unsigned seat,int action) {
    if (action==8 && step==Step::Charging) {
        outcome=Result::Stopped;
        begin(Step::Relief);
        f.mark("suit-test-stop",0,seat);
        return SI_OK;
    }
    if (action<1 || action>4 || action!=next()) return SI_INTERLOCK;
    switch (step) {
    case Step::Change:
        begin(Step::Donning,ticks(20));
        f.mark("suit-don",0,seat);
        break;
    case Step::Refit: case Step::Gloves:
        if (step==Step::Refit) leak=false;
        begin(Step::Closing,ticks(5));
        f.mark("suit-rings",0,seat);
        break;
    case Step::Test:
        ++trials;
        outcome=Result::None;
        measured=timing=-1;
        begin(Step::Charging);
        f.mark("suit-test",0,seat);
        break;
    case Step::Fan:
        begin(Step::Starting,ticks(3));
        f.mark("suit-ventilation",0,seat);
        break;
    default: return SI_INTERLOCK;
    }
    return SI_OK;
}

void SuitCheck::advance(Flight& f,unsigned seat,bool automatic) {
    if (step==Step::Charging && arms<reach) ++arms;
    if (step!=Step::Charging && arms>0) --arms;
    if (step==Step::Portable) return;
    if (next()) {
        if (automatic) start(f,seat,next());
        return;
    }
    ++elapsed;
    if (duration && elapsed==duration) {
        if (step==Step::Donning) begin(Step::Gloves);
        else if (step==Step::Closing) begin(Step::Test);
        else if (step==Step::Starting) {
            begin(Step::Portable);
            f.mark("suit-portable",0,seat);
        }
        return;
    }
    if (step!=Step::Charging && step!=Step::Relief) return;

    // Fixed equivalent free volume, isothermal gas. Each q is a volume
    // rate at room density in m^3/s. Regulated feed, unchoked air
    // discharge to the room. All flow coefficients are illustrative.
    constexpr double volume=.060, regulated=.000360, vent=.0025;
    const bool fill=step==Step::Charging;
    const double outlet=fill?(leak?.000560:.000020):vent;
    // G127, G128. At a fixed upstream temperature the isentropic
    // mass flux is proportional to sqrt(x^2 - x) at fixed exit pressure,
    // x = Ttotal/Tstatic. The largest pressure ratio is only 1.35.
    const auto flux=[](double p) {
        constexpr double gamma=1.4;
        const double x=scalar::pow(1.+std::max(p,0.)/roomPa,(gamma-1.)/gamma);
        return std::sqrt(x*(x-1.));
    };
    const double scale=outlet/flux(goalPa);
    const auto rate=[&](double p) {
        return roomPa/volume*((fill?regulated:0.)-scale*flux(p));
    };
    const double k=rate(pressure);
    pressure=std::max(0.,pressure+.5*dt*(k+rate(pressure+dt*k)));
    if (!fill) {
        if (pressure==0.) {
            begin(outcome==Result::Pass?Step::Fan:outcome==Result::Leak?Step::Refit:Step::Test);
            f.mark("suit-relieved",0,seat);
        }
        return;
    }
    if (timing<0 && pressure>=startPa) timing=f.tick;
    const bool passed=pressure>=goalPa;
    const bool expired=timing<0?elapsed>=ticks(60):f.tick-timing>=window;
    if (passed || expired) {
        outcome=passed?Result::Pass:Result::Leak;
        pressure=std::min(pressure,goalPa);
        measured=timing<0?-1:f.tick-timing;
        begin(Step::Relief);
        f.mark(passed?"suit-pass":"suit-leak",0,seat);
    }
}

bool Preparation::ready() const {
    return std::all_of(suits.begin(),suits.end(),[](const auto& s){return s.step==Step::Portable;});
}

int Preparation::order(Flight& f,unsigned crew,int action) {
    if (action==0) {
        if (active || complete) return SI_INTERLOCK;
        began=f.tick;
        active=true;
        f.mark("crew-preparation");
        return SI_OK;
    }
    if (!active) return SI_INTERLOCK;
    if (action==9) {
        *this={};
        f.mark("preparation-skipped");
        return SI_OK;
    }
    if (action==5) {
        if (!ready()) return SI_INTERLOCK;
        if (trip.stage==CrewTrip::Stage::Deck) {
            active=false;
            complete=true;
            f.mark("suits-complete");
            return SI_OK;
        }
        return trip.next(f);
    }
    if (action==10 || action==11) return trip.stop(f,action==10);
    if (ready()) return SI_INTERLOCK;
    if (action==6 || action==7) {
        if (delegate==(action==6)) return SI_INTERLOCK;
        delegate=action==6;
        f.mark(delegate?"suits-delegated":"suits-manual",0,crew);
        return SI_OK;
    }
    if (delegate) return SI_INTERLOCK;
    return suits[crew-1].start(f,crew,action);
}

int Preparation::fault(Flight& f,unsigned seat) {
    if (!active) return SI_INTERLOCK;
    auto& s=suits[seat-1];
    if (s.leak || s.step>Step::Test) return SI_INTERLOCK;
    s.leak=true;
    f.mark("suit-leak-introduced",0,seat);
    return SI_OK;
}

void Preparation::step(Flight& f,unsigned manualSeat) {
    if (!active) return;
    if (ready()) {
        trip.advance(f);
        return;
    }
    for (unsigned i=0;i<suits.size();++i)
        suits[i].advance(f,i+1,manualSeat!=i+1);
    if (ready()) f.mark("crew-transfer-ready");
}
}
