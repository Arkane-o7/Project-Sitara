#include "return_desk.hpp"
#include <bit>

namespace sitara {
namespace {
void planning(ReturnDesk& d,const Flight& f) {
    const auto& w=f.schedule;
    const auto& h=f.home;
    const auto& a=f.habitat;
    const bool pending=w.pending();
    if (f.manoeuvre.running()) {
        d.describe("Orbit change in progress","Plan the return after engine cutoff.");
        d.show("Time to cutoff",seconds(f.manoeuvre.cutoff()-f.tick),"clock");
        d.show("Service fuel",f.stores[SM],"kg",1);
        return;
    }
    if(!pending && h.armed<0) {
        d.describe(w.missed>=0?"Window missed":"Return to Earth",
            !a.powered?"Restore cabin power to calculate a return.":
            a.warnings?"Review cabin warnings before authorizing a timed burn.":
            "Plan a landing near day three or look for an earlier pass. Approval is a separate step.",
            !a.powered || a.warnings);
        d.show("Mission time",f.met(),"clock");
        d.show("Service fuel",f.stores[SM],"kg",1);
        d.show("Crew fuel",f.stores[CM],"kg",1);
        d.show("Cabin battery",100*a.cabinJ/data::cabin_energy,"%",1);
        d.show("Drinking water",a.water,"kg",2);
        d.show("Power reserve",100*a.charge(),"%",1);
        d.order("Plan day three",SI_WINDOW,1,a.powered);
        d.order("Find earlier pass",SI_WINDOW,2,a.powered);
        d.order("Aim for manual burn",SI_RETURN,1,a.powered && f.stores[SM]>data::return_margin);
        return;
    }
    const auto& p=pending && h.armed<0?w.plan:h.plan;
    const auto& hit=p.arrival;
    const bool land=hit.site.chart.kind!=SurfaceKind::Ocean;
    if(pending) {
        if(w.consent<0) {
            d.describe(w.early?"Early return estimate":"Day three estimate",
                !f.canApprove()?"Check cabin power, warnings, time to prepare and the propellant margin.":
                w.sun<0?"Night splashdown expected. Approval sends the ship and schedules the burn.":
                "Daylight expected. Approval sends the ship and schedules the burn.",!f.canApprove());
            d.order("Approve timed return",SI_WINDOW,3,f.canApprove(),true);
        } else {
            d.describe(h.armed<0?"Burn scheduled":"Turning for return",
                h.armed<0?"The crew can continue orbital duties. The clock slows before the automatic turn.":
                f.steering.locked>=0?"Retrograde lock. The landing estimate is checked again at ignition.":
                "Acquire retrograde lock before ignition. Missing the window cancels the burn.");
        }
        d.order("Cancel window",SI_WINDOW,0);
        d.show("To ignition",seconds(w.plan.at-f.tick),"clock");
        d.show("To landing",w.when-f.world(),"clock");
    } else {
        d.describe(f.canCommit()?"Retrograde lock":"Turning retrograde",
            land?"Land impact predicted. A water recovery needs another burn time.":
            hit.site.chart.nearShore?"Near the coast. Verify the surface and ship range before burning.":
            "Manual ignition bypasses the timed return. A recovery ship may be out of reach.",true);
        d.order("Ignite for return",SI_RETURN,2,f.canCommit(),true);
        d.order("Cancel and drift",SI_RETURN,0);
        d.show("Pointing error",f.aimError().angle.length()/rad,"deg",2);
        d.show("Service fuel",f.stores[SM],"kg",1);
    }
    d.show("Est. latitude",hit.site.lat/rad,"lat",3,hit.valid());
    d.show("Est. longitude",hit.site.lon/rad,"lon",3,hit.valid());
    d.show("Burn length",p.burn,"s",1,p.valid);
    d.show("Fuel required",p.mainKg,"kg",1,p.valid);
}

void flightPath(ReturnDesk& d,const Flight& f,const Readings& r) {
    const auto& h=f.home;
    if(f.phase==Phase::Deboost || f.phase==Phase::Return || f.phase==Phase::Approach) {
        const bool firing=f.phase==Phase::Deboost, coupled=f.phase!=Phase::Approach;
        d.describe(firing?"Return burn":coupled?"Descending coast":"Crew module free",
            firing?"The service engines lower perigee. Cutoff depends on the measured orbit.":
            coupled?"Separation is automatic. An early release is available inside the altitude gate.":
            "Cabin battery in use. The capsule is turning its shield into the flow.");
        d.show("Altitude",r.height*.001,"km",2);
        d.show("Vertical speed",r.radial,"m/s",1);
        d.show("Perigee",r.orbit.periapsis*.001,"km",2);
        d.show("Burn change",h.dv,"m/s",1);
        d.show(coupled?"Service fuel":"Crew fuel",f.stores[coupled?SM:CM],"kg",1);
        if(firing) d.show("Thrust",r.engine.thrust,"N");
        else if(coupled) {
            d.show("Auto release",data::service_drop*.001,"km",1);
            d.order("Separate early",SI_RETURN,3,f.canSeparate(),true);
        } else d.show("Entry level",data::entry_level*.001,"km",1);
    } else if(f.phase==Phase::Entry) {
        const auto& e=f.entry;
        d.describe(e.blackout?"Entry blackout":"Atmospheric entry",
            e.blackout?"Radio unavailable. A larger bank turns lift away from vertical.":
            f.canBank()?"At zero bank lift points up. Roll to steer or let the crew hold the current bank.":
            "Watch the cover release. The backup becomes available at low speed and pressure.",e.blackout);
        d.show("Altitude",r.height*.001,"km",2);
        d.show("Air speed",r.relative.length(),"m/s",1);
        d.show("Heat flux",e.loads.heat*.001,"kW/m²",1);
        d.show("Shield margin",e.shield.left()*100,"%",1);
        d.show("Proper load",r.proper/g0,"g",2);
        d.show("Bank demand",e.bank/rad,"deg",1);
        if(f.canBank()) d.dial("Request bank",SI_BANK,e.bank/rad,-90,90,5,true);
        d.order("Release cover",SI_BACKUP,1,f.canDeploy(1),true);
    } else {
        const auto& rig=f.rig;
        const bool settled=rig.settled>=0;
        // Descent can start on two filled mains while another bag is
        // still unfurling. Failure and incomplete inflation are distinct.
        const auto open=rig.openCount();
        bool partial=false;
        for(unsigned i=firstMain;i<coverNode;++i)
            if(settled && rig.fabric[i].phase==Opening::Failed) partial=true;
        d.describe(settled?"Under main canopies":f.phase==Phase::Drogue?"Drogue descent":
                   f.phase==Phase::Cover?"Cover separation":"Extracting mains",
            partial?"Fewer than three mains. Check the descent rate and prepare for impact.":
            settled && open<3?"Main canopies are still opening. Watch the line tensions and descent rate.":
            settled?"Watch the wind drift and vertical speed. Flotation arms on water contact.":
            "Automatic sequence active. Pilot chutes extract the mains after the drogues slow the capsule.",partial);
        d.show("Clearance",f.approachHeight(),"m",1);
        d.show("Vertical speed",r.radial,"m/s",1);
        d.show("Air speed",r.relative.length(),"m/s",1);
        d.show("Mains open",open,"/ 3");
        d.show("Peak tension",rig.peakTension*.001,"kN",2);
        d.show("Load",r.proper/g0,"g",2);
        if(f.phase==Phase::Drogue) d.order("Fire pilot chutes",SI_BACKUP,2,f.canDeploy(2),true);
    }
}
}

ReturnDesk::ReturnDesk(const Live& live,const Readings& r) {
    const auto& f=live.flight;
    const bool ship=live.role==SI_RECOVERY;
    const bool deck=f.phase==Phase::Deck;
    if(f.canEscape() && (live.role==SI_PILOT || live.role==SI_DIRECTOR)) {
        const bool linked=live.role==SI_PILOT || (live.control.contact && f.radioLive());
        describe(f.held?"Pad hold":"Escape available",!linked?"No command link. The crew can still order escape.":
            "Fire to carry the crew clear of the launcher. Wind and parachutes determine where they land.",true);
        show("Count remaining",seconds(f.remaining),"s",2);
        show("Crew aboard",std::popcount(unsigned(f.habitat.occupants)),"seats");
        show("Arm clear",100*f.arm,"%",0);
        show("Umbilical clear",100*f.umbilical,"%",0);
        show("Wind east",r.wind.dot(launchFrame(f.world()).east),"m/s",1);
        show("Escape propellant",f.stores[ES],"kg");
        order("Fire escape motors",SI_ESCAPE,2,linked && !live.paused && live.access.ready(),true);
        return;
    }
    if(f.separating() && (live.role==SI_PILOT || live.role==SI_DIRECTOR)) {
        const auto& e=f.escape;
        const bool attached=f.phase==Phase::Escape;
        describe(attached?"Pad escape":"Capsule free",attached?
            "The launcher stays on the pad. The tower will release when time, pressure and height allow.":
            e.clear<0?"The tower is pulling away. The capsule is still inside its shroud.":
            "The shield must face the incoming air before the parachute cover can open.");
        show("Altitude",r.height,"m",1);
        show("Vertical speed",r.radial,"m/s",1);
        show("Air load",r.pressure*.001,"kPa",2);
        if(attached) {
            show("Thrust",r.engine.thrust*.001,"kN",1);
            show("Grid fins",100*e.grids(f.tick),"%");
            show("Crew load",r.proper/g0,"g",2);
        } else {
            show("Axial travel",e.opening,"m",1);
            show("Shield angle",e.alpha/rad,"deg",1);
            show("Escape peak",e.peakLoad,"g",2);
        }
        order("Recovery team",SI_ROLE,SI_RECOVERY,!live.paused);
        return;
    }
    if(f.phase==Phase::Recovered) {
        describe("Crew recovered","All three are aboard the ship. Review the event log or rewind the flight.");
        show("Elapsed",f.met(),"clock");
        show("At recovery",seconds(f.tick-f.sea.touch),"clock");
        if(f.escape.active()) show("Escape peak",f.escape.peakLoad,"g",2);
        else show("Entry peak",f.entry.maxG,"g",2);
        show("Water peak",f.sea.peakG,"g",2);
        show("Tow peak",f.rescue.tow.peak*.001,"kN",2);
        show("Cradle load",f.well.support*.001,"kN",2);
        return;
    }
    if(f.terminal() || (live.role!=SI_PILOT && !ship) ||
       (!f.returning() && !f.separating() && f.phase!=Phase::Orbit && f.phase!=Phase::Afloat && f.phase!=Phase::Secured && !deck)) return;
    if(deck) embark(live);
    else if(ship) recovery(live);
    else if(f.phase==Phase::Afloat || f.phase==Phase::Secured) landing(live);
    else if(f.phase==Phase::Orbit) planning(*this,f);
    else flightPath(*this,f,r);
    order(ship?"Return to crew":"Recovery team",SI_ROLE,ship?SI_PILOT:SI_RECOVERY);
    if(live.paused) for(unsigned i=0;i<count;++i) options[i].enabled=false;
}
} // namespace sitara
