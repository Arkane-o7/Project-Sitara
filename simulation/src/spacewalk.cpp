#include "sitara/workshop.hpp"
#include <locale>
#include <sstream>

namespace sitara::works {
namespace {
constexpr double dt=.05, gasSpeed=550, thrust=14.2;
constexpr double stopRadius=2.47;
double ease(double t){t=std::clamp(t,0.,1.);return t*t*(3-2*t);}
Vec3 cap(Vec3 v,double limit){
    const auto n=v.length();
    return n>limit?v*(limit/n):v;
}
// Mount the airlock on the -X side of the rocket, above the solids.
Vec3 vehicle(Vec3 p){return {-p.z,-p.x,p.y};}
Vec3 labAxes(Vec3 p){return {-p.y,p.z,-p.x};}
Vec3 outward(Vec3 p){
    return Vec3{p.x,0,p.z}.unit();
}
// The reel rides a free-running collar outside the airlock. The lead
// follows the suit azimuth, so a line cannot pass through the pressure hull.
Vec3 fairlead(Vec3 p){return outward(p)*2.22+Y*Spacewalk::home.y;}
struct Mount {
    const Rigid& carrier;
    double base;
    State world(State relative) const {
        const auto arm=vehicle(relative.r)+Z*base;
        const auto& a=carrier.att;
        return {carrier.s.r+a.q.apply(arm),
                carrier.s.v+a.q.apply(vehicle(relative.v)+a.rate.cross(arm))};
    }
    State local(State s) const {
        const auto& a=carrier.att;
        const auto arm=a.q.back(s.r-carrier.s.r);
        return {labAxes(arm-Z*base),labAxes(a.q.back(s.v-carrier.s.v)-a.rate.cross(arm))};
    }
};
double datum(const Workshop& w){
    return w.design.height()-w.design.payloadLength()-w.mass().centre.z;
}
Vec3 desired(State s,Vec3 goal){
    // Travel around the hull before closing, including after a manual
    // excursion to the back. A direct chord would run through the lab.
    const Vec3 n=outward(s.r),side=Y.cross(n);
    const auto angle=scalar::atan2(goal.dot(side),goal.dot(n));
    const auto pole=s.r.dot(n);
    const auto correction=side*(angle*pole)+Y*(goal.y-s.r.y)+n*(goal.dot(outward(goal))-pole);
    const auto d=correction.length();
    return cap(correction*.53,std::min(.27,std::sqrt(.075*d)));
}
}

double Spacewalk::egress() const {
    if(mode==opening)return ease((timer-120.)/100.);
    if(mode==boarding)return 1.-ease(timer/100.);
    return outside()?1.:0.;
}
double Spacewalk::work() const {return fixed?1.:mode==servicing?timer/120.:0.;}

State Spacewalk::local(const Workshop& w) const {
    if(!outside())return {home+Z*((egress()-1)*1.7),{}};
    return Mount{w.body,datum(w)}.local(astronaut);
}

const char* Spacewalk::start(Workshop& w){
    if(w.design.payload!=3||w.voyage.active||occupied())return "Choose a lab in Earth orbit";
    const auto orbit=elements(w.body.s,data::mu,data::radius);
    if(!orbit.bound||orbit.periapsis<150000||w.burn.running()||w.solids||(!w.inserted&&w.lever))
        return "Coast above a 150 km low point to open the airlock";
    if(fixed)return "The array is already online";
    if(gas<.26)return "Low suit gas. Retry the flight to resupply.";
    if(mode==packed){
        const auto old=w.body;
        const auto kg=w.mass();
        const auto centre=w.design.height()-w.design.payloadLength()*.5;
        const auto& a=old.att;
        const auto ejected=Z*(centre-kg.centre.z);
        for(int i:{-1,1}){
            const auto arm=ejected+X*(1.1*i);
            const State piece{old.s.r+a.q.apply(arm),
                old.s.v+a.q.apply(a.rate.cross(arm)+X*(1.9*i))};
            w.debris.push_back({piece,a.q,a.rate+Y*(i*.17),shell,18.,centre,i<0?100:101,w.time()});
        }
        mode=opening;
        const auto shift=-ejected*(2*shell/w.mass().kg);
        w.body.s={old.s.r+a.q.apply(shift),old.s.v+a.q.apply(a.rate.cross(shift))};
    }
    mode=opening;
    force={};
    struck=false;
    timer=remaining=0;
    w.lever=w.bank=0;
    w.throttle=w.thrust=0.;
    w.inserted=w.assisted=true;
    return nullptr;
}

const char* Spacewalk::command(Workshop& w,std::string_view line){
    if(!outside()||mode==servicing)return "Wait for the airlock or repair";
    const auto s=local(w);
    if(line=="board"){
        if((s.r-home).length()>.15||s.v.length()>.065)return "Brake beside the airlock first";
        const auto carried=w.mass().kg;
        const auto total=carried+mass();
        w.body.s=w.body.s*(carried/total)+astronaut*(mass()/total);
        mode=boarding;
        timer=remaining=0;
        force={};
        tension=0;
        return nullptr;
    }
    if(line=="haul"){
        mode=hauling;
        remaining=0;
        return nullptr;
    }
    if(mode==hauling)return "Wait for retrieval";
    if(struck)return "Board to inspect the suit before going out again";
    if(line=="repair"){
        if(fixed)return "Already online";
        if((s.r-socket).length()>.18||s.v.length()>.065)return "Move close and brake at the panel";
        mode=servicing;
        timer=remaining=0;
        return nullptr;
    }
    if(line=="guide"||line=="grip"){
        if(gas<=0)return "Use the winch";
        mode=line=="guide"?guiding:holding;
        remaining=0;
        return nullptr;
    }
    if(line.starts_with("push ")){
        int x{},y{},z{},n{};
        std::istringstream in{std::string(line.substr(5))};
        in.imbue(std::locale::classic());
        if(!(in>>x>>y>>z>>n)||in.peek()!=std::char_traits<char>::eof()||x< -1||x>1||
           y< -1||y>1||z< -1||z>1||(!x&&!y&&!z)||n<1||n>20)
            return "Invalid suit pulse";
        if(gas<=0)return "Use the winch";
        pulse=Vec3{double(x),double(y),double(z)}.unit();
        remaining=n;
        mode=manual;
        return nullptr;
    }
    return "Finish the spacewalk before flying the rocket";
}

void Spacewalk::advance(Workshop& w,Rigid before){
    ++age;
    ++timer;
    const auto& ship=w.body;
    if(fixed){
        deployed=std::min(1.,deployed+dt/6.);
        const auto sun=solar(w.world()).direction;
        const auto r=ship.s.r;
        const auto shadow=r.dot(sun)<0&&r.cross(sun).length()<data::radius;
        // Sun-tracking wing, one drive around the carrier's X axis.
        const auto along=-ship.att.q.back(sun).y;
        watts=shadow?0.:860.*ease(deployed)*std::sqrt(std::max(0.,1.-along*along));
        energy+=watts*dt/3600.;
    }
    if(mode==inside)return;
    if(mode==boarding){
        if(timer>=160)mode=inside;
        return;
    }
    if(mode==opening){
        if(timer<220)return;
        mode=rail;
        timer=0;
        const auto kg=w.mass().kg;
        const auto offset=vehicle(home)+Z*datum(w);
        const auto arm=offset*(-mass()/(kg+mass()));
        w.body.s.r=w.body.s.r+ship.att.q.apply(arm);
        w.body.s.v=w.body.s.v+ship.att.q.apply(ship.att.rate.cross(arm));
    }
    const auto base=datum(w);
    const Mount mount{ship,base};
    if(mode==panel||mode==servicing||mode==rail){
        astronaut=mount.world({mode==rail?home:socket,{}});
        if(mode==servicing&&timer>=120){
            mode=panel;
            fixed=true;
        }
        force={};
        tension=0;
        return;
    }
    const auto s=Mount{before,base}.local(astronaut);
    const auto goal=mode==hauling||fixed?home:socket;
    const auto line=s.r-fairlead(s.r);
    const auto extension=line.length()-lineLimit;
    const auto separating=s.v.dot(line.unit());
    Vec3 pull{};
    if(extension>0)
        pull=-line.unit()*std::max(0.,1650*extension+770*separating);
    // Respect the gas impulse budget. The independent powered rail and
    // recovery reel can retrieve the suit even after a tank is exhausted.
    const auto kg=mass();
    force={};
    if(mode==manual&&remaining){
        --remaining;
        force=pulse*thrust;
    }
    if(mode==guiding||mode==holding||mode==hauling){
        auto target=mode==holding?Vec3{}:desired(s,goal);
        const auto demand=(target-s.v)*(kg*1.9);
        if(mode==hauling)pull=pull+cap(demand,74.);
        else force=cap(demand,thrust);
    }
    force=cap(force,gasSpeed*gas/dt);
    gas=std::max(0.,gas-force.length()*dt/gasSpeed);
    tension=pull.length();
    peakTension=std::max(tension,peakTension);
    const auto impulse=before.att.q.apply(vehicle(pull));
    const auto drive=before.att.q.apply(vehicle(force));
    const auto inertialMass=w.mass().kg;
    // The launch vehicle already advanced under gravity and drag. Apply
    // the other end of the line to its translational state.
    w.body.s.r=w.body.s.r-impulse*(.5*dt*dt/inertialMass);
    w.body.s.v=w.body.s.v-impulse*(dt/inertialMass);
    astronaut=rk4(astronaut,0.,dt,[&](State at,double d){
        const auto height=at.r.length()-data::radius;
        const auto v=at.v-spin.cross(at.r)-windAt(at.r,w.world()-dt+d,data::wind);
        const auto a=attraction(at.r,data::j2)+(impulse+drive+drag(atmosphere(height),v,.83))/
                     (kg+(mass()-kg)*d/dt);
        return State{at.v,a};
    });
    auto next=mount.local(astronaut);
    const auto normal=outward(next.r);
    const auto radius=next.r.dot(normal);
    const auto limit=next.r.y<1.3?2.58:stopRadius;
    if(radius<limit){
        const auto hitting=std::max(0.,-next.v.dot(normal));
        strike=std::max(strike,hitting);
        if(hitting>.38)struck=true;
        next.r=next.r+normal*(limit-radius);
        next.v=next.v+normal*(1.12*hitting);
        const auto corrected=mount.world(next);
        const auto fraction=mass()/(mass()+inertialMass);
        w.body.s.r=w.body.s.r+(astronaut.r-corrected.r)*fraction;
        w.body.s.v=w.body.s.v+(astronaut.v-corrected.v)*fraction;
        astronaut=mount.world(next);
    }
    if((gas<1.e-9||struck)&&mode!=hauling){mode=hauling;return;}
    if((mode==guiding||mode==hauling)&&(next.r-goal).length()<.018&&next.v.length()<.018){
        mode=mode==hauling||fixed?rail:panel;
        timer=remaining=0;
        astronaut=mount.world({mode==rail?home:socket,{}});
        force={};
        tension=0;
    }
}

void Spacewalk::snapshot(const Workshop& w,std::ostream& out) const {
    if(!active()){out<<"null";return;}
    constexpr const char* names[]={"packed","opening","rail","manual","holding","guiding",
                                   "panel","servicing","hauling","boarding","inside"};
    const auto s=local(w);
    const auto anchor=fairlead(s.r);
    const auto gap=(s.r-socket).length(),access=(s.r-home).length();
    out<<"{\"mode\":\""<<names[mode]<<"\",\"age\":"<<age*dt<<",\"timer\":"<<timer*dt
       <<",\"egress\":"<<egress()<<",\"work\":"<<work()<<",\"fixed\":"<<fixed
       <<",\"struck\":"<<struck<<",\"strike\":"<<strike<<",\"speed\":"<<s.v.length()
       <<",\"gap\":"<<gap<<",\"access\":"<<access<<",\"gas\":"<<gas
       <<",\"mass\":"<<mass()<<",\"span\":"<<(outside()?(s.r-anchor).length():0.)
       <<",\"limit\":"<<lineLimit<<",\"tension\":"<<tension<<",\"peakTension\":"<<peakTension
       <<",\"watts\":"<<watts<<",\"energy\":"<<energy<<",\"wing\":"<<ease(deployed);
    const auto field=[&](const char* name,Vec3 v){
        out<<",\""<<name<<"\":["<<v.x<<','<<v.y<<','<<v.z<<']';
    };
    field("home",home);
    field("panel",socket);
    field("anchor",anchor);
    field("p",s.r);
    field("v",s.v);
    field("force",force);
    out<<'}';
}
}
