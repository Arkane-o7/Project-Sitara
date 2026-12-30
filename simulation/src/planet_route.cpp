#include "sitara/workshop.hpp"
#include <ostream>

namespace sitara::works {
namespace {
constexpr double sunMu=1.32712440041279419e20,h=.05,unit=1.e-6;
const char* ready(const Workshop& w){
    if(w.departure>=0)return "Use a solo launch for this long expedition";
    if(w.design.payload!=0)return "Fit a survey probe for the Mars mission";
    if(w.expedition.active||w.voyage.active||w.twins.flying()||w.burn.running()||
       w.solids||(!w.inserted&&w.lever)||w.active+1!=w.fuel.size())return "Coast on the last stage before departure";
    const auto orbit=elements(w.body.s,data::mu,data::radius);
    if(!orbit.bound||orbit.periapsis<150000||orbit.apoapsis>950000)
        return "Park between 150 and 950 km to set up departure";
    if(w.world()>2*day)return "Depart in the first two days of the launch window";
    if(w.reserve()<4750)return "Leave at least 4750 m/s in your upper stage";
    return nullptr;
}
void arm(Workshop& w,int delay,Vec3 delta){
    w.burn={Burn::turning,delta,w.tick+20*delay};
    w.burn.planetary=w.burn.injection=true;
    w.bank=w.lever=0;
    w.throttle=w.thrust=0;
    w.inserted=w.assisted=true;
}

struct Departure{Vec3 outward,inbound;};
// Short, prograde, zero-revolution Lambert solution. Seed only. Earth
// escape, sustained thrust, the spring impulse and all coasts are integrated.
Departure lambert(double t,double arrival){
    const State a=planetEarth(t),b=planetMars(arrival);
    const double r=a.r.length(),s=b.r.length();
    const double A=std::sqrt(r*s+a.r.dot(b.r));
    double lo=.01,hi=5.9,arc=0;
    for(int i=0;i<54;++i){
        const double x=(hi+lo)*.5;
        const double c=(1-scalar::cos(x))/(x*x),k=(x-scalar::sin(x))/(x*x*x);
        arc=r+s+A*(x*x*k-1)/std::sqrt(c);
        const double dt=((arc/c)*std::sqrt(arc/c)*k+A*std::sqrt(arc))/std::sqrt(sunMu);
        if(dt<arrival-t)lo=x;else hi=x;
    }
    const double g=A*std::sqrt(arc/sunMu);
    return {(b.r-a.r*(1-arc/r))/g-a.v,(b.r*(1-arc/s)-a.r)/g-b.v};
}
State leg(State x,double start,double stop){
    double t=start;
    while(t<stop){
        const double step=std::min(stop-t,solarSpan(x,t)*h);
        x=solarStep(x,t,step);
        t+=step;
    }
    return x;
}
struct Target {
    double t,rp;
    Vec3 offset;
    Vec3 error(const Workshop& test,double before) const {
        const double gate=t-before;
        const auto x=leg(test.expedition.anchor,test.start+test.expedition.anchorTick*h,gate);
        const auto m=planetMars(gate);
        const auto v=x.v-m.v,r=x.r-m.r;
        const auto direction=v.unit();
        // Find the inbound conic radius this far before periapsis.
        const double energy=std::max(1.e6,v.dot(v)-2*marsMu/std::max(marsRadius,r.length()));
        const double scale=marsMu/energy,e=1+rp/scale;
        const double mean=before*std::sqrt(energy)/scale;
        double a=0,b=13;
        for(int k=0;k<40;k++){
            const double u=.5*(a+b);
            const double v0=scalar::exp(u);
            if(e*(v0-1/v0)*.5-u<mean)a=u;else b=u;
        }
        const double y=scalar::exp((a+b)*.5);
        const double distance=scale*(e*(y+1/y)*.5-1);
        const double transverse=rp*std::sqrt((energy+2*marsMu/rp)/v.dot(v));
        const auto aim=(offset-direction*offset.dot(direction)).unit();
        return r+direction*std::sqrt(std::max(0.,distance*distance-transverse*transverse))-aim*transverse;
    }
};

void closestPass(const Workshop& cut,double arrival,PlanetRoute& result){
    const int start=cut.tick;
    int elapsed=0,last=-20000000;
    auto s=cut.expedition.anchor;
    const auto at=[&](int ticks){return cut.start+(start+ticks)*h;};
    const int span=int((arrival+8*day-cut.world())/h);
    result.earth=planetEarth(cut.world()).r;
    const auto sample=[&](){
        result.points.push_back(s.r);
        result.earthTrack.push_back(planetEarth(at(elapsed)).r);
        result.marsTrack.push_back(planetMars(at(elapsed)).r);
    };
    auto local=s+planetMars(at(0))*-1.;
    while(elapsed<span){
        const auto t=at(elapsed);
        if(elapsed-last>=3*86400*20){
            sample();
            last=elapsed;
        }
        int n=std::min(solarSpan(s,t),span-elapsed);
        auto next=solarStep(s,t,n*h);
        auto after=next+planetMars(at(elapsed+n))*-1.;
        const auto crossed=[&](State a){
            return a.r.dot(a.v)>=0||a.r.length()<=marsRadius+125000.;
        };
        const bool found=t>arrival-20*day&&!crossed(local)&&crossed(after);
        if(found){
            int low=0,high=n;
            while(high>low+1){
                const int mid=(low+high)/2;
                if(crossed(solarStep(s,t,mid*h)+planetMars(at(elapsed+mid))*-1.))high=mid;
                else low=mid;
            }
            n=high;
            next=solarStep(s,t,n*h);
            after=next+planetMars(at(elapsed+n))*-1.;
        }
        elapsed+=n;
        s=next;
        local=after;
        if(found)break;
    }
    sample();
    result.ticks=elapsed;
    result.height=local.r.length()-marsRadius;
    result.speed=local.v.length();
    result.mars=planetMars(at(elapsed)).r;
    result.craft=s.r;
    result.infinity=std::sqrt(std::max(0.,local.v.dot(local.v)-2*marsMu/local.r.length()));
    const double r=local.r.length();
    const double goal=std::sqrt(marsMu*(2/r-2/(r+marsRadius+70.e6)));
    result.brake=std::max(0.,result.speed-goal+65.);
    const double duration=-(probeDry+cut.expedition.propellant)*probeVe*scalar::expm1(-result.brake/probeVe)/probeThrust;
    result.brakeAt=elapsed-int(std::round((60+.54*duration)*20));
}
void vec(std::ostream& o,Vec3 p){o<<'['<<p.x<<','<<p.y<<','<<p.z<<']';}
}
const char* leaveEarth(Workshop& w,int delay,long long a,long long b,long long c){
    if(const auto error=ready(w))return error;
    const Vec3 delta{a*unit,b*unit,c*unit};
    if(delay<30||delay>7200||delta.x<3700||std::abs(delta.y)>2400||std::abs(delta.z)>5200)
        return "Check your departure time and burn vector";
    if(delta.length()>w.reserve())return "Not enough fuel to depart on that course";
    arm(w,delay,delta);
    return nullptr;
}

const char* plotMars(const Workshop& w,int days,int altitude,int along,int vertical,PlanetRoute& plan,Workshop& preview){
    if(auto error=ready(w))return error;
    if(days<230||days>294||altitude<180||altitude>6000||along< -250||along>250||vertical< -2500||vertical>2500)
        return "Use 230 to 294 days and a pass between 180 and 6000 km";
    const double now=w.world(),arrival=now+days*day;
    const auto path=lambert(now,arrival);
    const auto s=w.body.s;
    const auto orbit=elements(s,data::mu,data::radius);
    const auto axis=s.r.cross(s.v).unit();
    const auto S=path.outward.unit();
    const double r=data::radius+(orbit.periapsis+orbit.apoapsis)*.5;
    const double e=1+r*path.outward.dot(path.outward)/data::mu;
    const auto projected=S-axis*S.dot(axis);
    if(e*projected.length()<1.01)return "Choose a different departure plane";
    const auto peri=Quaternion::about(axis,-scalar::acos(-1./(e*projected.length()))).apply(projected.unit());
    const auto v=(S+peri/e).unit()*std::sqrt(2*data::mu/r+path.outward.dot(path.outward));
    const auto alongAxis=axis.cross(peri);
    Vec3 guess{v.dot(alongAxis)-std::sqrt(data::mu/r),0,v.dot(axis)};
    const auto stage=w.design.stages[w.active];
    const double burn=-w.mass().kg*scalar::expm1(-guess.length()/stage.exhaust(0))/stage.rate();
    double theta=scalar::atan2(axis.dot(s.r.cross(peri)),s.r.dot(peri));
    if(theta<0)theta+=tau;
    int delay=int(std::round(theta*orbit.period/tau-burn*.55));
    if(delay<180)delay+=int(std::round(orbit.period));
    if(delay>7200)return "Try a lower parking orbit";
    if(guess.length()>w.reserve()+40)return "More fuel or a better launch window is needed";
    auto wait=w;
    wait.lever=wait.bank=0;
    wait.assisted=wait.inserted=true;
    wait.thrust=wait.throttle=0;
    wait.pass((delay-30)*20);
    const auto inbound=path.inbound.unit();
    const auto sun=-planetMars(arrival).r.unit();
    const Target target{arrival,marsRadius+1000.*altitude,(sun-inbound*inbound.dot(sun)).unit()};
    const auto run=[&](Vec3 dv,Workshop& result){
        if(dv.length()>w.reserve())return false;
        result=wait;
        arm(result,30,dv);
        result.throughBurn();
        return result.expedition.active;
    };
    double gate=3.*day;
    bool solved=false;
    for(int i=0;i<15;i++){
        Workshop test;
        if(!run(guess,test))return "Insufficient fuel for this departure plane";
        const auto d=target.error(test,gate);
        if(d.length()<(gate>day?60000.:45.)){
            if(gate>day){gate=.38*day;continue;}
            solved=true;
            break;
        }
        const double da=d.length()>1.e8?.1:.001,db=da*4,dc=da*2;
        if(!run(guess+X*da,test))break;
        const auto a=(target.error(test,gate)-d)/da;
        if(!run(guess+Y*db,test))break;
        const auto b=(target.error(test,gate)-d)/db;
        if(!run(guess+Z*dc,test))break;
        const auto c=(target.error(test,gate)-d)/dc;
        const double det=a.dot(b.cross(c));
        if(!std::isfinite(det)||std::abs(det)<.01)break;
        const Vec3 change{d.dot(b.cross(c)),d.dot(c.cross(a)),d.dot(a.cross(b))};
        const Vec3 correction=change/det;
        if(!std::isfinite(correction.length()))break;
        guess=guess-correction*std::min(1.,800./std::max(1.,correction.length()));
    }
    if(!solved)return "This plane misses the window. Try a later flight or change the crossing time.";
    plan.intercept=w.tick+days*86400*20;
    plan.delay=delay;
    plan.forward=std::llround(guess.x/unit)+along*1000LL;
    plan.up=std::llround(guess.y/unit)+vertical*1000LL;
    plan.normal=std::llround(guess.z/unit);
    auto check=w;
    if(auto why=leaveEarth(check,delay,plan.forward,plan.up,plan.normal))return why;
    if(!run(check.burn.request,preview))return "Check the transfer fuel";
    preview.burn.target=w.tick+delay*20;
    closestPass(preview,arrival,plan);
    return nullptr;
}
namespace {
constexpr int ticksPerDay=86400*20;
const char* trimWindow(const Workshop& w){
    if(!w.expedition.active||w.burn.running()||w.expedition.captured)
        return "Correct a probe coasting toward Mars";
    if(w.tick-w.expedition.release<ticksPerDay)return "Wait a day after release";
    if(w.world()>418*day)return "Too close to the end of the planetary tables";
    const auto delta=w.body.s+planetEarth(w.world())+planetMars(w.world())*-1.;
    if(delta.r.length()<5.e8||delta.r.dot(delta.v)>=0)return "Correct before the final Mars approach";
    return nullptr;
}
// Hand the controller a fixed inertial vector. The correction jets rotate
// with the probe. Flight dynamics still apply during the slew and firing.
void trimCommand(Workshop& w,Vec3 dv){
    auto& e=w.expedition;
    e.initial=w.body.att.q;
    e.anchor=w.body.s+planetEarth(w.world());
    e.anchorTick=w.tick;
    w.burn={Burn::turning,dv,w.tick+1200};
    w.burn.planetary=w.burn.correction=true;
}
}
const char* redirect(Workshop& w,long long a,long long b,long long c){
    if(auto error=trimWindow(w))return error;
    const Vec3 delta{a*unit,b*unit,c*unit};
    const double speed=delta.length();
    if(speed<.001)return "Below the 1 mm/s minimum correction";
    if(speed>20||speed>w.reserve())return "Correction must fit the tank and stay below 20 m/s";
    trimCommand(w,delta);
    return nullptr;
}
const char* refineMars(const Workshop& w,int intercept,int altitude,int angle,int along,int up,
                       PlanetRoute& plan,Workshop& preview){
    if(auto error=trimWindow(w))return error;
    if(intercept<w.tick+2*ticksPerDay||intercept>calendarEnd-w.start*20-8*ticksPerDay)
        return "Choose an encounter at least two days away";
    if(altitude<180||altitude>6000||angle< -180||angle>180||along< -250||along>250||up< -2500||up>2500)
        return "Check pass height, angle and fine adjustments";
    const double arrival=w.start+intercept*h;
    const double gate=.38*day;
    const auto origin=w.body.s+planetEarth(w.world());
    const auto inbound=leg(origin,w.world(),arrival-gate);
    const auto relative=inbound+planetMars(arrival-gate)*-1.;
    const auto arrivalAxis=relative.v.unit();
    const auto sunlight=-planetMars(arrival).r.unit();
    const auto side=(sunlight-arrivalAxis*arrivalAxis.dot(sunlight)).unit();
    const Target target{arrival,marsRadius+1000.*altitude,Quaternion::about(arrivalAxis,angle*rad).apply(side)};
    const auto cost=[&](Vec3 dv){
        auto test=w;
        // Rebase on the current state even for zero velocity change.
        test.expedition.anchor=origin;
        test.expedition.anchorTick=w.tick;
        if(dv.length()>1.e-8){
            trimCommand(test,dv);
            test.throughBurn();
        }
        return target.error(test,gate);
    };
    Vec3 guess{};
    bool solved=false;
    // Solve for the three components with the actual finite burns. There
    // is no addition to the live spacecraft velocity when changing aim.
    for(int k=0;k<10;k++){
        const auto d=cost(guess);
        if(d.length()<40.){solved=true;break;}
        const double shift=.0002;
        const auto a=(cost(guess+X*shift)-d)/shift;
        const auto b=(cost(guess+Y*shift)-d)/shift;
        const auto c=(cost(guess+Z*shift)-d)/shift;
        const double det=a.dot(b.cross(c));
        if(!std::isfinite(det)||std::abs(det)<1.)break;
        const Vec3 v{d.dot(b.cross(c)),d.dot(c.cross(a)),d.dot(a.cross(b))};
        guess=guess-v/det;
        if(!std::isfinite(guess.length())||guess.length()>20||guess.length()+shift>w.reserve())break;
    }
    if(!solved)return "Too far off course. Try a closer target or a smaller angle.";
    const auto outward=origin.r.unit();
    const auto direction=(origin.v-outward*origin.v.dot(outward)).unit();
    const auto trim=guess+direction*(along*.001)+outward*(up*.001);
    plan.corrected=true;
    plan.clockAngle=angle;
    plan.intercept=intercept;
    plan.delay=60;
    plan.forward=std::llround(trim.x/unit);
    plan.up=std::llround(trim.y/unit);
    plan.normal=std::llround(trim.z/unit);
    preview=w;
    if(const auto why=redirect(preview,plan.forward,plan.up,plan.normal))return why;
    preview.throughBurn();
    if(preview.burn.mode!=Burn::complete)return "The probe cannot finish the correction";
    closestPass(preview,arrival,plan);
    return nullptr;
}
const char* afterCutoff(const Workshop& w,int intercept,PlanetRoute& route){
    if(!w.expedition.active||!w.burn.correction||w.burn.mode!=Burn::cancelled||w.tick!=w.burn.finish||
       intercept<w.tick+ticksPerDay||intercept>calendarEnd-w.start*20-8*ticksPerDay)
        return "Forecast immediately after stopping a course correction";
    route.corrected=true;
    route.intercept=intercept;
    // Keep the command for the journal. This projection begins at actual
    // engine cutoff, including all propellant spent before cancellation.
    route.forward=std::llround(w.burn.request.x/unit);
    route.up=std::llround(w.burn.request.y/unit);
    route.normal=std::llround(w.burn.request.z/unit);
    closestPass(w,w.start+intercept*h,route);
    return nullptr;
}
void PlanetRoute::snapshot(std::ostream& o) const{
    o<<"{\"corrected\":"<<corrected<<",\"intercept\":"<<intercept<<",\"clockAngle\":"<<clockAngle
     <<",\"command\":\"";
    if(corrected)o<<"redirect ";
    else o<<"outbound "<<delay<<' ';
    o<<forward<<' '<<up<<' '<<normal
     <<"\",\"delay\":"<<delay<<",\"forward\":"<<forward*unit<<",\"up\":"<<up*unit
     <<",\"normal\":"<<normal*unit<<",\"ticks\":"<<ticks<<",\"seconds\":"<<ticks*h
     <<",\"brakeAt\":"<<brakeAt<<",\"height\":"<<height<<",\"speed\":"<<speed
     <<",\"infinity\":"<<infinity<<",\"brake\":"<<brake<<",\"earth\":";
    vec(o,earth);o<<",\"mars\":";vec(o,mars);o<<",\"position\":";vec(o,craft);
    const auto line=[&](const char* label,const std::vector<Vec3>& trace){
        o<<",\""<<label<<"\":[";
        for(unsigned i=0;i<trace.size();++i){if(i)o<<',';vec(o,trace[i]);}
        o<<']';
    };
    line("points",points);
    line("earthTrack",earthTrack);
    line("marsTrack",marsTrack);
    o<<'}';
}
}
