#pragma once
#include "sitara/yard.hpp"

namespace sitara {
// R06 proposal and G05 photo. Use the final vertical approach only. Each
// load has a different local fitting. The common scale is applied to the
// vertical wires alone. Drum rotation is about each drum's authored pivot.
struct YardHoist {
    template<class Emit> static void place(const Yard& y,Emit emit) {
        if (y.segment()!=1) return;
        struct Frame { const char* fixture; double spreader; };
        constexpr Frame loads[]{
            {"HOIST.SLING.HS",26.95}, {"HOIST.SLING.LC",26.81},
            {"HOIST.SLING.CY",37.74}, {"HOIST.SLING.OM",42.16},
            {"HOIST.SLING.ES",54.97}
        };
        constexpr double parked=80.,wire=8.26,radius=1.17;
        const auto& lift=loads[y.index()-1];
        const auto hall=Quaternion::about(Z,rail::pose(0).yaw-data::rail_yaw);
        const auto axis=hall.apply(X);
        const auto bridge=axis*(y.job==Job::Second?3.92:0.);
        const auto load=y.suspended();
        const auto payout=parked-(data::pedestal_height+lift.spreader+2.88+load.z);
        const auto lower=bridge-Z*payout;

        emit("HOIST.BRIDGE",bridge,Quaternion{},1.);
        // One fixed and one live end per lower sheave in this illustration.
        // Opposed drums take up two lengths for one length of block travel.
        emit("HOIST.DRUM1",bridge,Quaternion::about(axis,-2.*payout/radius),1.);
        emit("HOIST.DRUM2",bridge,Quaternion::about(axis, 2.*payout/radius),1.);
        emit("HOIST.FALL",lower,Quaternion{},1.+payout/wire);
        emit("HOIST.HOOK",lower,Quaternion{},1.);
        emit(lift.fixture,bridge+load,Quaternion{},1.);
    }
};
} // namespace sitara
