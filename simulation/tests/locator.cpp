#include "sitara/forecast.hpp"
#include <cstring>
#include <cstdio>
#include <cstdlib>

using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

static void navigation() {
    // Both endpoints are wet. A straight transit would cross Sri Lanka.
    const Vec3 west=geographic(8.*rad,79.4*rad).up,east=geographic(8.*rad,82.*rad).up;
    CHECK(surface(8.,79.4).kind==SurfaceKind::Ocean && surface(8.,82.).kind==SurfaceKind::Ocean);
    CHECK(seaRange(west,east)<2.1*data::return_radius);
    ShipRoute leg{west,west};
    CHECK(!leg.sail(east,0,ticks(86400.)));
    const auto shortLeg=displace(west,seaAxes(west).north*400.);
    CHECK(!leg.sail(shortLeg,0,ticks(60.)));
    CHECK(leg.sail(shortLeg,0,ticks(140.)));
    const auto middle=leg.at(ticks(67.));
    CHECK(seaRange(west,middle)>190. && seaRange(west,middle)<210.);
    CHECK(!leg.sail(west,ticks(67.),ticks(350.)));
    CHECK(seaRange(leg.at(leg.stop),shortLeg)<.001);
    CHECK(leg.sail(west,leg.stop,ticks(350.)));
}
int main() {
    navigation();
    Flight f;
    CHECK(!f.setAids(3) && f.placeShip(true) && !f.placeShip(true));
    const auto start=f.rescue.ship.at(0);
    CHECK(f.board() && f.ready() && f.start() && !f.placeShip(false));
    while(f.tick<176438 && !f.terminal()) f.step();
    CHECK(!f.placeShip(false));
    CHECK(f.armReturn());
    while(f.tick<193041 && !f.terminal()) f.step();
    CHECK(f.commitReturn());
    CHECK(f.rescue.predicted>=0);
    const auto& ship=f.rescue.ship;
    CHECK(seaRange(ship.at(f.tick),start)<1.e-5 && ship.start==f.tick && ship.stop<245999);
    CHECK(std::abs(seaRange(ship.destination,f.rescue.estimate.up)-data::station_offset)<.01);
    CHECK(ship.length>100. && ship.speed(ship.stop)==0.);
    while(f.tick<245999 && !f.terminal()) {
        const auto here=ship.at(f.tick);
        f.step();
        CHECK(seaRange(ship.at(f.tick),here)<=data::ship_speed*dt+1.e-5);
        CHECK(ship.speed(f.tick)<=data::ship_speed+1.e-6);
    }
    CHECK(f.phase==Phase::Afloat && f.rescue.first<0);
    CHECK(seaRange(ship.at(f.tick),ship.destination)<1.e-5);
    CHECK(!f.rescue.ship.sail(geographic(data::return_site[0],data::return_site[1]).up,f.tick,f.tick+10));
    CHECK(seaRange(ship.at(f.tick),ship.destination)<1.e-5);
    auto late=f;
    CHECK(late.faultAids(3) && !late.faultAids(1));
    Vec3 emitted{};
    auto blocked=f;
    CHECK(blocked.setAids(0));
    const auto touch=f.tick;
    while(f.tick<touch+ticks(8.)) {
        f.step();
        if(f.rescue.lastSent==f.tick) emitted=fixedAt(f.primary.s.r,f.world()).unit();
        blocked.step();
        CHECK(blocked.rescue.first<0 && !blocked.rescue.flash);
    }
    const auto& s=f.rescue;
    CHECK(s.radio.received>s.radio.measured && s.optical.received==s.optical.measured);
    CHECK(s.first>=touch+ticks(data::aid_period[0]));
    CHECK(f.habitat.cabinJ<blocked.habitat.cabinJ);
    CHECK(s.radio.radius==data::fix_error);
    const double err=seaRange(s.radio.up,emitted);
    std::printf("First contact t+%.2f, radio t+%.2f, error %.2f m, age radius %.2f m, extra load %.2f W.\n",
        seconds(s.first-touch),seconds(s.radio.received-touch),err,s.radio.uncertainty(f.tick),
        f.habitat.demandW-blocked.habitat.demandW);
    CHECK(err>0. && err<=s.radio.radius);
    CHECK(std::abs(blocked.habitat.cabinJ-f.habitat.cabinJ-
        seconds(f.tick-s.enabled)*(data::aid_load[0]+data::aid_load[1])/data::conversion[1])<.01);
    CHECK(std::abs(f.habitat.energyResidual())<.1);
    CHECK(s.radio.received-s.radio.measured==ticks(data::aid_period[4]));
    CHECK(s.radio.uncertainty(f.tick)>s.radio.radius);
    CHECK(s.latest(f.tick).measured==s.radio.measured);
    auto bus=f;
    bus.switchDevice(BusDevice,false);
    const auto prior=bus.rescue.radio.measured;
    for(int i=0;i<ticks(12.);++i) bus.step();
    CHECK(bus.rescue.radio.measured==prior && !bus.rescue.flash);
    bus.switchDevice(BusDevice,true);
    for(int i=0;i<ticks(6.);++i) bus.step();
    CHECK(bus.rescue.radio.measured>prior);
    while(late.tick<touch+ticks(data::contact_grace[1]+1) && !late.terminal()) late.step();
    CHECK(late.rescue.overdue==touch+ticks(data::contact_grace[0]));
    CHECK(late.rescue.first<0 && late.phase==Phase::Failed);
    CHECK(late.tick==touch+ticks(data::contact_grace[1]) && !std::strcmp(late.cause,"contact-missed"));
    CHECK(late.habitat.cabinJ<blocked.habitat.cabinJ);
}
