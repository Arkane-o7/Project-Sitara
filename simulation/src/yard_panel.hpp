#pragma once
#include "desk.hpp"
#include "session.hpp"

namespace sitara {
// Same four readouts on both players. Keep quantities in unrounded units
// until presentation. All work commands are rechecked by Yard::order.
inline Desk groundPanel(const Live& state) {
    using enum Job;
    const auto& f=state.flight;
    const auto& y=f.yard;
    Desk d;
    if (!y.live()) return d;
    const char* stage=y.segment()==1?"Assembly":y.segment()==2?"Rollout":"Loading";
    const char* start="Lower load";
    const char* delegate=y.segment()==1?"Delegate lifts":y.segment()==2?"Delegate rollout":"Delegate loading";
    const bool braking=y.stopped && y.speed>0.;
    const bool waiting=state.role!=SI_ENGINEER;
    const bool blocked=!y.running && !y.allows(f,y.approved()?2:1);
    const char* hint=state.paused?"Resume time to operate the equipment.":
        waiting?"Take the engineer station to issue orders.":
        blocked?"Check incomplete. The vehicle or ground equipment is outside its limits.":
        braking?"Brakes applied. Watch the remaining stopping distance.":
        y.stopped && y.job==Cryo?"Pump stopped. The cold stage continues to lose propellant.":
        y.stopped && y.job==Verify?"Inspection held. The pad is still replacing losses.":
        y.stopped?"Work held. Resume when the path is clear.":
        y.automatic?"The team will stop at the end of this phase. You can take over at any time.":
        y.detail();
    d.describe(stage,hint,y.stopped || blocked || waiting);

    if (y.segment()==1) {
        d.show("On hook",y.onHook()/1000.,"t",2);
        d.show("To seat",y.suspended().z,"m",2);
        d.show("Lowering",1000.*y.lowering(),"mm/s",1);
        d.show("Seated",f.bodyMass().kg/1000.,"t",2);
    } else if (y.job==Doors) {
        start="Open doors";
        d.show("Open",100.*y.gate(),"%",1);
        d.show("Travel time",seconds(y.worked),"clock");
        d.show("Stack",f.bodyMass().kg/1000.,"t",2);
        d.show("Lift",1000.*y.jack(),"mm",1);
    } else if (y.job==Lift || y.job==Anchor) {
        start=y.job==Lift?"Raise pedestal":"Set down";
        d.show("Lift",1000.*y.jack(),"mm",1);
        d.show("Lift rate",1000.*y.liftRate(),"mm/s",2);
        d.show("Stack",f.bodyMass().kg/1000.,"t",2);
        d.show("Speed",1000.*y.speed,"mm/s",1);
    } else if (y.hauling()) {
        const bool back=y.job!=Inbound;
        const bool leaving=y.job==Withdraw;
        start=leaving?"Clear the pad":back?"Reverse":"Drive forward";
        const auto left=leaving?data::carrier_clear[1]-y.retreat:
            (back?rail::reverse:rail::distance)-y.travel;
        d.show("Remaining",left,"m",2);
        d.show("Speed",(back?-1000.:1000.)*y.speed,"mm/s",1);
        d.show("Stop distance",y.speed*y.speed/(2.*data::rail_accel),"m",2);
        if (leaving) d.show("Ram clearance",-1000.*y.ram(),"mm",1);
        else d.show("Travelled",y.travel,"m",2);
    } else if (y.job==Points) {
        start="Set points";
        d.show("Speed",y.speed*1000.,"mm/s",1);
        d.show("Travelled",y.travel,"m",2);
        d.show("Lift",1000.*y.jack(),"mm",1);
        d.show("Route left",rail::distance-y.travel,"m",2);
    } else if (y.job==Connect) {
        start="Connect lines";
        d.show("Crew arm",100.*(1.-f.arm),"%",1);
        d.show("Service arm",100.*(1.-f.umbilical),"%",1);
        d.show("Coupling",100.*(1.-f.plug),"%",1);
        d.show("Carrier retreat",y.retreat,"m",1);
    } else if (y.job==Verify) {
        start="Clear for crew";
        d.show("Delivered",y.delivered,"kg",1);
        d.show("Vented",y.vented,"kg",1);
        d.show("Retained",f.stores[LC]+f.stores[CY],"kg",1);
        d.show("Top-up",y.flow,"kg/s",3);
    } else {
        start=y.job==Chill?"Chill lines":"Start pump";
        d.show("Core",f.stores[LC],"kg",1);
        d.show("Upper",f.stores[CY],"kg",1);
        d.show("Supply",y.flow,"kg/s",3);
        d.show("Loss",y.loss,"kg/s",3);
    }
    if (waiting) {
        d.order("Take station",SI_ROLE,SI_ENGINEER,!state.paused);
        return d;
    }
    const auto offer=[&](const char* label,unsigned code) {
        d.order(label,SI_WORKS,code,!state.paused && y.allows(f,code));
    };
    if (y.running) offer(y.stopped?"Resume work":"Hold",3);
    else if (y.approved()) offer(start,2);
    else offer("Inspect",1);
    offer(y.automatic?"Take over":delegate,y.automatic?5:4);
    if (y.adjustable() && !y.automatic) {
        offer("25%",6);
        offer("50%",7);
        offer("100%",8);
    }
    return d;
}
} // namespace sitara
