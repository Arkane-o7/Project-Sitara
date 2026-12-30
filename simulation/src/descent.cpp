#include "sitara/workshop.hpp"
#include <cstdint>
#include <ostream>

namespace sitara::works {
namespace {
constexpr double h=.05;
constexpr std::uint16_t altimetry[]={
#include "sitara/landing.inc"
};
constexpr int regional=360*180+960*384;
constexpr int site=regional+1024*256;
static_assert(std::size(altimetry)==site+512*384);

// LOLA half-metres relative to 1727400 m. Blend the edge of the
// high-resolution area over 0.5 degrees to avoid an artificial cliff.
double terrain(double lon,double lat){
    auto interpolate=[](double x,double y,int cols,int rows,int offset){
        const int i=int(std::floor(x)),j=int(std::floor(y));
        auto read=[&](int u,int v){
            const double sample=altimetry[offset+std::clamp(v,0,rows-1)*cols+(u+cols)%cols];
            return offset>=regional?sample*.1-3000.:sample*.5-10000.;
        };
        auto lerp=[](double a,double b,double f){return a+(b-a)*f;};
        auto line=[&](int row){return lerp(read(i,row),read(i+1,row),x-i);};
        return lerp(line(j),line(j+1),y-j);
    };
    const double base=interpolate(lon+179.5,89.5-lat,360,180,0);
    const double x=(lon+60.)*16.-.5,y=(8.-lat)*16.-.5;
    const double weight=std::clamp(std::min({x,y,959.-x,383.-y})/8.,0.,1.);
    auto blend=[&](double height,double col,double row,int cols,int rows,int at,double u){
        if(u<=0.)return height;
        const auto local=interpolate(col,row,cols,rows,at);
        return height+(local-height)*(u*u*(3.-2.*u));
    };
    const double far=blend(base,x,y,960,384,360*180,weight);
    if(lat> -6.1875||lat< -7.1875||lon< -60||lon> -56)return far;
    // X46. Two nested high-detail grids with independent edge fades.
    const double a=(lon+60.)*256.-.5,b=(-lat-6.1875)*256.-.5;
    const auto high=blend(far,a,b,1024,256,regional,
                std::clamp(std::min({a,b,1023.-a,255.-b})/16.,0.,1.));
    const double c=(lon+58.)*512.-.5,d=(-lat-6.25)*512.-.5;
    return blend(high,c,d,512,384,site,
                 std::clamp(std::min({c,d,511.-c,383.-d})/12.,0.,1.));
}
struct Place {
    State relative;
    Vec3 up,forward,right,across,surfaceSpeed;
    double radius,longitude,latitude,ground,clearance,vertical,weight;
    Place(const Workshop& w){
        const auto t=w.world();
        relative=w.body.s+moonAt(t)*-1.;
        radius=relative.r.length();
        up=relative.r/radius;
        const auto local=lunarFrame(t).back(up);
        latitude=scalar::asin(std::clamp(local.y,-1.,1.))/rad;
        longitude=scalar::atan2(-local.z,local.x)/rad;
        ground=terrain(longitude,latitude);
        clearance=radius-moonRadius-ground-Descent::foot;
        // Velocity of this fixed surface direction in the dated lunar frame.
        surfaceSpeed=(lunarFrame(t+.5).apply(local)-lunarFrame(t-.5).apply(local))*radius;
        forward=w.landing.track.cross(up).unit();
        right=forward.cross(up);
        vertical=relative.v.dot(up);
        across=relative.v-up*vertical-surfaceSpeed;
        weight=moonMu/(radius*radius);
    }
    double slope() const{
        const double dx=.001/std::max(.01,scalar::cos(latitude*rad));
        const double rise=terrain(longitude,latitude+.001)-terrain(longitude,latitude-.001);
        const double tilt=terrain(longitude+dx,latitude)-terrain(longitude-dx,latitude);
        return scalar::atan(std::sqrt(rise*rise+tilt*tilt)/(.002*rad*moonRadius))/rad;
    }
    double tilt(const Workshop& w) const{
        return scalar::acos(std::clamp(up.dot(w.body.att.q.apply(Z)),-1.,1.))/rad;
    }
};
Vec3 horizontal(Vec3 v,Vec3 up){return v-up*v.dot(up);}
Quaternion facing(Vec3 axis,Vec3 right){
    const auto z=axis.unit();
    const auto x=horizontal(right,z).unit();
    return Basis{x,z.cross(x),z}.rotation();
}
// Attitude hold uses a rate and angular acceleration limit, including when
// switching between a descent command and engine cutoff.
void steer(Attitude& att,Quaternion goal){
    auto delta=(att.q.inverse()*goal).unit();
    if(delta.w<0)delta=delta*(-1.);
    const double angle=2.*scalar::atan2(delta.u.length(),delta.w);
    constexpr double limit=7.*rad,acc=7.*rad;
    const auto target=delta.u.unit()*std::min({angle/h,limit,std::sqrt(1.6*acc*angle)});
    const auto diff=target-att.rate;
    att.rate=att.rate+diff.unit()*std::min(diff.length(),acc*h);
    const double rate=att.rate.length();
    if(rate>0)att.q=(att.q*Quaternion::about(att.rate/rate,rate*h)).unit();
}
void coordinates(std::ostream& o,Vec3 v){o<<'['<<v.x<<','<<v.y<<','<<v.z<<']';}
State move(State s,double t,double dt,Vec3 thrust,double mass,double flow){
    return rk4(s,t,dt,[&](State x,double now){
        const auto acc=attraction(x.r,data::j2)+tides(x.r,now);
        return State{x.v,acc+thrust/(mass-(now-t)*flow)};
    });
}
}

double Descent::reserve() const{return exhaust*scalar::log((dry+fuel)/dry);}

const char* Descent::releaseFrom(Workshop& w,int target){
    if(active()||!w.voyage.active||!w.voyage.captured||w.burn.running())
        return "Enter a stable lunar orbit before release";
    if(w.design.payload!=5||w.active+1!=w.design.stages.size())return "Fit a Moon lander on the last stage";
    if(w.world()>30*day||w.tick>1999640000)return "Choose an earlier landing window";
    if(target<22||target>45)return "Choose a low point between 22 and 45 km";
    const auto rel=w.body.s+moonAt(w.world())*-1.;
    const auto el=elements(rel,moonMu,moonRadius);
    if(!el.bound||el.periapsis<60000||el.apoapsis>1000000||rel.r.length()>moonRadius+720000)
        return "Use a lunar orbit between 60 and 1000 km and release below 720 km";
    const auto wet=w.mass();
    const double kg=dry+fuel;
    constexpr double half=140.;
    const double stage=wet.kg-kg-2*half;
    const double front=w.design.base(w.design.stages.size());
    const auto cover=Z*(front+3.4);
    const auto core=Z*(front+2.);
    const auto spentCentre=(wet.centre*wet.kg-core*kg-cover*(2*half))/stage;
    const auto q=w.body.att.q;
    auto eject=[&](Vec3 centre,Vec3 kick){
        const auto offset=centre-wet.centre;
        return State{w.body.s.r+q.apply(offset),w.body.s.v+q.apply(w.body.att.rate.cross(offset)+kick)};
    };
    w.debris.clear();
    auto leave=[&](Vec3 centre,Vec3 kick,Vec3 spinRate,double mass,int id){
        const auto z=centre.z-(id>=100?0.:w.design.base(w.active));
        w.debris.push_back({eject(centre,kick),q,spinRate,mass,12.,z,id,w.time()});
        parts.push_back({w.debris.back(),w.tick});
    };
    for(int i:{-1,1})leave(cover+X*i,X*(i*1.4),Y*(i*.14),half,i<0?100:101);
    leave(spentCentre,-Z*(kg*.76/stage),Y*.012,stage,int(w.active));
    w.body.s=eject(core,Z*.76);
    w.fuel[w.active]=0.;
    w.lever=w.bank=0;
    w.load=w.throttle=w.thrust=0.;
    w.assisted=true;
    w.soundPath.clear();
    w.voyage.drifting.clear();
    phase=lowering;
    release=w.tick;
    turnEnd=release+1200;
    track=rel.r.cross(rel.v).unit();
    perilune=target*1000.;
    return nullptr;
}

void Descent::advance(Workshop& w,int ticks,bool stopAtGate){
    const auto first=phase;
    while(!w.done()){
        const auto t=w.world();
        const Place at(w);
        const auto along=at.across.unit();
        const double speed=at.across.length();
        const double height=at.radius-moonRadius;
        const double mass=dry+fuel,available=maximum/mass;
        // Radial acceleration includes actual tangential motion around the Moon.
        const auto sideways=horizontal(at.relative.v,at.up);
        const double gravity=at.weight-sideways.dot(sideways)/at.radius;
        if(phase==lowering&&w.tick>=turnEnd&&elements(at.relative,moonMu,moonRadius).periapsis<=perilune){
            phase=coasting;
            if(control==guided)w.load=w.throttle=w.thrust=0.;
        }
        if(phase==coasting&&at.vertical<0&&height<=perilune+8500.){
            phase=braking;
            ignitionHeight=height;
        }
        if(phase==braking&&speed<310.)phase=approach;
        if(phase==approach&&at.clearance<=150.)phase=survey;
        // Mode and cutoff describe this tick even if the caller lands
        // exactly on a gate with ordinary step commands.
        if(height<w.voyage.closest){w.voyage.closest=height;w.voyage.closestTick=w.tick;}
        if(ticks--<=0||(stopAtGate&&phase!=first))break;
        double demand=0;
        Vec3 direction=-along;
        if(control==direct){
            const auto tangent=[](double a){return scalar::sin(a)/scalar::cos(a);};
            direction=(at.up+at.forward*tangent(command.x)+at.right*tangent(command.y)).unit();
            demand=command.z*maximum;
        }else if(phase==lowering){
            if(w.tick>=turnEnd)demand=maximum;
        }else if(phase!=coasting){
            // Horizontal stopping time follows from the fuel left and
            // the exhaust speed. No altitude or velocity is set directly.
            const double stop=-mass*exhaust/maximum*scalar::expm1(-speed/exhaust);
            const double clear=std::max(0.,at.clearance);
            const double altitude=std::max(0.,height-std::clamp(at.ground,-4500.,4500.));
            const double floor=std::sqrt(1.15*clear);
            const bool manual=control==velocity;
            double rate=-std::min({105.,floor,altitude/(stop*1.04+24.)});
            if(speed<90.||phase==survey)
                rate=-std::min({34.,.72+.065*clear,.70+std::sqrt(.62*clear)});
            if(manual)rate=command.z;
            const double response=speed>90?8.:clear>150?3.5:1.35;
            // At low speed an order to descend means coasting down
            // under gravity. Never point the engines at the landing site.
            const double upward=std::clamp(gravity+(rate-at.vertical)/response,phase==survey?0.:-.65,available);
            const auto target=manual?at.forward*command.x+at.right*command.y:Vec3{};
            const auto delta=target-at.across;
            const double horizontalLimit=std::sqrt(std::max(0.,available*available-upward*upward));
            const double timeConstant=speed>45?12.:clear>150?5.:2.3;
            // Limit the terminal tilt to about 20 degrees, even during
            // a change from zero sink to automatic descent.
            const double steerLimit=phase==survey?.36*upward:horizontalLimit;
            const double brakingForce=std::min({steerLimit,horizontalLimit,delta.length()/timeConstant});
            const auto force=at.up*upward+delta.unit()*brakingForce;
            direction=force.length()>.001?force.unit():at.up;
            demand=std::min(maximum,force.length()*mass);
        }
        if(direction.length()>.5)steer(w.body.att,facing(direction,at.right));
        // Use both pairs above half thrust. Near touchdown a pair or
        // pulse modulation supplies the requested average axial force.
        const double used=std::min(fuel,demand*h/exhaust);
        fuel-=used;
        spent+=exhaust*scalar::log(mass/(mass-used));
        w.thrust=used*exhaust/h;
        w.throttle=w.thrust/maximum;
        w.load=w.thrust/(mass*g0);
        w.peakLoad=std::max(w.peakLoad,w.load);
        w.body.s=move(w.body.s,t,h,w.body.att.q.apply(Z)*w.thrust,mass,used/h);
        ++w.tick;
        w.peak=std::max(w.peak,w.altitude());
        // Query the terrain at the integrated position including lateral drift.
        if(at.clearance<std::max(200.,at.relative.v.length()*.1)){
            const Place end(w);
            if(end.clearance<=0){
                contactTilt=end.tilt(w);
                const bool safe=end.vertical>=-2.&&end.vertical<=.01&&end.across.length()<=.5&&
                                end.slope()<=12.&&contactTilt<=7.;
                phase=safe?landed:crashed;
                w.voyage.lunarImpact=w.impact=!safe;
                w.throttle=w.load=w.thrust=0.;
            }
        }
    }
    w.debris.clear();
    if(w.tick-release>12000)parts.clear();
    for(auto& initial:parts){
        auto part=initial.part;
        int at=initial.tick;
        while(at<w.tick){
            const int steps=std::min(80,w.tick-at);
            const auto epoch=w.departure<0?w.start+at*h:(w.departure+at)*h;
            part.s=move(part.s,epoch,steps*h,{},part.kg,0);
            at+=steps;
            if(steps==80){initial.part.s=part.s;initial.tick=at;}
        }
        const auto rate=part.rate.length();
        if(rate>0.)part.q=(part.q*Quaternion::about(part.rate/rate,rate*(w.tick-release)*h)).unit();
        w.debris.push_back(part);
    }
    const auto rel=w.body.s+moonAt(w.world())*-1.;
    const auto orbit=elements(rel,moonMu,moonRadius);
    w.voyage.captured=orbit.bound&&orbit.periapsis>0&&!w.done();
    const double altitude=rel.r.length()-moonRadius;
    if(altitude<w.voyage.closest){
        w.voyage.closest=altitude;
        w.voyage.closestTick=w.tick;
    }
}

void Descent::snapshot(const Workshop& w,std::ostream& o) const{
    const Place p(w);
    constexpr const char* modes[]={"stowed","lowering","coasting","braking","approach","survey","landed","crashed"};
    constexpr const char* controls[]={"guided","velocity","direct"};
    const double light=scalar::asin(std::clamp(p.up.dot(solar(w.world()).direction),-1.,1.))/rad;
    o<<"{\"mode\":\""<<modes[phase]<<"\",\"control\":\""<<controls[control]
     <<"\",\"release\":"<<release<<",\"turnEnd\":"<<turnEnd
     <<",\"fuel\":"<<fuel<<",\"capacity\":"<<tank<<",\"dry\":"<<dry
     <<",\"maximum\":"<<maximum<<",\"spent\":"<<spent<<",\"target\":"<<perilune
     <<",\"gravity\":"<<p.weight<<",\"foot\":"<<foot<<",\"ignition\":"<<ignitionHeight
     <<",\"latitude\":"<<p.latitude<<",\"longitude\":"<<p.longitude<<",\"sunElevation\":"<<light
     <<",\"ground\":"<<p.ground<<",\"clearance\":"<<p.clearance
     <<",\"vertical\":"<<p.vertical<<",\"speed\":"<<p.across.length()
     <<",\"along\":"<<p.across.dot(p.forward)<<",\"cross\":"<<p.across.dot(p.right)
     <<",\"slope\":"<<p.slope()<<",\"tilt\":"<<p.tilt(w)
     <<",\"forward\":";coordinates(o,p.forward);
    o<<",\"right\":";coordinates(o,p.right);
    o<<",\"up\":";coordinates(o,p.up);
    o<<",\"command\":";coordinates(o,command);o<<'}';
}
}
