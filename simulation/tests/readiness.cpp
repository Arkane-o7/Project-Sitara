#include "../src/session.hpp"
#include "sitara/rail.hpp"
#include <cmath>
#include <cstdlib>
#include <iostream>
using namespace sitara;
#define CHECK(x) do { if (!(x)) { std::cerr<<__LINE__<<": "<<#x<<"\n";std::exit(1); } } while(0)

int main() {
    si_session run(data::seed,1);
    auto& live=run.state;
    auto& f=live.flight;
    auto& y=f.yard;
    auto command=[&](unsigned action,double value=0.,unsigned target=SI_RANGE) {
        return run.send({f.tick,f.tick,static_cast<unsigned>(run.log.size()+1),live.role,target,action,value});
    };
    auto step=[&](unsigned n) {
        auto end=f.tick+n;
        CHECK(run.advance(end,0)==end);
    };
    {
        si_session visitor(data::seed,2);
        CHECK(visitor.advance(10,0)==10);
        CHECK(visitor.send({10,10,1,SI_PILOT,SI_RANGE,SI_WORKS,0})==SI_INTERLOCK);
    }
    CHECK(command(SI_WORKS)==SI_OK);
    CHECK(y.live() && live.role==SI_ENGINEER && f.attached==bit(HS1));
    CHECK(f.stores[CY]==0 && f.stores[LC]==0 && f.stores[HS1]>190000);
    CHECK(command(SI_WORKS,2)==SI_INTERLOCK);
    CHECK(!f.board() && command(SI_BOARD,0,SI_CAPSULE)==SI_INTERLOCK);
    CHECK(command(SI_WORKS,1)==SI_OK && command(SI_WORKS,1)==SI_INTERLOCK);
    CHECK(command(SI_WORKS,2)==SI_OK);
    CHECK(command(SI_WORKS,6)==SI_OK);
    step(400);
    CHECK(std::abs(y.fraction()-5./data::yard_lifts[0])<1.e-8);
    CHECK(command(SI_WORKS,8)==SI_OK);
    step(300);
    CHECK(f.attached==bit(HS1) && y.stroke()>0 && y.stroke()<1);
    CHECK(command(SI_WORKS,3)==SI_OK);
    const double fixed=y.stroke();
    step(60);
    CHECK(y.stroke()==fixed);
    CHECK(command(SI_WORKS,3)==SI_OK);
    step(ticks(data::yard_lifts[0])-400);
    CHECK(f.attached==boosters && !y.running);
    CHECK(command(SI_WORKS,4)==SI_OK);
    while(y.running) step(1);
    CHECK(f.attached==allParts && f.stores[CY]==0 && f.stores[LC]==0);
    CHECK(y.job==Job::Doors);
    CHECK(command(SI_WORKS,4)==SI_OK);
    while (y.job!=Job::Lift) step(1);
    step(ticks(data::yard_services[1]*.5));
    const auto site=launchFrame(f.world());
    CHECK(std::abs(site.local(f.primary.s.v-spin.cross(f.primary.s.r)).z-
                   1.875*data::carrier[5]/data::yard_services[1])<1.e-9);
    step(ticks(225-data::yard_services[0]-data::yard_services[1]*.5));
    CHECK(y.job==Job::Outbound && y.speed>0 && y.travel>1 && y.gate()==1.);
    CHECK(command(SI_WORKS,6)==SI_INTERLOCK);
    CHECK(command(SI_WORKS,5)==SI_OK && command(SI_WORKS,6)==SI_OK);
    step(ticks(120));
    CHECK(y.speed<=data::rail_pace[0]*.25);
    CHECK(command(SI_WORKS,3)==SI_OK);
    const auto ahead=y.travel;
    step(ticks(100));
    CHECK(y.speed==0 && y.travel>ahead && y.travel-ahead<5.);
    const double braking=y.travel;
    step(ticks(50));
    CHECK(y.travel==braking);
    CHECK(command(SI_WORKS,3)==SI_OK);
    CHECK(command(SI_WORKS,8)==SI_OK && command(SI_WORKS,4)==SI_OK);
    bool turned=false,empty=false,stoppedClear=false;
    double furthest=0;
    double maximum=0;
    while(y.running) {
        double before=y.speed;
        step(1);
        CHECK(y.speed>=0 && y.speed<=data::rail_pace[0]);
        maximum=std::max(maximum,std::abs(y.speed-before)/dt);
        if(y.job==Job::Points) {
            CHECK(y.speed==0. && y.travel==rail::reverse);
            turned=true;
        }
        if (y.job==Job::Inbound && y.speed>0 && f.tick%100==0) {
            const auto site=launchFrame(f.world());
            const auto moving=site.local(f.primary.s.v-spin.cross(f.primary.s.r));
            CHECK(std::abs(moving.length()-y.speed)<1.e-5);
        }
        if(y.job==Job::Withdraw && f.tick%100==0) {
            const auto site=launchFrame(f.world());
            const auto fixed=site.local(f.primary.s.v-spin.cross(f.primary.s.r));
            CHECK(fixed.length()<1.e-7 && y.travel==rail::distance && y.jack()==0.);
            if(y.ram()>-data::carrier_clear[0]) CHECK(y.retreat==0. && y.speed==0.);
            else if(y.speed>0.) empty=true;
            CHECK(y.retreat>=furthest);
            furthest=y.retreat;
            if(!stoppedClear && y.retreat>12.) {
                CHECK(command(SI_WORKS,3)==SI_OK);
                const double stopping=y.speed*y.speed/(2.*data::rail_accel);
                const auto start=y.retreat;
                step(ticks(80.));
                CHECK(y.speed==0. && std::abs(y.retreat-start-stopping)<.000002);
                CHECK(y.job==Job::Withdraw && f.umbilical==1 && f.arm==1);
                CHECK(command(SI_WORKS,3)==SI_OK);
                stoppedClear=true;
            }
        }
        CHECK(f.tick<ticks(40000));
    }
    CHECK(maximum<=data::rail_accel+.00001);
    CHECK(turned && y.travel==rail::distance && y.job==Job::Connect);
    CHECK(empty && stoppedClear && y.retreat==data::carrier_clear[1]);
    CHECK(y.ram()==-data::carrier_clear[0] && y.speed==0.);
    CHECK(!f.board() && !f.start());
    CHECK(command(SI_WORKS,4)==SI_OK);
    while(y.job!=Job::Cryo) {step(1);CHECK(f.tick<ticks(60000));}
    CHECK(f.stores[LC]==inventory()[LC] && f.stores[CY]==0 && f.umbilical==0);
    step(ticks(40));
    const double flow=y.flow;
    CHECK(command(SI_WORKS,5)==SI_OK && command(SI_WORKS,7)==SI_OK);
    step(4);
    CHECK(std::abs(y.flow-.5*flow)<.000001);
    CHECK(command(SI_WORKS,8)==SI_OK && command(SI_WORKS,4)==SI_OK);
    CHECK(command(SI_WORKS,3)==SI_OK);
    const double fill=f.stores[CY];
    step(ticks(20));
    CHECK(std::abs(fill-f.stores[CY]-20*data::yard_loss)<1.e-6);
    CHECK(command(SI_WORKS,3)==SI_OK);
    while(y.live()) {step(1);CHECK(f.tick<ticks(72000));}
    CHECK(y.job==Job::Complete && live.role==SI_PILOT && f.stores==inventory());
    CHECK(y.inspected==131071 && y.released==131071);
    CHECK(std::abs(y.delivered-y.vented-f.stores[LC]-f.stores[CY])<.0001);
    CHECK(command(SI_BOARD,0,SI_CAPSULE)==SI_OK && command(SI_READY,0,SI_CAPSULE)==SI_OK);
    CHECK(command(SI_COUNT)==SI_OK);
    step(ticks(data::countdown+1));
    CHECK(f.phase==Phase::Ascent && f.launched>0);
    std::cout<<f.tick<<" ticks, route "<<y.travel<<" m, peak acceleration "<<maximum
             <<" m/s2, pumped "<<y.delivered<<" kg, lost "<<y.vented<<" kg, ascent\n";
}
