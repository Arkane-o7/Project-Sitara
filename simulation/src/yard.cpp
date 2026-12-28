#include "sitara/flight.hpp"
#include <algorithm>
#include <array>

namespace sitara {
namespace {
using enum Job;
struct Work {
    const char *title,*detail,*event;
    unsigned mask{};
};
// All placements start at the final vertical approach. Earlier construction,
// horizontal crane travel and component preparation are outside this clock.
constexpr Work book[]{
    {"","",""},
    {"Second booster","Check the other HS200 cradle. The first booster is on its supports.","second-booster-seated",bit(HS2)},
    {"Liquid core","Confirm both boosters are seated. The L110-G arrives empty.","liquid-core-seated",bit(LC)},
    {"Cryogenic stage","Check the core interface for the empty C32-G stage.","upper-stage-seated",bit(CY)},
    {"Orbital module","Review the coupled crew and service modules before lowering.","orbital-module-seated",module},
    {"Escape system","Check the escape tower and shroud clearance above the capsule.","escape-tower-seated",bit(ES)},
    {"High bay doors","Check all seven openings against the assembled stack.","bay-open"},
    {"Take the load","Confirm gate clearance and lift the pedestal onto four bogies.","carrier-loaded"},
    {"Back out","Watch the door frame. Stop beyond the points on the shared track.","turnback-stop"},
    {"Change tracks","Confirm zero speed and set the route for the Second Launch Pad.","turnout-locked"},
    {"Haul to the pad","Follow the northbound straight, then the curved approach to the stand.","carrier-arrived"},
    {"Anchor the pedestal","Check zero speed and lower onto the pad supports.","pedestal-anchored"},
    {"Withdraw the transporter","Retract all four rams and back the empty frame clear of the pedestal.","carrier-parked"},
    {"Connect services","Verify the parked transporter and anchors before connecting the pad.","services-connected"},
    {"Load the core","Confirm ground supply. Follow propellant mass into the liquid core.","core-supplied",bit(LC)},
    {"Condition the lines","Prepare the cold transfer path. The upper tanks remain empty.","lines-conditioned",bit(CY)},
    {"Load the upper stage","Compare supply with vent losses. Holding the pump does not stop evaporation.","upper-supplied",bit(CY)},
    {"Check the load","Reconcile delivered mass, onboard stores and boiloff before crew access.","yard-release"},
    {"Ready for boarding","The launch team has the vehicle.",""}
};
static_assert(std::size(book)==static_cast<unsigned>(Complete)+1);
constexpr auto services=data::yard_services;
constexpr double gap=data::carrier_clear[0],park=data::carrier_clear[1];
// Match the average loaded lifting rate, with eased actuator endpoints.
constexpr Tick releaseTime=ticks(services[1]*gap/data::carrier[5]);
// Rehearsal approach distances above mating planes, in metres. Earlier
// horizontal positioning and rigging are outside these placement strokes.
constexpr double drop[]{0.,23.,24.,16.,12.,7.};
constexpr double epsilon=1.e-7;
double smooth(double u) {return u*u*u*(10.+u*(-15.+6.*u));}
}

const char* Yard::title() const {return book[index()].title;}
const char* Yard::detail() const {return book[index()].detail;}
unsigned Yard::payload() const {return book[index()].mask;}
unsigned Yard::segment() const {return !live()?0:job<=Tower?1:job<=Withdraw?2:3;}

Tick Yard::span() const {
    if (segment()==1) return ticks(data::yard_lifts[index()-1]);
    switch (job) {
        case Doors:return ticks(services[0]);
        case Lift:return ticks(services[1]);
        case Points:return ticks(services[2]);
        case Anchor:return ticks(services[3]);
        case Connect:return ticks(services[4]);
        case CoreFill:return ticks(services[5]);
        case Chill:return ticks(services[6]);
        case Cryo:return ticks(services[7]);
        case Verify:return ticks(services[8]);
        default:return 0;
    }
}

double Yard::fraction() const {
    if (job==Withdraw) return (retreat+gap+ram())/(park+gap);
    if (job==Outbound) return travel/rail::reverse;
    if (job==Inbound) return (travel-rail::reverse)/(rail::distance-rail::reverse);
    return span()?std::min(1.,.25*static_cast<double>(quarters)/static_cast<double>(span())):0.;
}
double Yard::stroke() const {return smooth(fraction());}
double Yard::gate() const {return job<Doors?0.:job==Doors?stroke():1.;}
double Yard::jack() const {
    if (job<Lift || job>Anchor) return 0;
    return data::carrier[5]*(job==Lift?stroke():job==Anchor?1.-stroke():1.);
}
double Yard::ram() const {
    if (job<Withdraw) return jack();
    if (job>Withdraw || quarters>=4*releaseTime) return -gap;
    return -gap*smooth(.25*static_cast<double>(quarters)/static_cast<double>(releaseTime));
}
double Yard::strokeRate() const {
    if (!running || stopped || !span()) return 0.;
    const double u=fraction();
    return 30.*u*u*(1.-u)*(1.-u)*feed()/seconds(span());
}
double Yard::liftRate() const {
    if (job!=Lift && job!=Anchor) return 0.;
    return (job==Lift?1.:-1.)*data::carrier[5]*strokeRate();
}
double Yard::onHook() const {
    return segment()==1?aggregate(incoming(),payload()).kg:0.;
}
double Yard::lowering() const {
    return segment()==1?drop[index()]*strokeRate():0.;
}
bool Yard::adjustable() const {
    return segment()==1 || job==Doors || job==Lift || hauling() || job==Anchor ||
        job==CoreFill || job==Cryo;
}
Vec3 Yard::suspended() const {
    if (segment()!=1) return {};
    return Z*(drop[index()]*(1.-stroke()));
}
double Yard::limit() const {
    if (!running || stopped) return 1.;
    if (automatic) return 1000.;
    if (job==Withdraw) {
        if (retreat<.4 || park-retreat<.4) return 5.;
        return retreat<24. || park-retreat<12.?50.:500.;
    }
    if (hauling()) {
        const double left=(job==Outbound?rail::reverse:rail::distance)-travel;
        if (left<.4) return 5.;
        if (left<12 || travel<data::svab_body[3]+17. || std::abs(rail::reverse-travel)<6) return 50.;
        return 500.;
    }
    return segment()==3 && span()>ticks(180.)?500.:25.;
}

bool Yard::clear(const Flight& f) const {
    if (!live() || released!=flag()-1 || f.boarded || !f.grounded()) return false;
    if (segment()==1) return (f.attached&payload())==0 && onHook()<=450000.; // R06 main hook
    if (f.attached!=allParts) return false;
    if (job==Doors) {
        for (unsigned i=0;i<7;++i) {
            const double gap=data::svab_front[i]*.5-data::svab_centres[i];
            if (gap<(i==0?10.:i==1?5.6:4.)) return false;
        }
    }
    if (job>Doors && gate()!=1.) return false;
    if (job==Points && (speed!=0. || travel!=rail::reverse)) return false;
    // Once the rams are clear, speed belongs to the empty carrier. The
    // pedestal must remain parked while the driver hands control back.
    const bool detached=job==Withdraw && running && ram()==-gap;
    if (job>=Anchor && (travel!=rail::distance || (!detached && speed!=0.))) return false;
    if (job>Withdraw && (retreat!=park || ram()!=-gap)) return false;
    if (job>Connect && (f.umbilical || f.arm || f.plug)) return false;
    if (job>CoreFill && f.stores[LC]!=inventory()[LC]) return false;
    if (job==Verify && (f.stores!=inventory() ||
        std::abs(delivered-vented-f.stores[LC]-f.stores[CY])>.0001)) return false;
    return true;
}

bool Yard::allows(const Flight& f,unsigned command) const {
    if (!live()) return false;
    switch (command) {
        case 1:return !running && !approved() && clear(f);
        case 2:return !running && approved() && clear(f);
        case 3:return running;
        case 4:return !automatic && !stopped && clear(f);
        case 5:return automatic;
        case 6:case 7:case 8:return adjustable() && !automatic && (1u<<(command-6))!=setting;
        default:return false;
    }
}

bool Yard::order(Flight& f,unsigned command) {
    if (!allows(f,command)) return false;
    if (command>=6) {
        setting=1u<<(command-6);
        f.mark("work-feed",payload(),feed());
        return true;
    }
    if (command==3) {
        stopped=!stopped;
        if (stopped) flow=0.;
        f.mark(stopped?"work-held":"work-resumed",payload(),index());
        return true;
    }
    if (command==5) {
        automatic=false;
        f.mark("work-manual",payload(),index());
        return true;
    }
    if (command==4) {
        automatic=true;
        setting=4;
        f.mark("work-delegated",payload(),segment());
        if (running) return true;
        if (!approved() && !order(f,1)) return false;
        return order(f,2);
    }
    if (command==1) {
        inspected|=flag();
        f.mark("work-checked",payload(),index());
        return true;
    }
    running=true;
    f.mark("work-started",payload(),index());
    return true;
}

// Solve for a speed at the end of this tick from which constant braking
// can still stop the bogie at the marker. The displacement in this tick
// is trapezoidal. A hold therefore coasts down instead of freezing position.
bool Yard::drive(double& distance,double target) {
    const double remaining=target-distance;
    const double delta=data::rail_accel*dt;
    const double bound=std::sqrt(std::max(0.,2.*data::rail_accel*remaining-speed*delta+
                                            delta*delta*.25))-delta*.5;
    const double approach=(job==Inbound?data::rail_pace[2]:data::rail_pace[1]);
    double limit=std::min(remaining<12.?approach:data::rail_pace[0],data::rail_pace[0]*feed());
    if (travel<data::svab_body[3]+14. || (job==Withdraw && retreat<21.))
        limit=std::min(limit,data::rail_pace[1]);
    const double next=std::clamp(stopped?0.:std::clamp(bound,0.,limit),speed-delta,speed+delta);
    acceleration=(next-speed)/dt;
    distance=std::min(target,distance+dt*(speed+next)*.5);
    speed=next;
    if (target-distance<epsilon && speed<1.e-9) {
        distance=target;
        speed=0.;
        return !stopped;
    }
    return false;
}

void Yard::advance(Flight& f) {
    flow=loss=0.;
    if (job==Cryo || job==Verify) {
        const double evaporated=std::min(f.stores[CY],dt*data::yard_loss);
        vented+=evaporated;
        f.stores[CY]-=evaporated;
        loss=evaporated/dt;
        if (job==Verify) {
            // Connected top-up stays on through inspection, independently
            // of the main loading pump. Keep a closed balance through handoff.
            f.stores[CY]=inventory()[CY];
            delivered+=evaporated;
            flow=loss;
        }
    }
    if (!running) return;
    if (hauling()) {
        if (!stopped) ++worked;
        if (job==Withdraw && quarters<4*releaseTime) {
            if (!stopped) {
                quarters+=setting;
                if (quarters>=4*releaseTime) f.mark("rams-clear",0,gap);
            }
            return;
        }
        const auto rolling=speed>0.;
        auto& distance=job==Withdraw?retreat:travel;
        const auto arrived=drive(distance,job==Withdraw?park:job==Outbound?rail::reverse:rail::distance);
        if (stopped && rolling && speed==0.) f.mark("carrier-still",0,distance);
        if (!arrived) return;
    } else {
        acceleration=0;
        if (stopped) return;
        ++worked;
        quarters+=setting;
        if (job==Connect) f.arm=f.umbilical=f.plug=1.-stroke();
        if (job==CoreFill || job==Cryo) {
            const auto stage=job==CoreFill?LC:CY;
            const auto full=inventory()[stage];
            const double rate=full/seconds(span())+(stage==CY?data::yard_loss:0.);
            double amount=std::min(dt*rate*feed(),full-f.stores[stage]);
            if (full-f.stores[stage]-amount<epsilon) amount=full-f.stores[stage];
            f.stores[stage]+=amount;
            flow=amount/dt;
            delivered+=amount;
            if (f.stores[stage]<full) return;
        } else if (quarters<4*span()) return;
    }
    if (segment()==1) {
        f.attached|=payload();
        for (unsigned i=0;i<Count;++i)
            if (payload()&(1u<<i)) f.stores[i]=incoming()[i];
    }
    const auto previous=segment();
    released|=flag();
    f.mark(book[index()].event,payload(),job==Withdraw?retreat:hauling()?travel:f.bodyMass().kg);
    job=static_cast<Job>(index()+1);
    worked=quarters=0;
    setting=4;
    running=false;
    acceleration=flow=0.;
    if (job==Complete) {finished=f.tick;loss=0.;}
    if (previous!=segment()) automatic=false;
    if (automatic && (!order(f,1) || !order(f,2))) {
        automatic=false;
        f.mark("work-inhibited",payload(),index());
    }
}
} // namespace sitara
