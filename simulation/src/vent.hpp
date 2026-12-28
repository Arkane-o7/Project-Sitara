#pragma once
#include "sitara/tick.hpp"
#include "sitara/vent.h"
#include <array>
#include <cmath>

namespace sitara {
// Presentation history. Record evaporating intervals, including the final
// fractional loss, just as the other listener history samples the solver.
// Duration of a continuous run is not limited by the short history window.
struct VentTrace {
    std::array<std::uint32_t,SI_VENT_WORDS> recent{};
    Tick active{};
    void sample(bool wet) {
        active=wet?active+1:0;
        std::uint32_t incoming=wet?1u:0u;
        for (auto& word:recent) {
            const auto carry=word>>31;
            word=(word<<1)|incoming;
            incoming=carry;
        }
    }
    double age() const {return active?seconds(active):-1.;}
    // Only transmit words containing a past interval outside the current
    // run. Most snapshots need just the current duration.
    unsigned length() const {
        if (active>=32*SI_VENT_WORDS) return 0;
        for (unsigned i=recent.size();i>0;--i) {
            const auto n=32*(i-1);
            if (active>=n+32) break;
            const auto first=active>n?static_cast<unsigned>(active-n):0u;
            if (recent[i-1]>>first) return i;
        }
        return 0;
    }
};

// Both effects ask about the same time of emission. Before the yard opened
// and after formal handover, zero denotes an already fuelled vehicle.
struct VentWindow {
    double age;
    const double* history;
    bool valid() const {
        if (!std::isfinite(age)) return false;
        if (history) for (int i=0;i<SI_VENT_WORDS;++i) {
            const double v=history[i];
            if (!(v>=0. && v<=4294967295. && v==std::floor(v))) return false;
        }
        return true;
    }
    bool emitted(double ago) const {
        if (!(ago>=0.)) return false;
        // Interval i covers [i*dt,(i+1)*dt) seconds before the snapshot.
        // Use the same boundary when a lone run has no packed history.
        if (age==0. || ago<age) return true;
        if (!history || ago>=seconds(32*SI_VENT_WORDS)) return false;
        const auto i=static_cast<unsigned>(ago*hz);
        return i<32*SI_VENT_WORDS &&
            (static_cast<std::uint32_t>(history[i/32]) & (1u<<(i%32)))!=0;
    }
};
} // namespace sitara
