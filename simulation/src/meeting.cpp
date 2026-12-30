#include "sitara/workshop.hpp"
#include <array>
#include <ostream>

namespace sitara::works {
namespace {
constexpr int turnTicks=2400;
constexpr int settleTicks=3600;

// Inertial reference ahead of the chaser. Match the rotation of the
// target's local frame, not a zero velocity difference in inertial space.
Vec3 forward(State s){return s.r.cross(s.v).unit().cross(s.r.unit());}
State behind(State s,double gap){
    const auto arm=forward(s)*(-gap);
    const auto rotation=s.r.cross(s.v)/s.r.dot(s.r);
    return {s.r+arm,s.v+rotation.cross(arm)};
}
Vec3 components(State s,Vec3 delta){
    return {delta.dot(forward(s)),delta.dot(s.r.unit()),delta.dot(s.r.cross(s.v).unit())};
}
bool eligible(const Workshop& w){
    if(!w.launched||w.done()||(!w.inserted&&w.lever!=0)||w.solids||w.landing.active()||
       w.capsule.active()||w.twins.flying()||w.expedition.active||w.voyage.active||w.lab.occupied()||
       w.busLink||w.watch.chaser||w.meeting.running()||w.burn.running()||w.active+1!=w.fuel.size())return false;
    const auto el=elements(w.body.s,data::mu,data::radius);
    return el.bound&&el.periapsis>=150000&&el.apoapsis<=950000;
}

// Long-way zero-revolution seed. Only the shooting method below decides
// whether these velocities are achievable by the actual vehicle.
bool initial(State from,State to,double duration,Vec3& first,Vec3& second){
    const double r=from.r.length(),s=to.r.length();
    const auto cross=from.r.cross(to.r);
    if(cross.dot(from.r.cross(from.v))>=0||cross.length()<.08*r*s)return false;
    const double A=-std::sqrt(std::max(0.,r*s+from.r.dot(to.r)));
    double lo=.01,hi=tau-.01,arc=0;
    for(int i=0;i<54;++i){
        const double x=(lo+hi)*.5;
        const double C=(1-scalar::cos(x))/(x*x),S=(x-scalar::sin(x))/(x*x*x);
        arc=r+s+A*(x*x*S-1)/std::sqrt(C);
        if(!(arc>0))return false;
        const double dt=((arc/C)*std::sqrt(arc/C)*S+A*std::sqrt(arc))/std::sqrt(data::mu);
        if(dt<duration)lo=x;else hi=x;
    }
    const double g=A*std::sqrt(arc/data::mu);
    if(std::abs(g)<.01)return false;
    const auto incoming=(to.r*(1-arc/s)-from.r)/g;
    first=components(from,(to.r-from.r*(1-arc/r))/g-from.v);
    second=components({to.r,incoming},to.v-incoming);
    return std::isfinite(first.length()+second.length());
}

using Six=std::array<double,6>;
Six difference(State a,State b){
    const auto p=a.r-b.r,v=a.v-b.v;
    return {p.x,p.y,p.z,v.x,v.y,v.z};
}
double norm(const Six& d,int i){return Vec3{d[i],d[i+1],d[i+2]}.length();}
bool eliminate(std::array<Six,6> jac,Six& rhs){
    for(int j=0;j<6;++j){
        int row=j;
        for(int i=j+1;i<6;++i)if(std::abs(jac[i][j])>std::abs(jac[row][j]))row=i;
        if(!(std::abs(jac[row][j])>1e-10))return false;
        std::swap(jac[j],jac[row]);
        std::swap(rhs[j],rhs[row]);
        const auto k=jac[j][j];
        for(int n=j;n<6;++n)jac[j][n]/=k;
        rhs[j]/=k;
        for(int i=0;i<6;++i)if(i!=j){
            const double a=jac[i][j];
            for(int n=j;n<6;++n)jac[i][n]-=a*jac[j][n];
            rhs[i]-=a*rhs[j];
        }
    }
    return true;
}
Vec3 take(const Six& d,int i){return {d[i],d[i+1],d[i+2]};}

const char* correct(const Workshop& ship,State desired,Meeting& command){
    // Only the first three columns of the Jacobian require a new transfer.
    // The terminal manoeuvre starts from the exact same pre-turn state for
    // the other three. All derivatives include gimbal response and mass loss.
    const int turn=command.brake-turnTicks;
    const auto depart=[&](Workshop& w,Vec3 v){
        w=ship;
        w.armBurn((command.departure-ship.tick)/20,v);
        w.pass(turn-ship.tick);
        return !w.done()&&w.burn.mode==Burn::complete;
    };
    const auto match=[&](Workshop& w,Vec3 v){
        if(v.length()>w.reserve())return false;
        w.armBurn(turnTicks/20,v);
        w.pass(command.arrival-turn);
        return !w.done()&&w.burn.mode==Burn::complete;
    };
    for(int iteration=0;iteration<9;++iteration){
        if(!(command.first.length()+command.second.length()<ship.reserve()-.1))
            return "Not enough final stage propellant for both burns";
        Workshop coast;
        if(!depart(coast,command.first))return "Departure misses a safe arc. Change the coast time";
        Workshop reached=coast;
        if(!match(reached,command.second))return "Matching burn fails. Change the coast time or add thrust";
        const auto error=difference(desired,reached.body.s);
        if(norm(error,0)<.25&&norm(error,3)<.001){
            command.coast=coast.burn.finish;
            command.match=reached.burn.finish;
            return nullptr;
        }
        std::array<Six,6> matrix{};
        for(int j=0;j<6;++j){
            const double epsilon=iteration<2?.02:.002;
            const auto d=(j%3==0?X:j%3==1?Y:Z)*epsilon;
            Workshop perturbed;
            if(j<3){
                if(!depart(perturbed,command.first+d))return "No margin on the departure arc";
            }else perturbed=coast;
            if(!match(perturbed,j<3?command.second:command.second+d))return "No margin for braking";
            const auto derivative=difference(perturbed.body.s,reached.body.s);
            for(int i=0;i<6;++i)matrix[i][j]=derivative[i]/epsilon;
        }
        auto change=error;
        if(!eliminate(matrix,change)||!(norm(change,0)+norm(change,3)<2200.))
            return "Unstable rendezvous solution. Change departure or coast time";
        command.first=command.first+take(change,0);
        command.second=command.second+take(change,3);
    }
    return "Cannot match both position and speed. Adjust the coast time";
}
void write(std::ostream& out,Vec3 v){out<<'['<<v.x<<','<<v.y<<','<<v.z<<']';}
void curve(std::ostream& out,const std::vector<Vec3>& points){
    out<<'[';
    for(unsigned i=0;i<points.size();++i){if(i)out<<',';write(out,points[i]);}
    out<<']';
}
}

void Meeting::start(Workshop& w){
    mode=depart;
    w.armBurn((departure-w.tick)/20,first);
}

void Meeting::update(Workshop& w){
    if(w.done()||w.burn.mode==Burn::stopped){mode=failed;return;}
    if(mode==depart&&w.burn.mode==Burn::complete)mode=drift;
    if(mode==drift&&w.tick==brake-turnTicks){
        mode=braking;
        w.armBurn(turnTicks/20,second);
    }
    if(mode==braking&&w.burn.mode==Burn::complete)mode=settling;
    if(w.tick>=arrival){
        mode=mode==settling?complete:failed;
        endpoint=w.body.s;
    }
}

void Meeting::assess(State reference){
    const auto error=difference(behind(reference,gap),endpoint);
    miss=norm(error,0);
    mismatch=norm(error,3);
    matched=miss<5. && mismatch<.05;
}

int Meeting::next(int tick) const {
    for(int event:{departure,coast,coast+(brake-coast)/2,brake-turnTicks,brake,match,arrival})
        if(event>tick)return event;
    return tick+1;
}

void Meeting::fields(std::ostream& out) const {
    out<<"\"target\":"<<target<<",\"gap\":"<<gap<<",\"departure\":"<<departure
       <<",\"coast\":"<<coast<<",\"brake\":"<<brake<<",\"match\":"<<match
       <<",\"arrival\":"<<arrival<<",\"first\":";
    write(out,first);out<<",\"second\":";write(out,second);
    out<<",\"cost\":"<<first.length()+second.length();
}
void Meeting::snapshot(std::ostream& out) const {
    constexpr const char* names[]={"idle","depart","drift","brake","settle","complete","cancelled","failed"};
    out<<"{\"mode\":\""<<names[mode]<<"\",";
    fields(out);
    if(mode==complete)
        out<<",\"miss\":"<<miss<<",\"mismatch\":"<<mismatch<<",\"matched\":"<<matched;
    out<<'}';
}
void MeetingPath::snapshot(std::ostream& out) const {
    out<<'{';plan.fields(out);
    out<<",\"miss\":"<<miss<<",\"mismatch\":"<<mismatch<<",\"reserve\":"<<reserve
       <<",\"minHeight\":"<<minHeight<<",\"closest\":"<<closest<<",\"arc\":";
    curve(out,arc);
    out<<",\"reference\":";
    curve(out,reference);
    out<<'}';
}

const char* intercept(const Workshop& chaser,const Workshop& target,
                      int id,int delay,int trim,int gap,MeetingPath& result){
    if(delay<60||delay>3600||trim< -300||trim>300||gap<225||gap>20000)
        return "Wait 60 to 3600 s, adjust by up to 300 s and aim 225 to 20000 m behind";
    if(!eligible(chaser)||!eligible(target))return "Both final stages must coast in orbits between 150 and 950 km";
    if(chaser.reserve()<100.)return "Too little final stage fuel to depart";
    if(chaser.tick>1999500000||target.tick>1999500000)return "Programme time limit reached";
    const auto& a=chaser.body.s;
    const auto& b=target.body.s;
    if((a.r-b.r).length()<25000)return "Already in the vicinity. Check relative motion";
    if(a.r.cross(a.v).unit().dot(b.r.cross(b.v).unit())<.96)return "Orbit planes too far apart for this planner";
    // Aim for the long prograde arc. The target gains a turn on the slower
    // chaser. The player's time trim changes the transfer and fuel budget.
    const auto phase=scalar::atan2(b.r.dot(forward(a)),b.r.dot(a.r.unit()));
    const double period=elements(b,data::mu,data::radius).period;
    double turns=.875-phase/tau;
    if(turns<.08)turns+=1;
    if(turns>1.08)turns-=1;
    const int duration=int(std::round((1.+turns)*period))+trim;
    const int leg=20*(delay+duration);
    auto& plan=result.plan;
    plan.target=id;
    plan.gap=gap;
    plan.departure=chaser.tick+delay*20;
    plan.brake=chaser.tick+leg;
    plan.arrival=plan.brake+settleTicks;
    Workshop upper=chaser,station=target;
    upper.pass(delay*20+1000);
    station.pass(leg+800);
    if(station.done()||upper.done()||!initial(upper.body.s,behind(station.body.s,gap),
                                             duration-10.,plan.first,plan.second))
        return "No long arc in this window. Try a shorter coast";
    station.pass(settleTicks-800);
    if(station.done())return "Target is leaving orbit";
    const auto desired=behind(station.body.s,gap);
    if(const auto error=correct(chaser,desired,plan))return error;
    // Re-run the approved commands in both complete vehicles before
    // returning a forecast. These samples are exclusively for the map.
    upper=chaser;
    station=target;
    upper.meeting=plan;
    upper.meeting.start(upper);
    result.minHeight=upper.altitude();
    result.closest=(a.r-b.r).length();
    constexpr int count=140;
    for(int i=0;i<=count;++i){
        const int step=chaser.tick+(leg+settleTicks)*i/count-upper.tick;
        for(int j=0;j<step;++j){
            upper.advance();
            station.advance();
            if(upper.done()||station.done())return "Meeting trajectory did not survive";
            result.minHeight=std::min(result.minHeight,upper.altitude());
            result.closest=std::min(result.closest,(upper.body.s.r-station.body.s.r).length());
            if(result.closest<200.)return "Unsafe flyby. Increase the gap or change the coast time";
        }
        result.arc.push_back(upper.body.s.r);
        result.reference.push_back(station.body.s.r);
    }
    result.reserve=upper.reserve();
    const auto error=difference(desired,upper.body.s);
    result.miss=norm(error,0);
    result.mismatch=norm(error,3);
    if(!(result.minHeight>=150000&&result.miss<1.&&result.mismatch<.005&&upper.meeting.mode==Meeting::complete))
        return "Transfer fails the final position, speed or altitude check";
    return nullptr;
}
}
