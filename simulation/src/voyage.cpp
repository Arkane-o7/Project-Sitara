#include "sitara/workshop.hpp"
#include "sitara/lunar.hpp"
#include <ostream>

namespace sitara::works {
namespace {
constexpr double solarMu=1.32712440041279419e20;
constexpr double au=149597870700.;
constexpr double spacing=10800.;
#include "moon_track.inc"
constexpr int count=std::size(positions);
static_assert(count==32*8+1);
struct Sky {State moon,sun;};
State sunlight(double t){
    const auto s=[](double w){auto ray=solar(w);return ray.direction*(ray.distanceAU*au);};
    return {s(t),(s(t+2)-s(t-2))*.25};
}
Sky sample(double t){
    const auto m=[](double w){return lunar(w).centre;};
    return {{m(t),(m(t+2)-m(t-2))*.25},sunlight(t)};
}
// X05 geometric lunar state in the fixed epoch axes. Use the separate
// P60/P61 apparent direction only to blend out of the dated window.
Sky ephemeris(double t){
    static const auto grid=[]{
        std::array<Sky,count> bank;
        for(int i=0;i<count;++i)bank[i]={positions[i],sunlight(i*spacing)};
        return bank;
    }();
    if(t<0||t>=(count-1)*spacing)return sample(t);
    const int i=int(t/spacing);
    const double u=t/spacing-i;
    const auto interp=[&](const State& a,const State& b){
        const Vec3 delta=b.r-a.r;
        const auto p=delta*3-(a.v*2+b.v)*spacing;
        const auto q=(a.v+b.v)*spacing-delta*2;
        return State{a.r+(a.v*spacing+(p+q*u)*u)*u,a.v+(p*2+q*(3*u))*(u/spacing)};
    };
    auto m=interp(grid[i].moon,grid[i+1].moon);
    if(t>31*day){
        const auto other=sample(t).moon;
        const auto part=(t-31*day)/day;
        const auto blend=part*part*(3.-2.*part);
        const auto rate=6*part*(1-part)/day;
        m={m.r+(other.r-m.r)*blend,m.v+(other.v-m.v)*blend+(other.r-m.r)*rate};
    }
    return {m,interp(grid[i].sun,grid[i+1].sun)};
}
State relative(State s,double world){
    const auto m=ephemeris(world).moon;
    return {s.r-m.r,s.v-m.v};
}
State propagate(State s,double t,int ticks){
    return rk4(s,t,ticks*.05,[&](State x,double w){
        return State{x.v,attraction(x.r,data::j2)+tides(x.r,w)};
    });
}
// Fixed step families chosen by local dynamical time. At a closest
// approach, resolve the turn down to one 50 ms simulation tick.
int interval(State s,State rel){
    const auto e=s.r.length(),m=rel.r.length();
    int n=e<9.e6||m<3.e6?100:e<18.e6||m<7.e6?400:e<55.e6||m<18.e6?1200:4800;
    if(m<80.e6){
        const double closing=-rel.r.dot(rel.v);
        const double rate=rel.v.dot(rel.v)-moonMu/m;
        if(closing>0&&rate>1)n=std::min(n,std::max(1,int(std::min(4800.,closing/rate*15))));
    }
    return n;
}

// X05 six-hour pole position angle east of celestial north, apparent
// libration, east-positive longitudes. The texture faces +X at longitude
// zero. North is +Y, increasing longitude points toward -Z.
Quaternion surface(Vec3 position,double t){
    const double u=std::clamp(t/(6*3600.),0.,128.);
    const int i=std::min(127,int(u));
    auto obs=(subEarth[i]+(subEarth[i+1]-subEarth[i])*(u-i))*rad;
    const auto sight=position.unit();
    const auto east=Z.cross(sight).unit(),north=sight.cross(east);
    const auto pole=(north*scalar::cos(obs.z)+east*scalar::sin(obs.z))*scalar::cos(obs.y)
                    -sight*scalar::sin(obs.y);
    const auto nearSide=(pole*sight.dot(pole)-sight).unit();
    const auto prime=Quaternion::about(pole,-obs.x).apply(nearSide);
    return Basis{prime,pole,prime.cross(pole)}.rotation();
}
void vec(std::ostream& o,Vec3 v){o<<'['<<v.x<<','<<v.y<<','<<v.z<<']';}
}
State moonAt(double t){return ephemeris(t).moon;}
Quaternion lunarFrame(double t){return surface(moonAt(t).r,t);}
Vec3 tides(Vec3 r,double t){
    const auto sky=ephemeris(t);
    const auto m=sky.moon.r,s=sky.sun.r;
    return gravity(r-m,moonMu)-gravity(-m,moonMu)+gravity(r-s,solarMu)-gravity(-s,solarMu);
}

void Voyage::begin(const Workshop& w){
    active=true;
    hold=w.body.att;
    drifting.clear();
    for(const auto& part:w.debris)drifting.push_back({part,w.tick});
    highest=w.peak;
    epoch=anchorTick=w.tick;
    anchor=w.body.s;
    const auto rel=relative(anchor,w.world());
    const auto orbit=elements(rel,moonMu,moonRadius);
    captured=rel.r.length()<60.e6&&orbit.bound&&orbit.periapsis>0;
    if(!closestTick||rel.r.length()-moonRadius<closest){
        closestTick=w.tick;
        closest=rel.r.length()-moonRadius;
    }
}
void Voyage::advance(Workshop& w,int steps){
    const int stop=w.tick+steps;
    const auto time=[&](int tick){
        return w.departure<0?w.start+tick*.05:(w.departure+tick)*.05;
    };
    while(anchorTick<stop){
        const double t=time(anchorTick);
        const auto rel=relative(anchor,t);
        const int block=interval(anchor,rel);
        int n=std::min(block,stop-anchorTick);
        auto next=propagate(anchor,t,n);
        auto height=[&](State s,int delta){
            return relative(s,time(anchorTick+delta)).r.length()-moonRadius;
        };
        if(height(next,n)<=0||next.r.length()<=data::radius){
            int lo=0,hi=n;
            while(hi>lo+1){
                const int mid=(lo+hi)/2;
                const auto at=propagate(anchor,t,mid);
                if(height(at,mid)>0&&at.r.length()>data::radius)lo=mid;
                else hi=mid;
            }
            n=hi;
            next=propagate(anchor,t,n);
            w.impact=true;
            lunarImpact=height(next,n)<=0;
        }
        w.body.s=next;
        w.tick=anchorTick+n;
        if(n<block&&!w.impact)break;
        const double h=height(next,n);
        if(h<closest){closest=h;closestTick=w.tick;}
        anchor=next;
        anchorTick=w.tick;
        highest=std::max(highest,w.altitude());
        if(w.impact)break;
    }
    // A dropped Earth stage still has a short period when the player
    // is days away. Do not use the distant spacecraft's step length.
    w.debris.clear();
    for(auto& track:drifting){
        auto part=track.part;
        while(track.tick<w.tick&&part.s.r.length()>data::radius){
            const auto t=time(track.tick);
            const double height=part.s.r.length()-data::radius;
            const int block=height<120000.?1:height<150000.?20:100;
            const int n=std::min(block,w.tick-track.tick);
            const double span=n*.05;
            part.s=rk4(part.s,t,span,[&](State x,double at){
                auto force=attraction(x.r,data::j2)+tides(x.r,at);
                const auto h=x.r.length()-data::radius;
                if(h<1000000){
                    const auto air=x.v-spin.cross(x.r)-windAt(x.r,at,data::wind);
                    force=force+drag(atmosphere(h),air,part.areaCd)/part.kg;
                }
                return State{x.v,force};
            });
            const auto speed=part.rate.length();
            if(speed>0)part.q=(part.q*Quaternion::about(part.rate/speed,speed*span)).unit();
            if(n<block)break;
            track.part=part;
            track.tick+=n;
        }
        if(part.s.r.length()>data::radius)w.debris.push_back(part);
    }
    // The workshop damps the residual angular velocity while holding an
    // inertial coast attitude. Integrate that exponential from cutoff.
    const double spinRate=hold.rate.length();
    const double decay=scalar::exp(-.05*(w.tick-epoch)*2);
    w.body.att={spinRate>0?(hold.q*Quaternion::about(hold.rate/spinRate,spinRate*(1-decay)*.5)).unit():hold.q,
                hold.rate*decay};
    const auto near=relative(w.body.s,w.world());
    const auto orbit=elements(near,moonMu,moonRadius);
    captured=near.r.length()<60.e6&&orbit.bound&&orbit.periapsis>0&&!w.impact;
    w.peak=std::max(highest,w.altitude());
    const auto wind=w.body.s.v-spin.cross(w.body.s.r)-windAt(w.body.s.r,w.world(),data::wind);
    w.pressure=.5*atmosphere(w.altitude()).rho*wind.dot(wind);
    w.load=0;
    w.soundPath.clear();
}
void Voyage::snapshot(const Workshop& w,std::ostream& o) const{
    if(!active){o<<"null";return;}
    const auto t=w.world();
    const auto m=moonAt(t),rel=relative(w.body.s,t);
    const auto el=elements(rel,moonMu,moonRadius);
    o<<"{\"moon\":";vec(o,m.r);
    o<<",\"velocity\":";vec(o,m.v);
    const auto q=surface(m.r,t);
    o<<",\"attitude\":["<<q.w<<','<<q.u.x<<','<<q.u.y<<','<<q.u.z<<']';
    o<<",\"radius\":"<<moonRadius<<",\"mu\":"<<moonMu
     <<",\"moonHeight\":"<<rel.r.length()-moonRadius<<",\"moonDistance\":"<<rel.r.length()
     <<",\"speed\":"<<rel.v.length()<<",\"outward\":"<<rel.v.dot(rel.r.unit())
     <<",\"minimum\":"<<std::min(closest,rel.r.length()-moonRadius)
     <<",\"nearest\":"<<closestTick<<",\"impact\":"<<lunarImpact
     <<",\"period\":"<<el.period<<",\"periapsis\":"<<el.periapsis<<",\"apoapsis\":"<<el.apoapsis
     <<",\"captured\":"<<captured<<'}';
}

void Route::snapshot(std::ostream& o) const{
    o<<"{\"command\":\"inject "<<delay<<' '<<forward<<' '<<up<<"\",\"delay\":"<<delay
     <<",\"forward\":"<<forward*.001<<",\"up\":"<<up*.001
     <<",\"ticks\":"<<pass.ticks<<",\"seconds\":"<<pass.ticks*.05
     <<",\"height\":"<<pass.height<<",\"speed\":"<<pass.speed<<",\"moon\":";
    vec(o,pass.moon);o<<",\"position\":";vec(o,pass.craft);
    o<<",\"points\":[";
    bool comma=false;
    for(auto p:pass.points){if(comma)o<<',';comma=true;vec(o,p);}
    o<<"]}";
}

namespace {
struct Miss {
    double x{},y{};
    double error() const {return scalar::hypot(x,y);}
};
// In the incoming plane normal to relative velocity, target an
// angular momentum that gives the requested radius at perilune.
Miss aim(const Workshop& w,double rp,Encounter* result=nullptr,double gate=50.e6){
    auto x=w.body.s;
    const int start=w.tick;
    double t=w.world();
    auto rel=relative(x,t);
    const auto normal=moonAt(t).r.cross(moonAt(t).v).unit();
    int ticks=0;
    if(result)result->points.push_back(x.r);
    double last=0;
    const int limit=int(6*day*20);
    while(ticks<limit){
        const int step=interval(x,rel);
        const auto y=propagate(x,t,step);
        const auto nextTime=w.departure<0?w.start+(start+ticks+step)*.05:(w.departure+start+ticks+step)*.05;
        const auto next=relative(y,nextTime);
        const bool past=rel.r.dot(rel.v)<0&&next.r.dot(next.v)>=0;
        x=y;
        rel=next;
        ticks+=step;
        t=nextTime;
        if(result&&(ticks-last>54000||past)){
            result->points.push_back(x.r);
            last=ticks;
        }
        if(past&&x.r.length()>140.e6)break;
        if(!result&&rel.r.length()<gate)break;
        if(x.r.length()<data::radius||rel.r.length()<=moonRadius)break;
        if(ticks>day*20&&x.r.length()<60.e6)break;
    }
    const auto direction=rel.v.unit();
    const auto u=normal.cross(direction).unit();
    const auto v=direction.cross(u);
    const double energy=rel.v.dot(rel.v);
    const double target=rp*std::sqrt(std::max(0.,1.+2*moonMu*(1/rp-1/rel.r.length())/energy));
    if(result){
        result->ticks=ticks;
        result->height=rel.r.length()-moonRadius;
        result->speed=rel.v.length();
        result->moon=moonAt(t).r;
        result->craft=x.r;
    }
    return {rel.r.dot(u)-target,rel.r.dot(v)};
}
const char* check(const Workshop& w){
    if(w.voyage.active||w.twins.flying()||w.burn.running()||w.solids||(!w.inserted&&w.lever))
        return "Cut power and finish staging before departure";
    const auto orbit=elements(w.body.s,data::mu,data::radius);
    if(!orbit.bound||orbit.periapsis<150000||orbit.apoapsis>1200000)
        return "Use a parking orbit between 150 and 1200 km";
    if(w.reserve()<3000)return "Leave at least 3000 m/s in this stage for the Moon";
    if(w.world()>24*day)return "This exercise needs an earlier launch in the lunar ephemeris";
    return nullptr;
}
void arm(Workshop& w,int delay,Vec3 delta){
    w.burn={Burn::turning,delta,w.tick+20*delay};
    w.burn.injection=true;
    w.bank=w.lever=0;
    w.throttle=w.thrust=0;
    w.inserted=w.assisted=true;
}
}
const char* departMoon(Workshop& w,int delay,int forward,int up){
    if(auto why=check(w))return why;
    const Vec3 impulse{forward*.001,up*.001,0};
    if(delay<30||delay>7200||forward<2800000||forward>3800000||up< -900000||up>900000)
        return "Check injection time and vector";
    if(impulse.length()>w.reserve())return "Not enough propellant to depart";
    arm(w,delay,impulse);
    return nullptr;
}

const char* lunarBrake(Workshop& w,int requested){
    if(!w.voyage.active||w.burn.running())return "Finish the transfer first";
    const auto rel=relative(w.body.s,w.world());
    if(rel.r.length()>moonRadius+8.e6)return "Coast closer to the Moon before braking";
    const double automatic=rel.v.length()-1.04*std::sqrt(moonMu/rel.r.length());
    const double cut=requested?requested*.01:std::round(automatic*100)*.01;
    if(cut<.1)return "Select a positive braking speed";
    if(cut>w.reserve())return "Reduce the braking burn to fit the propellant left";
    w.burn={Burn::turning,{-cut,0,0},w.tick};
    w.burn.braking=true;
    return nullptr;
}

const char* plotMoon(const Workshop& w,int altitude,int along,int vertical,Route& plan,Workshop& preview){
    if(auto why=check(w))return why;
    if(altitude<50||altitude>5000||along< -2000||along>2000||vertical< -20000||vertical>20000)
        return "Choose a lunar height of 50 to 5000 km and smaller corrections";
    const auto parking=w.body.s;
    const auto orbit=elements(parking,data::mu,data::radius);
    const auto normal=parking.r.cross(parking.v).unit();
    const double world=w.world();
    // Search for the moving target's crossing of the parking plane.
    double lo=world+2.85*day,hi=world+4.94*day;
    const auto plane=[&](double t){return normal.dot(moonAt(t).r);};
    const bool before=plane(lo)<0;
    if((plane(hi)<0)==before)return "No crossing in this window. Try an Evening launch.";
    for(int i=0;i<26;i++){
        const double mid=(lo+hi)*.5;
        if((plane(mid)<0)==before)lo=mid;else hi=mid;
    }
    const auto goal=moonAt(hi).r;
    const double r=data::radius+(orbit.periapsis+orbit.apoapsis)*.5;
    const auto to=goal.length();
    double f=pi,major=(r+to)*.5;
    // Ellipse with the requested transfer time, initially ignoring tides.
    lo=major;
    for(double upper=major*2;upper-lo>5;){
        const double a=.5*(lo+upper),e=1-r/a;
        const double E=scalar::acos(std::clamp((1-to/a)/e,-1.,1.));
        const double dt=(E-e*scalar::sin(E))*a*std::sqrt(a/data::mu);
        if(dt>hi-world)lo=a;else upper=a;
    }
    major=lo;
    const double ecc=1-r/major;
    f=scalar::acos(std::clamp((r*(1+ecc)/to-1)/ecc,-1.,1.));
    const auto radial=parking.r.unit();
    double angle=scalar::atan2(normal.cross(radial).dot(goal),radial.dot(goal))-f;
    if(angle<0)angle+=tau;
    const auto stage=w.design.stages[w.active];
    const double burn=w.mass().kg*(-scalar::expm1(-3140/stage.exhaust(0)))/stage.rate();
    int delay=static_cast<int>(std::round(angle/tau*orbit.period-.55*burn));
    if(delay<300)delay+=int(std::round(orbit.period));
    if(delay>7200)return "Raise or lower your parking orbit to find a departure";
    // Cache the shared coast for each trial. Start guidance thirty seconds
    // before ignition, exactly as departMoon does on the actual vehicle.
    auto wait=w;
    wait.bank=wait.lever=0;
    wait.throttle=wait.thrust=0;
    wait.inserted=wait.assisted=true;
    wait.pass((delay-30)*20);
    const double speed=std::sqrt(data::mu*(2/wait.body.s.r.length()-1/major));
    const double rp=moonRadius+altitude*1000.;
    double forward=speed-wait.body.s.v.length()+9,up=0;
    auto run=[&](double p,double q,Workshop& result){
        result=wait;
        arm(result,30,{p,q,0});
        result.throughBurn();
        return result.burn.mode==Burn::complete;
    };
    bool solved=false;
    double gate=50.e6;
    for(int j=0;j<14;j++){
        Workshop cut;
        if(!run(forward,up,cut))return "Not enough propellant to finish the departure";
        const auto d=aim(cut,rp,nullptr,gate);
        if(d.error()<1800){
            if(gate>13.e6){gate=13.e6;continue;}
            solved=true;break;
        }
        const double dp=.025,dq=.2;
        if(!run(forward+dp,up,cut))break;
        const auto p=aim(cut,rp,nullptr,gate);
        if(!run(forward,up+dq,cut))break;
        const auto q=aim(cut,rp,nullptr,gate);
        const double a=(p.x-d.x)/dp,b=(q.x-d.x)/dq,c=(p.y-d.y)/dp,e=(q.y-d.y)/dq;
        const double det=a*e-b*c;
        if(std::abs(det)<1.e-8)break;
        forward+=std::clamp((b*d.y-e*d.x)/det,-24.,24.);
        up+=std::clamp((c*d.x-a*d.y)/det,-220.,220.);
    }
    if(!solved)return "No safe solution for this parking orbit. Try a different time.";
    plan.delay=delay;
    plan.forward=static_cast<int>(std::round(forward*1000))+along*10;
    plan.up=static_cast<int>(std::round(up*1000))+vertical*10;
    auto checkArm=w;
    if(auto why=departMoon(checkArm,delay,plan.forward,plan.up))return why;
    if(!run(plan.forward*.001,plan.up*.001,preview))return "Not enough propellant for this correction";
    preview.burn.target=w.tick+delay*20;
    aim(preview,rp,&plan.pass);
    if(plan.pass.height<=0){
        auto contact=preview;
        contact.pass(plan.pass.ticks);
        const auto rel=relative(contact.body.s,contact.world());
        plan.pass.craft=contact.body.s.r;
        plan.pass.points.back()=plan.pass.craft;
        plan.pass.moon=moonAt(contact.world()).r;
        plan.pass.ticks=contact.tick-preview.tick;
        plan.pass.height=rel.r.length()-moonRadius;
        plan.pass.speed=rel.v.length();
    }
    return nullptr;
}
}
