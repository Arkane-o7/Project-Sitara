#include "sitara/scalar.hpp"
#include "return_desk.hpp"
#include <bit>

namespace sitara {
namespace {
double degreesTrue(Vec3 up,Vec3 direction,double precision=10.) {
    const auto here=seaAxes(up);
    const double a=scalar::atan2(here.east.dot(direction),here.north.dot(direction))/rad;
    return compass(std::round(compass(a)*precision)/precision);
}

void atShip(ReturnDesk& d,const Flight& f) {
    const auto& r=f.rescue;
    const auto here=r.ship.at(f.tick);
    const auto& target=r.estimate;
    const bool assigned=r.assigned;
    d.describe(assigned?(f.tick<r.ship.stop?"Ship underway":"On station"):"Stand by",
        f.escape.active()?"Holding offshore. No predicted landing fix. Listen for the locator after splashdown.":
        assigned?"The landing point is an estimate. Wait for a transmitted fix or sighting after contact.":
        "Return to the crew and approve a timed return to send the recovery ship.");
    d.show("Ship latitude",scalar::asin(here.z)/rad,"lat",3);
    d.show("Ship longitude",scalar::atan2(here.y,here.x)/rad,"lon",3);
    d.show("Speed",r.ship.speed(f.tick),"m/s",2);
    d.show("To station",std::max(0.,seconds(r.ship.stop-f.tick)),"clock",0,assigned);
    d.show("Est. range",target.valid()?seaRange(here,target.up)*.001:0.,"km",1,target.valid());
    d.show("To landing",seconds(target.measured-f.tick),"clock",0,target.valid());
}

void onWater(ReturnDesk& d,const Flight& f) {
    const auto& r=f.rescue;
    const auto& b=r.boat;
    const bool out=b.out();
    const auto best=r.latest(f.tick);
    const bool fix=best.valid();
    const auto here=out?b.up:r.ship.at(f.tick);
    const bool sight=b.sight(f.tick);
    const bool ready=f.boatReady();
    const bool canStart=f.dispatchable();
    const auto name=sight?"Visual contact":best.source==Source::Radio?"Radio fix":
                    best.source==Source::Flash?"Flash sighting":fix?"Estimated position":"Awaiting contact";
    d.describe(ready?"Alongside":name,
        ready?"The boat is matching the capsule. Send the swimmer with the recovery buoy.":
        !out&&!canStart?"Wait until the team is ready and a report is within range.":
        !out?"Follow incoming updates or hold the present fix as the destination.":
        b.avoiding?"Clearing the hull. The automatic approach routes around the ship.":
        b.order==BoatOrder::Helm?"Manual heading is true north clockwise. Resume tracking for the final approach.":
        b.order==BoatOrder::Hold?"The boat is holding position. Select tracking to resume.":
        b.order==BoatOrder::Recall?"Returning to the ship.":
        sight?"Match the capsule drift and hold station before sending a swimmer.":
        "Follow reports until the crew have a direct sighting. Watch for a growing search radius.",
        r.overdue>=0 && r.first<0);
    d.show(out?"Boat to fix":"Ship to fix",fix?seaRange(here,best.up):0.,"m",1,fix);
    d.show("Bearing",fix?degreesTrue(here,best.up):0.,"deg",1,fix);
    d.show("Uncertainty",fix?best.uncertainty(f.tick):0.,"m",1,fix);
    d.show("Fix age",seconds(f.tick-best.measured),"s",1,fix&&best.source!=Source::Estimate);
    if(out) {
        d.show("Boat speed",b.velocity.length(),"m/s",2);
        d.show("Heading",degreesTrue(here,b.heading),"deg",1);
        d.order("Send swimmer",SI_RECOVER,5,ready);
    } else {
        d.show("Team ready in",std::max(0.,seconds(f.dispatchAt()-f.tick)),"s",1);
        d.show("Time afloat",seconds(f.tick-f.sea.touch),"clock");
    }
    d.order(out?"Follow updates":"Launch and follow",SI_RECOVER,1,(out||canStart)&&b.order!=BoatOrder::Track);
    d.order("Go to fixed point",SI_RECOVER,2,(out||canStart)&&fix&&b.order!=BoatOrder::Fix);
    if(out) {
        d.order("Hold position",SI_RECOVER,3,b.order!=BoatOrder::Hold);
        d.order("Recall boat",SI_RECOVER,4,b.order!=BoatOrder::Recall);
        const double input=b.order==BoatOrder::Helm?compass(std::round(b.course/rad)):degreesTrue(here,b.heading,1.);
        d.dial("Set heading",SI_HELM,input,
               0,359,1,true);
        d.dial("Speed limit",SI_BOAT_SPEED,b.limit,0,data::boat_speeds[0],.1,true);
    }
}

void towing(ReturnDesk& d,const Flight& f) {
    const auto& r=f.rescue;
    const auto& b=r.boat;
    const auto& t=r.tow;
    if(!t.deployed()) {
        d.describe(t.aboard>=0?"Swimmer aboard":t.secured>=0?"Buoy secured":
            t.met<0?"Swimmer in water":"Fitting the buoy",
            t.aboard>=0?"Keep position while preparing the tow. The line takes load as it straightens.":
            "Track the swimmer and buoy. Tow only after the swimmer returns to the boat.");
        d.show("Boat range",b.range(f.tick),"m",1,b.sight(f.tick));
        d.show("Swim path",t.travel,"m",1);
        d.show("Buoy fill",t.fill*100,"%",1);
        d.show("Buoy work",seconds(t.work),"s",1);
        d.show("Boat speed",b.velocity.length(),"m/s",2);
        d.show("Swimmer out",seconds((t.aboard<0?f.tick:t.aboard)-t.start),"s",1);
        d.order("Begin tow",SI_RECOVER,6,f.canTow());
        return;
    }
    const bool high=t.line.tension>.8*t.capacity;
    d.describe(t.arrived>=0?"Stern handoff":t.aligned>=0?"Stern approach":"Under tow",
        high?"High tension. Reduce speed to protect the tow link.":
        t.arrived>=0?"Transfer the load to the ship. The response boat will clear the stern.":
        "Approach the stern slowly. Watch the tow load and wait for alignment.",high);
    d.show("Boat to stern",seaRange(b.up,r.ship.at(f.tick)),"m",1);
    d.show("Boat speed",b.velocity.length(),"m/s",2);
    d.show("Tow force",t.line.tension*.001,"kN",2);
    d.show("Line limit",t.capacity*.001,"kN",2);
    d.show("Peak tension",t.peak*.001,"kN",2);
    d.show("Line span",t.line.length,"m",2);
    d.order("Transfer to ship",SI_WELL,1,f.mayWell(1));
    if(t.arrived<0) d.dial("Tow speed limit",SI_BOAT_SPEED,b.limit,0,data::boat_speeds[2],.1,true);
}

void wellDeck(ReturnDesk& d,const Flight& f) {
    const auto& w=f.well;
    if(!w.locked()) {
        d.describe(w.ready>=0?"Over the fixture":w.entered>=0?"Inside the well":"Stern winch",
            w.clear<0?"Wait for the boat to clear the stern.":
            w.ready>=0?"Position and speed are within tolerance. Latch the fixture before closing the gate.":
            w.moving?"Guide lines are centring the capsule. Watch clearance and speed.":
            "Haul to draw the capsule inside. Slack lines allow drift.");
        d.show("To cradle",scalar::hypot(w.local.x,w.local.y+data::well_lane[0]),"m",2);
        d.show("Cross offset",w.local.x,"m",2);
        d.show("Speed",w.velocity.length(),"m/s",2);
        d.show("Min. clearance",w.tightest,"m",2,w.tightest<100.);
        d.show("Winch force",w.lines[0].tension*.001,"kN",2);
        d.show("Peak tension",w.peak*.001,"kN",2);
        d.order("Haul in",SI_WELL,2,f.mayWell(2));
        d.order("Ease lines",SI_WELL,3,f.mayWell(3));
        d.order("Latch fixture",SI_WELL,4,f.mayWell(4));
    } else {
        d.describe(w.drain<0?"Fixture locked":"Draining the well",
            w.closing<0?"Seal the stern gate before starting the pumps.":
            w.closed<0?"The gate is moving. Wait for a complete seal.":
            w.drain<0?"Dewater the well to settle the capsule onto its supports.":
            "Wait for a dry deck and a steady load before opening the cabin.");
        d.show("Gate closed",100*w.gateFraction,"%",1);
        d.show("Water depth",w.depth,"m",2);
        d.show("Pumped out",w.pumped,"m³",1,w.drain>=0);
        d.show("Cradle load",w.support*.001,"kN",2);
        d.show("Tilt",f.sea.now.tilt/rad,"deg",1);
        d.show("Dry support",seconds(w.supported),"s",1);
        if(w.closing<0) d.order("Close stern gate",SI_WELL,5,f.mayWell(5));
        if(w.drain<0) d.order("Drain well",SI_WELL,6,f.mayWell(6));
    }
}
} // namespace

void ReturnDesk::recovery(const Live& live) {
    const auto& f=live.flight;
    if(f.well.active()) wellDeck(*this,f);
    else if(f.rescue.tow.active()) towing(*this,f);
    else if(f.phase==Phase::Afloat) onWater(*this,f);
    else atShip(*this,f);
}

void ReturnDesk::landing(const Live& live) {
    const auto& f=live.flight;
    const auto& r=f.rescue;
    const auto& s=f.sea;
    const unsigned on=f.habitat.powered?r.working():0;
    const bool wet=f.phase==Phase::Afloat && !f.well.active();
    describe(f.well.active()?"In recovery":s.upright<0?"Water contact":"Capsule afloat",
        !wet?"Keep the hatch sealed until the well has drained. Switch to the recovery team to continue.":
        !on?"Locator offline. Check the cabin bus and both aids or use the predicted search area.":
        s.upright<0?"Check the flotation banks. A backup bank can help when the capsule is tilted.":
        "Leave the aids on. Switch to the recovery team to follow the reports and dispatch a boat.",wet&&!on);
    show("Capsule tilt",s.now.tilt/rad,"deg",1);
    show("Water peak",s.peakG,"g",2);
    show("Afloat time",seconds((f.well.resting>=0?f.well.resting:f.tick)-s.touch),"clock");
    show("Battery",100*f.habitat.charge(),"%",1);
    show("Beacon",on&1?data::aid_load[0]:0.,"W",1);
    show("Flash system",on&2?data::aid_load[1]:0.,"W",1);
    if(wet) {
        order("Primary floats",SI_INFLATE,1,f.canInflate(0));
        order("Backup floats",SI_INFLATE,2,f.canInflate(1));
        order(r.requested&1?"Switch beacon off":"Switch beacon on",SI_AIDS,r.requested^1);
        order(r.requested&2?"Switch light off":"Switch light on",SI_AIDS,r.requested^2);
    }
}

void ReturnDesk::embark(const Live& live) {
    const auto& f=live.flight;
    const auto& e=f.egress;
    const auto& a=f.habitat;
    const bool pilot=live.role==SI_PILOT;
    const auto air=f.deckAir();
    const double difference=a.totalPa()-air.pressure;
    const bool high=std::abs(difference)>data::exit_limit;
    describe(e.open>=0?"Crew transfer":e.moving()?"Hatch opening":"Dry deck",
        e.valve<0?"Open the manual bypass. Compare the pressure on both sides of the hatch.":
        e.balanced<0?"Wait for a small, stable differential before opening the hatch.":
        e.opening<0?"Pressure stable. Release the hatch to begin the assisted transfers.":
        e.open<0?"Wait for the pressure hatch to clear the passage.":
        e.active?"The team transfers one person at a time. A crew member counts on arrival aboard ship.":
        "Choose an occupied seat. The team can release the restraint and assist through the port.",high);
    show("Inside",a.totalPa()*.001,"kPa",3);
    show("Outside",air.pressure*.001,"kPa",3);
    show("Difference",difference,"Pa",1);
    show("Support",f.well.support*.001,"kN",2);
    show("In cabin",std::popcount(a.occupants),"/ 3");
    show("On ship",std::popcount(e.received),"/ 3");
    if(e.open<0) {
        if(e.valve<0) order("Equalize pressure",SI_EXIT,1,f.mayExit(1));
        order("Open hatch",SI_EXIT,2,f.mayExit(2));
        return;
    }
    constexpr const char* help[]={"Assist left seat","Assist centre seat","Assist right seat"};
    if(pilot) {
        const auto i=live.crew-1;
        order("Release restraint",SI_RESTRAIN,0,f.mayExit(3+i) && e.crew[i].released<0);
        order(help[i],SI_EXIT,3+i,f.mayExit(3+i));
    } else for(unsigned i=0;i<3;++i) order(help[i],SI_EXIT,3+i,f.mayExit(3+i));
}
} // namespace sitara
