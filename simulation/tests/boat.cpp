#include "sitara/forecast.hpp"
#include <cstdio>
#include <cstdlib>
#include <cstring>
using namespace sitara;
#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)

static Flight prepareBoat() {
    Flight f;
    CHECK(!f.orderBoat(BoatOrder::Track) && !f.delayBoat(80));
    CHECK(f.placeShip(true) && f.board() && f.ready() && f.start());
    while(f.tick<176596 && !f.terminal()) f.step();
    CHECK(f.armReturn());
    while(f.tick<193041 && !f.terminal()) f.step();
    CHECK(f.commitReturn());
    while(f.tick<246000 && !f.terminal()) f.step();
    CHECK(f.phase==Phase::Afloat && !f.orderBoat(BoatOrder::Track));
    return f;
}

static void mechanicsCheck() {
    SeaPatch calm;
    calm.current={};
    calm.swell=0.;
    Boat b;
    b.up=X;
    b.heading=Z;
    b.normal=b.up;
    auto half=b;
    constexpr double t=2.;
    const auto run=[&](Boat& craft,double h) {
        for(int i=0;i<int(t/h);++i)
            craft.propel(calm,i*h,seaAxes(craft.up).north*data::boat_speeds[0],{},h);
        return craft.velocity.length();
    };
    const auto like=run(b,dt),fine=run(half,.5*dt);
    const double T=data::boat_force,k=data::boat_drag[0],m=data::boat_mass;
    const double scale=t*std::sqrt(T*k)/m;
    const auto velocity=std::sqrt(T/k)*std::tanh(scale);
    const auto displacement=m*std::log(std::cosh(scale))/k;
    std::printf("Two seconds full surge, predicted %.5fm/s and %.5fm, measured %.5f %.5f, half step %.5f.\n",
                velocity,displacement,like,b.travel,fine);
    CHECK(std::abs(like-velocity)<.01 && std::abs(fine-velocity)<.6*std::abs(like-velocity));
    CHECK(std::abs(b.travel-displacement)<.01 && std::abs(half.travel-displacement)<std::abs(b.travel-displacement));
    for(int i=0;i<ticks(40.);++i) b.propel(calm,t+i*dt,seaAxes(b.up).north*b.limit);
    CHECK(std::abs(b.velocity.length()-b.limit)<.0001);
    for(int i=0;i<ticks(60.);++i) b.propel(calm,t+40.+i*dt,{});
    CHECK(b.velocity.length()<.0001);
}

static void runningCheck() {
    SeaPatch calm;
    calm.current={};
    calm.swell=0.;
    Boat b;
    b.up=X;b.heading=Z;
    const auto sample=[&](double speed){
        b.velocity=b.heading*speed;
        b.surface(calm,1.);
    };
    sample(-4.);
    CHECK(b.heave==0. && b.trim==0.);
    sample(1.4);
    CHECK(b.heave==0. && b.trim==0.);
    const double scale=std::sqrt(g0*data::boat_scale[0]);
    sample(.5*scale);
    CHECK(b.heave<0. && b.trim>rad && b.trim<2.*rad);
    sample(.9*scale);
    const auto top=b.trim;
    CHECK(top>3.7*rad && top<4.3*rad);
    sample(1.1*scale);
    CHECK(b.trim>3.4*rad && b.trim<top && b.heave>.065 && b.heave<.1);
    const auto dry=b.heave;
    // Z is north here. Running with a current at the same relative
    // speed gives the same running attitude and absolute eye height.
    calm.current.y=1.1;
    sample(1.1*scale+1.1);
    CHECK(std::abs(b.heave-dry)<1.e-10);
    CHECK(std::abs(b.eyeHeight()-.48-dry)<1.e-10);
    sample(1.1);
    CHECK(b.trim==0. && b.heave==0. && std::abs(b.surge)<1.e-10);
}

static void lookoutCheck() {
    SeaPatch patch;
    patch.swell=3.;
    Boat b;
    b.up=X;
    // A mark near sea level across the main swell. Both ends rise
    // and fall at their own location. Check actual intervening crests.
    int clear=0,hidden=0;
    const auto at=displace(X,-Y*79.);
    for(int i=0;i<400;++i) {
        const double t=i*.25;
        const auto earth=Quaternion::about(Z,spin.z*t);
        const auto start=earth.apply(X*data::radius),end=earth.apply(at*data::radius);
        b.level=patch.sample(start,t).level;
        const auto target=end+end.unit()*(patch.sample(end,t).level+.65);
        if(b.lineOfSight(target,patch,t,true)) ++clear;
        else ++hidden;
        CHECK(!b.lineOfSight(target,patch,t,false));
    }
    std::printf("Swell across 79 m: %d visible, %d occluded.\n",clear,hidden);
    CHECK(clear>0 && hidden>0);
    patch.swell=0.;
    b.level=0.;
    CHECK(b.lineOfSight(at*data::radius,patch,0.,true));
    CHECK(b.lineOfSight(at*data::radius,patch,0.,false));
}

