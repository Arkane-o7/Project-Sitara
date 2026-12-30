#include "sitara/workshop.hpp"
#include <ostream>

namespace sitara::works {
namespace {
constexpr double h=.05;
constexpr double entryFloor=125000.;
constexpr double c0=299792458.;
void vec(std::ostream& out,Vec3 v){out<<'['<<v.x<<','<<v.y<<','<<v.z<<']';}
State relative(State s,double t){return s+planetMars(t)*-1.;}
double epoch(const Workshop& w,int n){return w.start+n*h;}
Quaternion pose(Vec3 forward,Vec3 solar){
    const auto z=forward.unit();
    auto x=solar.cross(z).unit();
    if(x.length()<.5)x=(std::abs(z.z)<.9?Z:X).cross(z).unit();
    return Basis{x,z.cross(x),z}.rotation();
}
Quaternion blend(Quaternion a,Quaternion b,double ratio){
    const double sign=a.w*b.w+a.u.dot(b.u)<0?-1.:1.;
    const double u=std::clamp(ratio,0.,1.);
    return (a*(1-u)+b*(sign*u)).unit();
}
}
void Expedition::separate(Workshop& w){
    const auto wet=w.mass();
    const auto t=w.world();
    const auto origin=planetEarth(t);
    const auto q=w.body.att.q;
    const double m=probeDry+probeLoad;
    const double others=wet.kg-m-280.;
    const double front=w.design.base(w.design.stages.size());
    const auto bay=Z*(front+3.4),core=Z*(front+1.55);
    const auto spent=(wet.centre*wet.kg-core*m-bay*280.)/others;
    const auto carry=w.body.s;
    const auto split=[&](Vec3 centre,Vec3 impulse){
        const Vec3 delta=centre-wet.centre;
        return State{carry.r+q.apply(delta),carry.v+q.apply(w.body.att.rate.cross(delta)+impulse)};
    };
    // Symmetric fairings. Conserve mass, first moment and linear momentum
    // at separation, including the upper stage's unused propellant.
    const double releaseSpeed=.83;
    const auto add=[&](Vec3 location,Vec3 kick,Vec3 spin,double kg,int part){
        const auto state=split(location,kick);
        // The half-shell meshes use the stack datum. Detached liquid
        // stages use their own aft end, as they do in Workshop::drop.
        const double centre=part>=100?location.z:location.z-w.design.base(w.active);
        nearby.push_back({Loose{state+origin,q,spin,kg,12.,centre,part,w.time()},w.tick});
        w.debris.push_back({state,q,spin,kg,12.,centre,part,w.time()});
    };
    w.debris.clear();
    for(int sign:{-1,1})
        add(bay+X*sign,X*(1.7*sign),Y*(.17*sign),140.,sign<0?100:101);
    add(spent,-Z*(m*releaseSpeed/others),w.body.att.rate,others,int(w.active));
    w.body.s=split(core,Z*releaseSpeed);
    w.body.att.rate={};
    stageFuel=w.fuel[w.active];
    w.fuel[w.active]=0;
    w.soundPath.clear();
    w.load=w.pressure=0;
    active=true;
    release=anchorTick=nearest=w.tick;
    anchor=origin+w.body.s;
    initial=q;
    propellant=probeLoad;
    highest=w.peak;
    minimum=relative(anchor,t).r.length()-marsRadius;
}
double Expedition::reserve() const{return probeVe*scalar::log((probeDry+propellant)/probeDry);}
void Expedition::advance(Workshop& w,int ticks){
    const int end=w.tick+ticks;
    auto& burn=w.burn;
    while(anchorTick<end&&!w.done()){
        const double t=epoch(w,anchorTick);
        const auto rel=relative(anchor,t);
        const bool maneuvre=burn.running();
        const int block=maneuvre?1:solarSpan(anchor,t);
        int n=std::min(block,end-anchorTick);
        const double kg=probeDry+propellant;
        double spent=0;
        Vec3 force{};
        if(maneuvre){
            // The probe has an independent storable propulsion system.
            // Slew the axis before opening the valves, then track retrograde.
            const auto goal=pose(burn.correction?burn.request:-rel.v,-anchor.r);
            w.body.att.q=blend(initial,goal,1.+(anchorTick-burn.target+1)/1200.);
            if(burn.mode==Burn::turning&&anchorTick>=burn.target){
                burn.ignition=anchorTick;
                burn.mode=Burn::firing;
            }
            if(burn.mode==Burn::firing){
                const double demand=-kg*scalar::expm1(-(burn.request.length()-burn.delivered)/probeVe);
                // Two small axial jets share the tank with the main engines.
                const double available=burn.correction?44.:probeThrust;
                spent=std::min({demand,propellant,h*available/probeVe});
                force=w.body.att.q.apply(Z)*(spent*probeVe/h);
            }
        }
        const auto step=[&](int count){
            return solarStep(anchor,t,count*h,force,kg,spent/h);
        };
        auto next=step(n);
        const auto loss=[&](State x,int i){
            const double now=epoch(w,anchorTick+i);
            return relative(x,now).r.length()<=marsRadius+entryFloor||
                   (x.r-planetEarth(now).r).length()<=data::radius+100000;
        };
        if(loss(next,n)){
            int lo=0,hi=n;
            while(hi-lo>1){
                const int mid=(lo+hi)/2;
                if(loss(step(mid),mid))hi=mid;
                else lo=mid;
            }
            n=hi;
            next=step(n);
            w.impact=true;
        }
        w.tick=anchorTick+n;
        const double now=w.world();
        const auto earth=planetEarth(now);
        w.body.s=next+earth*-1.;
        const auto local=relative(next,now);
        const double altitude=local.r.length()-marsRadius;
        if(w.impact)entered=altitude<=entryFloor;
        if(!maneuvre){
            const auto axis=(earth.r-next.r).unit();
            const double elapsed=(w.tick-std::max(release,burn.finish))*h;
            w.body.att.q=blend(initial,pose(axis,-next.r),(elapsed-15.)/130.);
        }
        if(n<block&&!w.impact)break;
        anchor=next;
        anchorTick=w.tick;
        highest=std::max(highest,w.altitude());
        if(altitude<minimum){nearest=w.tick;minimum=altitude;}
        if(maneuvre){
            propellant-=spent;
            w.thrust=spent*probeVe/h;
            w.throttle=w.thrust/(burn.correction?44.:probeThrust);
            w.load=w.thrust/(kg*g0);
            w.peakLoad=std::max(w.peakLoad,w.load);
            burn.delivered+=probeVe*scalar::log(kg/(kg-spent));
            if(w.impact||burn.request.length()-burn.delivered<1.e-7||propellant<=0){
                w.finishBurn(!w.impact&&burn.request.length()-burn.delivered<1.e-7?Burn::complete:Burn::stopped);
            }
        }
    }
    const double t=w.world();
    const auto earth=planetEarth(t);
    const auto rel=relative(w.body.s+earth,t);
    const auto orbit=elements(rel,marsMu,marsRadius);
    captured=!w.done()&&rel.r.length()<500.e6&&orbit.bound&&orbit.periapsis>entryFloor&&orbit.apoapsis<500.e6;
    w.peak=std::max(highest,w.altitude());
    // Discarded parts stay independently visible during departure. Retire
    // this local rendering set after 15 minutes of simulated flight.
    w.debris.clear();
    if(w.tick-release>18000)nearby.clear();
    for(const auto& track:nearby){
        auto part=track.part;
        int at=track.tick;
        while(at<w.tick){
            const int count=std::min(80,w.tick-at);
            part.s=solarStep(part.s,epoch(w,at),count*h);
            at+=count;
        }
        const double rate=part.rate.length();
        if(rate>0)part.q=(part.q*Quaternion::about(part.rate/rate,rate*(w.tick-track.tick)*h)).unit();
        part.s=part.s+earth*-1.;
        w.debris.push_back(part);
    }
}
void Expedition::snapshot(const Workshop& w,std::ostream& out) const{
    if(!active){out<<"null";return;}
    const double t=w.world();
    const auto earth=planetEarth(t),mars=planetMars(t);
    const auto sun=w.body.s+earth;
    const auto rel=sun+mars*-1.;
    const auto orbit=elements(rel,marsMu,marsRadius);
    const auto q=marsRotation(t);
    const double range=w.body.s.r.length();
    const double distance=rel.r.length(),height=distance-marsRadius;
    const auto point=q.back(rel.r.unit());
    out<<"{\"release\":"<<release<<",\"stageFuel\":"<<stageFuel
       <<",\"correcting\":"<<(w.burn.correction&&w.burn.running())
       <<",\"dry\":"<<probeDry<<",\"propellant\":"<<propellant<<",\"capacity\":"<<probeLoad
       <<",\"mu\":"<<marsMu<<",\"radius\":"<<marsRadius<<",\"distance\":"<<distance
       <<",\"earthRange\":"<<range<<",\"lightTime\":"<<range/c0<<",\"height\":"<<height
       <<",\"speed\":"<<rel.v.length()<<",\"outward\":"<<rel.v.dot(rel.r.unit())
       <<",\"solarRange\":"<<sun.r.length()<<",\"solarSpeed\":"<<sun.v.length()
       <<",\"minimum\":"<<std::min(minimum,height)<<",\"nearest\":"<<(height<minimum?w.tick:nearest)
       <<",\"entry\":"<<entered<<",\"captured\":"<<(captured&&!w.burn.running())<<",\"period\":"<<orbit.period
       <<",\"periapsis\":"<<orbit.periapsis<<",\"apoapsis\":"<<orbit.apoapsis
       <<",\"latitude\":"<<scalar::asin(std::clamp(point.y,-1.,1.))/rad
       <<",\"longitude\":"<<scalar::atan2(-point.z,point.x)/rad
       <<",\"attitude\":["<<q.w<<','<<q.u.x<<','<<q.u.y<<','<<q.u.z<<']'
       <<",\"earth\":";vec(out,earth.r);
    out<<",\"mars\":";vec(out,mars.r-earth.r);
    out<<",\"velocity\":";vec(out,mars.v-earth.v);
    out<<",\"solarPosition\":";vec(out,sun.r);
    out<<",\"solarVelocity\":";vec(out,sun.v);out<<'}';
}

const char* capture(Workshop& w,int requested){
    auto& exp=w.expedition;
    if(!exp.active||w.burn.running())return "Complete the transfer first";
    if(w.world()>419*day)return "Too close to the end of the planetary tables";
    if(requested<0||requested>400000)return "Choose a braking speed up to 4000 m/s";
    const auto rel=relative(w.body.s+planetEarth(w.world()),w.world());
    if(rel.r.length()>marsRadius+7.e6)return "Wait until the probe is closer to Mars";
    const auto el=elements(rel,marsMu,marsRadius);
    const double rp=std::max(marsRadius+entryFloor,el.periapsis+marsRadius);
    const double speed=std::sqrt(std::max(0.,2*(el.energy+marsMu/rp)));
    const double aim=std::sqrt(marsMu*(2/rp-2/(rp+marsRadius+70000000.)));
    const double dv=requested?requested*.01:std::round((speed-aim+65.)*100)*.01;
    if(dv<.05)return "Choose a positive burn";
    if(dv>w.reserve())return "Reduce the burn to fit the probe's remaining fuel";
    exp.initial=w.body.att.q;
    exp.anchor=w.body.s+planetEarth(w.world());
    exp.anchorTick=w.tick;
    w.burn={Burn::turning,{-dv,0,0},w.tick+1200};
    w.burn.planetary=true;
    return nullptr;
}
}
