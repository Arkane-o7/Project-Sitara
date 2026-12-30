#pragma once
#include "session.hpp"

namespace sitara {
// Read-only assessment of a live recording. Qualification storage belongs
// to the player profile. Saving or inspecting an assessment issues no orders.
struct Assessment {
    unsigned total, done{};
    Tick at{-1}, holdTicks{};
    const char* status{"active"};
    const char* reason{"none"};
    bool reach(Tick when) {
        at=when;
        reason="none";
        if (++done==total) status="passed";
        return done==total;
    }
    Assessment failed(const char* code) const {
        Assessment result=*this;
        result.status="failed";
        result.reason=code;
        return result;
    }
};
Assessment assess(const si_session& session,unsigned course);
}