static void routeCheck() {
    SeaPatch patch;
    patch.swell=0.;
    Recovery r;
    r.ship={X,X};
    auto& b=r.boat;
    b.started=0;
    b.up=r.berth(0);
    b.normal=b.up;
    b.heading=Z;
    b.order=BoatOrder::Track;
    b.assigned=r.estimate={displace(X,-Z*450.),0,0,100.,Source::Radio};
    bool avoided=false;
    for(int i=0;i<ticks(150.);++i) {
        const auto v=r.steer(i);
        b.propel(patch,seconds(i),v);
        avoided=avoided || b.avoiding;
        const auto p=seaAxes(X).local((b.up-X)*data::radius);
        CHECK(p.y>4 || p.y<-data::ship_scale[0]-4 || std::abs(p.x)>.5*data::ship_scale[1]+4);
        if(seaRange(b.up,r.estimate.up)<15.) break;
    }
    std::printf("Hull bypass to report south of bow, %.2f m remaining.\n",seaRange(b.up,r.estimate.up));
    CHECK(avoided && seaRange(b.up,r.estimate.up)<15.);
}

int main() {
    mechanicsCheck();
    runningCheck();
    routeCheck();
    lookoutCheck();
    auto f=prepareBoat();
    auto delayed=f;
    CHECK(delayed.delayBoat(120) && !delayed.delayBoat(60));
    const Tick touch=f.tick;
    while(f.tick<touch+ticks(data::boat_schedule[0])) f.step();
    CHECK(f.orderBoat(BoatOrder::Track));
    auto& b=f.rescue.boat;
    CHECK(!f.orderBoat(BoatOrder::Track) && !f.delayBoat(90));
    CHECK(!f.boatReady() && b.started==f.tick);
    CHECK(!f.steerBoat(-1.) && !f.throttleBoat(23.));
    for(int i=0;i<80;++i) f.step();
    CHECK(b.velocity.length()>2. && b.thrust.length()<=data::boat_force+.001);
    // Two unseen capsules, one last report and one local sea field.
    // The navigator must produce identical thrust in both cases.
    auto a=f;
    CHECK(a.setAids(0));
    auto other=a;
    const auto away=Z.cross(other.primary.s.r).unit()*225.;
    other.primary.s.r=(other.primary.s.r+away).unit()*other.primary.s.r.length();
    for(int i=0;i<ticks(12.);++i) {
        a.step();other.step();
        CHECK(!a.rescue.boat.local.valid() && !other.rescue.boat.local.valid());
        CHECK((a.rescue.boat.thrust-other.rescue.boat.thrust).length()<1.e-10);
        CHECK(seaRange(a.rescue.boat.up,other.rescue.boat.up)<1.e-9);
    }
    const auto sail=[&](Flight& s) {
        const auto& n=s.rescue.boat;
        while(!s.terminal() && !s.boatReady() && s.tick<touch+ticks(590.)) {
            const auto prior=n.up;
            s.step();
            CHECK(n.thrust.length()<=data::boat_force+.001);
            CHECK(n.velocity.length()<14. && seaRange(n.up,prior)<.72);
            CHECK(std::abs(n.up.length()-1)<1.e-9 && std::abs(n.heading.dot(n.up))<1.e-8);
        }
        const double range=seaRange(n.up,fixedAt(s.primary.s.r,s.world()).unit());
        std::printf("%s after %.2fs, sight at %.2fs, range %.2fm, speed %.2fm/s, travel %.0fm, work %.1fkJ.\n",
            name(n.order),seconds(s.tick-touch),seconds(n.seen-touch),range,n.velocity.length(),
            n.travel,n.work/1000.);
        CHECK(s.boatReady() && n.seen>=n.started && n.local.valid());
        CHECK(range>data::boat_reach[2] && range<data::boat_reach[3]);
        CHECK(n.travel>1150. && n.travel<1850. && n.work>0.);
    };
    sail(f);
    while(delayed.tick<touch+ticks(data::boat_schedule[0]+120.)) {
        CHECK(!delayed.orderBoat(BoatOrder::Track));
        delayed.step();
    }
    CHECK(delayed.orderBoat(BoatOrder::Track));
    sail(delayed);
    CHECK(delayed.tick>f.tick+ticks(80.) && delayed.habitat.cabinJ<f.habitat.cabinJ);
    auto sweep=prepareBoat();
    CHECK(sweep.faultAids(3));
    while(sweep.tick<touch+ticks(26.)) sweep.step();
    CHECK(sweep.orderBoat(BoatOrder::Track));
    while(sweep.tick<touch+ticks(310) && !sweep.terminal()) sweep.step();
    CHECK(!sweep.terminal() && !sweep.rescue.boat.local.valid());
    CHECK(sweep.rescue.boat.order==BoatOrder::Search && sweep.rescue.boat.leg>0);
    CHECK(sweep.rescue.first<0 && sweep.rescue.overdue>=0);
}
