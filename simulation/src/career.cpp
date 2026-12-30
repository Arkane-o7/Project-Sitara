#include "career.hpp"
#include <algorithm>

namespace sitara {
namespace {
// Only a pilot command accepted at the transition counts. In particular,
// a future order that was later rejected cannot claim a guidance event.
bool ordered(const si_session& s,const Event& e,unsigned action,double value=0) {
    auto it=std::lower_bound(s.log.begin(),s.log.end(),e.tick,
        [](const Command& c,Tick t){return c.issued<t;});
    for (;it!=s.log.end() && it->issued==e.tick;++it)
        if (it->actor==SI_PILOT && it->at==it->issued &&
            it->action==action && it->value==value) return true;
    return false;
}
}

Assessment assess(const si_session& session,unsigned course) {
    constexpr unsigned counts[]{3,4,4,3,5};
    static_assert(std::size(counts)==SI_COURSE_LAST);
    if (!course || course>SI_COURSE_LAST || session.playback) return {0};
    Assessment a{counts[course-1]};
    const auto& f=session.state.flight;
    Tick count=-1;
    bool nominal=false,executed=false;
    for (const auto& event:f.events) {
        const std::string_view key=event.key;
        const auto t=event.tick;
        switch (course) {
        case SI_COURSE_COUNT:
            if (key=="count-start") {
                count=t;
                a.reach(t);
            }
            if (key=="hold" && a.done==1 && ordered(session,event,SI_HOLD)) {
                a.reach(t);
                a.holdTicks=0;
            }
            if (key=="resume" && a.done==2) {
                a.holdTicks=t-a.at;
                if (a.holdTicks>=ticks(3) && ordered(session,event,SI_RELEASE)) {
                    a.reach(t);
                    return a;
                }
                a.reason=a.holdTicks<ticks(3)?"short-hold":"assisted-release";
                a.at=count;
                a.done=1;
            }
            if (key=="ignition") return a.failed("launched");
            if (key=="pad-abort") return a.failed("escape");
            break;
        case SI_COURSE_CABIN:
            if (key=="hatch-open" && event.before==Phase::Pad && !a.done) a.reach(t);
            if (key=="crew-seated") {
                if (!session.state.access.manual || a.done!=1) return a.failed("assisted");
                a.reach(t);
            }
            if (key=="belt-secured" && a.done==2 && ordered(session,event,SI_RESTRAIN)) a.reach(t);
            // Cabin ready already requires every belt, both covers and the
            // interlock. Sitting down or watching the other seats is insufficient.
            if (key=="cabin-ready") {
                if (a.done!=3) return a.failed("assisted");
                a.reach(t);
                return a;
            }
            break;
        case SI_COURSE_ESCAPE:
            if (key=="ignition") return a.failed("launched");
            if (key=="pad-abort") {
                if (!ordered(session,event,SI_ESCAPE,2)) return a.failed("assisted");
                a.reach(t);
            }
            if ((a.done==1 && key=="shield-free") ||
                (a.done==2 && key=="main-descent") ||
                (a.done==3 && key=="splashdown"))
                if (a.reach(t)) return a;
            break;
        case SI_COURSE_INSERTION:
            if (key=="service-start") {
                if (!ordered(session,event,SI_INSERTION,2)) return a.failed("auto-start");
                a.reach(t);
            }
            if (key=="service-cutoff") {
                if (!ordered(session,event,SI_INSERTION,3)) return a.failed("auto-cut");
                a.reach(t);
            }
            if (key=="orbit-certified" && a.done==2) {
                a.reach(t);
                return a;
            }
            break;
        case SI_COURSE_REHEARSAL:
            if (key=="pad-abort") return a.failed("escape");
            if (key=="window-nominal") nominal=true;
            if (key=="window-early" || key=="window-cancelled") nominal=false;
            if (key=="window-executed") executed=nominal;
            if (key=="deboost-start" && !executed) return a.failed("early-return");
            if ((a.done==0 && key=="release") ||
                (a.done==1 && key=="orbit-certified") ||
                (a.done==2 && key=="entry-interface" && executed) ||
                (a.done==3 && key=="splashdown") ||
                (a.done==4 && key=="crew-recovered" && event.value==3))
                if (a.reach(t)) return a;
            break;
        }
    }
    if (f.phase==Phase::Scrub) return a.failed("scrub");
    if (f.phase==Phase::Failed) return a.failed(f.cause);
    if (f.terminal()) return a.failed("incomplete");
    if (course==SI_COURSE_COUNT && a.done==2) a.holdTicks=f.tick-a.at;
    return a;
}
}
