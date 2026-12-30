#include "sitara/programme.hpp"

namespace sitara::works {
namespace {
constexpr int aimTicks=800;

bool coasting(const Workshop& w){
    const auto orbit=elements(w.body.s,data::mu,data::radius);
    return orbit.bound&&orbit.periapsis>=150000.&&!w.done()&&!w.busLink&&!w.watch.chaser&&!w.meeting.running()&&
           !w.burn.running()&&!w.voyage.active&&!w.expedition.active&&
           !w.solids&&(w.inserted||!w.lever)&&w.active+1==w.fuel.size();
}

bool corridor(const Workshop& pilot,const Workshop& station){
    const auto& ref=station.body.s;
    const auto dr=ref.r-pilot.body.s.r;
    const auto omega=ref.r.cross(ref.v)/ref.r.dot(ref.r);
    const auto dv=ref.v-pilot.body.s.v-omega.cross(dr);
    const auto along=omega.unit().cross(ref.r.unit());
    return (dr-along*pilot.meeting.gap).length()<20. && dv.length()<.12;
}

void pointOutward(Workshop& w){
    w.pitch=90;
    w.bank=w.lever=0;
    w.assisted=w.inserted=true;
    w.pass(aimTicks);
}
}

bool Workshop::alignedForRelease() const {
    return design.payload==6&&launched&&coasting(*this)
        &&body.att.q.apply(Z).dot(body.s.r.unit())>scalar::cos(.4*rad)
        &&body.att.rate.length()<.005;
}

Microsat Workshop::releaseBus(int other){
    const auto before=mass();
    const auto old=body;
    const auto q=old.att.q;
    const auto launch=[&](Vec3 point,Vec3 impulse){
        const auto arm=point-before.centre;
        return State{old.s.r+q.apply(arm),old.s.v+q.apply(old.att.rate.cross(arm)+impulse)};
    };
    const double bay=design.base(design.stages.size());
    // Two halves with opposed springs. The bus and remaining upper stage
    // receive equal and opposite momentum from their own dispenser.
    for(int side:{-1,1}){
        const auto shell=launch(Z*(bay+2.75)+X*side,X*(side*2.2));
        debris.push_back({shell,q,old.att.rate+Y*(side*.23),400.,9.,bay+2.75,side<0?100:101,time()});
    }
    busLink=other;
    const auto after=mass();
    Microsat bus;
    constexpr double energy=37.; // Assumed usable spring work, joules.
    const auto impulse=Z*std::sqrt(2*energy/(1/after.kg+1/bus.mass()));
    bus.body={launch(Z*(bay+3.4),impulse/bus.mass()),old.att};
    body.s=launch(after.centre,-impulse/after.kg);
    bank=lever=0;
    assisted=inserted=true;
    thrust=throttle=0;
    return bus;
}

std::string Programme::deployPair(bool turn){
    auto& a=current();
    const auto& plan=a.meeting;
    if(plan.mode!=Meeting::complete||!plan.matched||plan.gap>500)
        return reply("Meet the other rocket at 225 or 500 m before deploying");
    auto& b=ships.at(plan.target);
    if(a.design.payload!=6||b.design.payload!=6)
        return reply("Each launcher needs a single docking satellite");
    if(!coasting(a)||!coasting(b))return reply("Both carriers must be loaded and coasting");
    if(!corridor(a,b))return reply("Outside the deployment corridor. Check relative drift");
    if(turn){
        if(clock>2000000000LL-aimTicks)return reply("Programme time limit reached");
        auto pilot=a,station=b;
        pointOutward(pilot);
        pointOutward(station);
        if(!pilot.alignedForRelease()||!station.alignedForRelease()||!corridor(pilot,station))
            return reply("Cannot align both carriers in this window");
        a=std::move(pilot);
        b=std::move(station);
        for(auto& [id,w]:ships)if(id!=active&&id!=a.meeting.target)w.pass(aimTicks);
        clock+=aimTicks;
        observe();
        return reply();
    }
    if(!a.alignedForRelease()||!b.alignedForRelease())return reply("Turn both rockets outward first");
    // The chaser owns the two-body controller. Each launch keeps its own
    // empty carrier, fairing debris, fuel, attitude and programme slot.
    auto& pair=a.twins;
    pair.a=a.releaseBus(plan.target);
    pair.b=b.releaseBus(active);
    pair.twoLaunch=true;
    pair.mode=Twins::departing;
    return reply();
}
}
