#include "sitara/forecast.hpp"
#include <cstdio>
#include <cstdlib>
#include <cstring>
using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

static void elasticity() {
    CHECK(lineTension(8.,16.,8.)==0.);
    CHECK(lineTension(16.,16.,8.)==0.);
    CHECK(lineTension(16.01,16.,-1.)==0.);
    for(unsigned i=0;i<3;++i) {
        const double tension=lineTension(16.*(1.+data::tow_curve[i]),16.,0.);
        CHECK(std::abs(tension-data::tow_strength*.1*(i+1))<.001);
    }
    CHECK(lineTension(16.32,16.,.1)>lineTension(16.32,16.,-.1));
    Rigid boat{};
    const Mass m{4700.,Z*37.875,Vec3{4600,4600,4700}};
    const auto ring=data::buoy_ring;
    const double h=m.centre.z-data::stations[CM]-ring[2];
    boat.s.r=Z*(data::radius+h);
    boat.s.v=spin.cross(boat.s.r);
    SeaPatch calm;
    calm.swell=0.;
    calm.current={};
    const auto w=calm.sample(boat.s.r,0.);
    const auto dry=waterLoads(boat,m,w,{},48,0.);
    const auto afloat=waterLoads(boat,m,w,{},48,1.);
    const double volume=pi*pi*ring[0]*ring[1]*ring[1];
    CHECK(dry.collar==0 && std::abs(afloat.collar-volume)<1.e-7);
    CHECK(std::abs((afloat.force-dry.force).z-volume*g0*data::salt_water)<.001);
    CHECK((afloat.moment-dry.moment).length()<.001);
}

static Flight readyForSwimmer() {
    Flight f;
    CHECK(!f.sendSwimmer() && !f.beginTow() && !f.weakenTow(.4));
    CHECK(f.placeShip(true) && f.board() && f.ready() && f.start());
    while(f.tick<176596 && !f.terminal()) f.step();
    CHECK(f.armReturn());
    while(f.tick<193041 && !f.terminal()) f.step();
    CHECK(f.commitReturn());
    while(f.tick<246480 && !f.terminal()) f.step();
    CHECK(f.orderBoat(BoatOrder::Track));
    while(f.tick<250200 && !f.terminal()) f.step();
    CHECK(f.boatReady());
    return f;
}

int main() {
    elasticity();
    auto f=readyForSwimmer();
    auto& r=f.rescue;
    auto& tow=r.tow;
    const double mass=f.bodyMass().kg+r.boat.kg;
    CHECK(f.sendSwimmer() && !f.sendSwimmer() && !f.beginTow() && !f.steerBoat(30));
    CHECK(!f.orderBoat(BoatOrder::Recall));
    while(f.tick<252799 && !f.terminal() && tow.aboard<0) {
        f.step();
        CHECK(std::abs(f.bodyMass().kg+r.boat.kg+tow.inWater()-mass)<.001);
        CHECK(tow.fill>=0. && tow.fill<=1.);
    }
    std::printf("Swimmer met %lld, collar %lld, aboard %lld. %s.\n",(long long)tow.met,
        (long long)tow.secured,(long long)tow.aboard,f.cause);
    CHECK(tow.met>tow.start && tow.secured>tow.met && tow.aboard>tow.secured);
    CHECK(tow.fill==1. && f.sea.now.hydro.collar>=0.);
    auto damaged=f;
    CHECK(damaged.weakenTow(.05) && !damaged.weakenTow(.01) && damaged.beginTow());
    CHECK(f.beginTow());
    const auto start=f.tick;
    auto finer=f;
    finer.options.refinement=2;
    auto calm=f;
    calm.sea.patch.swell=0.;
    // Perturb only the post-attachment water, with the same initial
    // positions and velocities. Compare independently of approach timing.
    while(!f.terminal() && tow.arrived<0 && f.tick<start+ticks(1600.)) {
        f.step();
        if(f.tick<=start+ticks(90.)) {
            finer.step();
            calm.step();
            CHECK(!finer.terminal() && !calm.terminal());
            if(f.tick==start+ticks(90.)) {
                const double divergence=(f.primary.s.r-finer.primary.s.r).length();
                const double waveShift=(f.primary.s.r-calm.primary.s.r).length();
                std::printf("90 s water refinement error %.4f m, removing swell shifts %.2f m, peaks %.0f %.0f %.0f N.\n",
                    divergence,waveShift,tow.peak,finer.rescue.tow.peak,calm.rescue.tow.peak);
                CHECK(divergence<.25 && waveShift>.05);
                CHECK(std::abs(tow.peak-finer.rescue.tow.peak)<.05*tow.peak);
                CHECK(std::abs(tow.peak-calm.rescue.tow.peak)>.1*tow.peak);
            }
        }
        CHECK(tow.line.force.length()<=data::tow_release+.01);
        CHECK(tow.line.tension>=0. && (tow.line.length>tow.line.rest || tow.line.tension==0.));
        CHECK((tow.line.reaction+tow.line.force).length()<1.e-6);
    }
    const auto here=r.ship.at(f.tick);
    const auto local=seaAxes(here).local((fixedAt(f.primary.s.r,f.world()).unit()-here)*data::radius);
    std::printf("Tow %.2f s, max %.0f N, CM %.1f E %.1f N, boat %.1f, peak heel %.2f deg, %s.\n",
        seconds(f.tick-start),tow.peak,local.x,local.y,seaRange(r.boat.up,here),tow.heel/rad,f.cause);
    CHECK(tow.arrived>=0 && !f.terminal());
    CHECK(tow.peak>800. && tow.peak<data::tow_release);
    CHECK(std::abs(local.x)<12 && local.y<85 && local.y>40);
    while(!damaged.terminal() && damaged.tick<start+ticks(110.)) damaged.step();
    CHECK(damaged.terminal() && !std::strcmp(damaged.cause,"tow-link-lost"));
    CHECK(damaged.rescue.tow.line.tension==0. && damaged.rescue.tow.aboard>0);
    while(!f.terminal() && f.tick<tow.arrived+ticks(120.)) f.step();
    CHECK(!f.terminal());
    const auto wait=seaAxes(here).local((fixedAt(f.primary.s.r,f.world()).unit()-here)*data::radius);
    std::printf("Two minutes in holding pattern: CM %.1f E %.1f N.\n",wait.x,wait.y);
    CHECK(std::abs(wait.x)<23. && wait.y>40 && wait.y<70);
}
