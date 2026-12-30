#include "sitara/twins.hpp"
#include <ostream>

namespace sitara::works {
namespace {
constexpr double h=.05;
constexpr double jetForce=8.,exhaust=2050.;
Basis track(State s){
    const auto up=s.r.unit();
    const auto right=s.v.cross(up).unit();
    return {right,up.cross(right),up};
}
Vec3 rotation(State s){
    return s.r.cross(s.v)/s.r.dot(s.r);
}
Quaternion point(Basis axes,bool chase){
    return Basis{chase?-axes.east:axes.east,axes.up,chase?axes.north:-axes.north}.rotation();
}
double cap(double v,double limit){return std::clamp(v,-limit,limit);}
void orient(Microsat& sat,Quaternion goal,Vec3 orbitRate){
    // Body rate servo with bounded wheel torque. Choose the shorter arc.
    const auto att=sat.body.att;
    const auto delta=att.q.inverse()*goal;
    const auto error=delta.u*(delta.w<0?-2.:2.);
    const auto demand=error*.74+att.q.back(orbitRate);
    const auto t=(demand-att.rate)*38.;
    sat.body.att=rotate(att,{27,39,32},{cap(t.x,1.8),cap(t.y,1.8),cap(t.z,1.8)},h);
}
State coast(State s,double time,double mass,Vec3 f={},double spent=0.,double area=1.8){
    return rk4(s,0,h,[&](State at,double dt){
        auto force=f;
        const auto height=at.r.length()-data::radius;
        if(height<1000000){
            const auto v=at.v-spin.cross(at.r)-windAt(at.r,time+dt,data::wind);
            force=force+drag(atmosphere(height),v,area);
        }
        return State{at.v,attraction(at.r,data::j2)+force/(mass-spent*dt/h)};
    });
}
void constrain(Microsat& a,Microsat& b,State centre,double distance,double rate){
    const auto axes=track(centre);
    const auto omega=rotation(centre);
    const auto arm=axes.north*distance;
    const auto speed=omega.cross(arm)+axes.north*rate;
    const double total=a.mass()+b.mass();
    const auto place=[&](Microsat& sat,double fraction){
        sat.body.s={centre.r+arm*fraction,centre.v+speed*fraction};
        const auto q=point(axes,fraction<0);
        sat.body.att={q,q.back(omega)};
    };
    place(a,-b.mass()/total);
    place(b,a.mass()/total);
}
State common(const Microsat& a,const Microsat& b){
    const auto total=a.mass()+b.mass();
    return a.body.s*(a.mass()/total)+b.body.s*(b.mass()/total);
}
}

Twins::Close Twins::measure() const {
    const auto target=b.body.s;
    const auto axes=track(target);
    const auto dr=target.r-a.body.s.r;
    const auto dv=target.v-a.body.s.v;
    const auto offset=axes.local(dr);
    const auto drift=axes.local(dv-rotation(target).cross(dr));
    const auto error=[](Vec3 from,Vec3 to){
        return scalar::atan2(from.cross(to).length(),from.dot(to))/rad;
    };
    const auto tilt=std::max(error(a.body.att.q.apply(Z),axes.north),
                             error(b.body.att.q.apply(Z),-axes.north));
    return {axes,offset,drift,offset.y-2*port,dr.length(),-dr.unit().dot(dv),tilt,
            std::sqrt(offset.x*offset.x+offset.z*offset.z)};
}

std::string_view Twins::cue() const {
    if(!twoLaunch)return {};
    if(mode==departing)return "clear";
    if(mode==backing)return "station";
    if(mode==latched)return "lock";
    if(mode!=holding&&mode!=approach)return {};
    const auto x=measure();
    if(stopAt<50. && x.gap>50.)return "fifty";
    if(mode==holding){
        if(std::abs(x.gap-stopAt)<.02 && std::abs(x.closing)<.005 &&
           x.drift.length()<.007 && x.cross<.02 && x.tilt<1.)return {};
        return "station";
    }
    if(x.gap>3.)return "three";
    if(x.gap>1.)return "one";
    if(x.gap>.1)return "final";
    return "contact";
}

void Twins::release(){
    // Opposed springs separate the two buses without adding centre-of-mass speed.
    const auto n=(b.body.s.r-a.body.s.r).unit();
    const double speed=.115;
    const double total=a.mass()+b.mass();
    a.body.s.v=a.body.s.v-n*(speed*b.mass()/total);
    b.body.s.v=b.body.s.v+n*(speed*a.mass()/total);
    link=0;
    mode=backing;
    cleared=false;
    captured=-1;
    stopAt=3.;
}
void Twins::power(double world) {
    // Spring and damper deploy the two leaves off each lower rail once
    // the shell halves are clear. Scale rated electrical power by incidence.
    if(ticks>80 && wing<1.) {
        speed+=h*(1.21*(1.-wing)-1.94*speed);
        wing=std::min(1.,wing+speed*h);
    }
    const auto sun=solar(world).direction;
    auto charge=[&](Microsat& m){
        const auto r=m.body.s.r;
        const bool shadow=r.dot(sun)<0 && r.cross(sun).length()<data::radius;
        const double facing=m.body.att.q.apply(Y).dot(sun);
        m.watts=shadow?0.:528.*std::max(0.,facing)*wing;
        m.energy=std::clamp(m.energy+(m.watts-98.)*h/3600.,0.,600.);
    };
    charge(a);charge(b);
    if(link){
        auto& source=link>0?a:b;
        auto& target=link>0?b:a;
        const auto send=std::min({120.*h/3600.,source.energy,(600.-target.energy)/.9});
        source.energy-=send;
        target.energy+=send*.9;
        received+=send*.9;
        if(send<=0)link=0;
    }
}

void Twins::advance(double world) {
    ++ticks;
    power(world);
    if(joined()){
        const double duration=(ticks-captured)*h;
        const double u=std::min(duration/4.,1.);
        // A compliant latch draws the faces together by 60 mm over four
        // seconds. The mass centre still follows the free orbital equations.
        const auto centre=coast(common(a,b),world,a.mass()+b.mass(),{},0,3.6);
        constrain(a,b,centre,2*port-.06*u*u*(3-2*u),-.09*u*(1-u));
        if(u>=1)mode=docked;
        return;
    }
    // Independent dispensers eject radially. Coast clear of both rails
    // before turning, and leave guidance off during the initial clearance.
    if(twoLaunch&&ticks<=60){
        for(auto* m:{&a,&b}){
            m->body.s=coast(m->body.s,world,m->mass());
            m->body.att=rotate(m->body.att,{27,39,32},{},h);
        }
        return;
    }
    const auto x=measure();
    if(ticks>=200&&x.gap>.9)cleared=true;
    const auto omega=rotation(b.body.s);
    orient(a,point(x.axes,true),omega);
    orient(b,point(x.axes,false),omega);
    if((!twoLaunch||ticks>=200)&&(mode==departing||mode==backing)&&x.gap>=stopAt-.75)
        mode=holding;

    Vec3 demand{};
    if(mode==manual && jetTicks>0){
        demand=jet*jetForce;
        --jetTicks;
    }
    if(mode==holding||mode==approach){
        const double error=x.gap-stopAt;
        const bool aligned=x.cross<.035 && x.tilt<2.;
        double forward=cap(.16*error,.30);
        if(mode==approach){
            if(!aligned && x.gap<.8)forward=cap(.18*(x.gap-.85),.08);
            else forward=std::clamp(.11*x.gap,.010,.26);
        }
        const auto desired=Vec3{cap(x.offset.x*.22,.22),forward,cap(x.offset.z*.22,.22)};
        demand=(desired+x.drift)*(a.mass()*.85);
    }
    // Independent opposed jets. The autopilot asks for acceleration in
    // local axes and pulse-width modulates the same body jets as the player.
    const auto bodyRequest=a.energy>0?a.body.att.q.back(x.axes.global(demand)):Vec3{};
    auto force=Vec3{cap(bodyRequest.x,jetForce),cap(bodyRequest.y,jetForce),cap(bodyRequest.z,jetForce)};
    const auto fuel=(std::abs(force.x)+std::abs(force.y)+std::abs(force.z))*h/exhaust;
    if(fuel>a.fuel)force=force*(a.fuel/fuel);
    const auto used=std::min(fuel,a.fuel);
    const auto applied=a.body.att.q.apply(force);
    command=x.axes.local(applied);
    a.body.s=coast(a.body.s,world,a.mass(),applied,used);
    a.fuel-=used;
    b.body.s=coast(b.body.s,world,b.mass());
    if(!cleared || mode==damaged)return;
    const auto y=measure();
    if(x.gap>0&&y.gap<=0&&y.cross<.75){
        contactSpeed=-y.drift.y;
        const auto transverse=Vec3{y.drift.x,0,y.drift.z}.length();
        command={};
        jetTicks=0;
        if(contactSpeed>0 && contactSpeed<=.03 && transverse<.012 && y.cross<=.04 && y.tilt<3){
            captured=ticks;
            ++docks;
            mode=latched;
            constrain(a,b,common(a,b),2*port,0);
        } else {
            // Frictionless failed axial contact, restitution 0.18.
            const double impulse=1.18*std::max(0.,contactSpeed)/(1/a.mass()+1/b.mass());
            a.body.s.v=a.body.s.v-y.axes.north*(impulse/a.mass());
            b.body.s.v=b.body.s.v+y.axes.north*(impulse/b.mass());
            mode=damaged;
        }
    }else if(mode==approach&&y.gap<0)mode=manual;
}

void Twins::snapshot(std::ostream& out) const {
    if(!flying()){out<<"null";return;}
    const auto x=measure();
    constexpr const char* modes[]={"stowed","departing","holding","manual","approach",
                                   "latched","docked","backing","damaged"};
    const auto vector=[&](Vec3 v){out<<'['<<v.x<<','<<v.y<<','<<v.z<<']';};
    const auto sat=[&](const Microsat& c){
        const auto q=c.body.att.q;
        out<<"{\"r\":";vector(c.body.s.r);
        out<<",\"v\":";vector(c.body.s.v);
        out<<",\"q\":["<<q.w<<','<<q.u.x<<','<<q.u.y<<','<<q.u.z<<']'
           <<",\"mass\":"<<c.mass()<<",\"fuel\":"<<c.fuel<<",\"energy\":"<<c.energy<<",\"watts\":"<<c.watts<<'}';
    };
    out<<"{\"mode\":\""<<modes[mode]<<"\"";
    if(twoLaunch)out<<",\"twoLaunch\":true,\"cue\":\""<<cue()<<'"';
    out<<",\"age\":"<<ticks*h
       <<",\"link\":"<<link<<",\"received\":"<<received<<",\"wing\":"<<wing
       <<",\"range\":"<<x.range<<",\"gap\":"<<x.gap<<",\"closing\":"<<x.closing
       <<",\"tilt\":"<<x.tilt<<",\"cross\":"<<x.cross<<",\"port\":"<<port
       <<",\"cleared\":"<<cleared<<",\"stopAt\":"<<stopAt
       <<",\"stroke\":"<<((joined()||mode==backing)?std::clamp(-x.gap,0.,.06):0.)
       <<",\"docks\":"<<docks<<",\"contactSpeed\":"<<contactSpeed
       <<",\"offset\":";vector(x.offset);
    out<<",\"drift\":";vector(x.drift);
    out<<",\"force\":";vector(command);
    out<<",\"a\":";sat(a);
    out<<",\"b\":";sat(b);
    out<<'}';
}
}
