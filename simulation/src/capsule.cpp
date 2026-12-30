#include "sitara/workshop.hpp"
#include "sitara/air_step.hpp"
#include <ostream>

namespace sitara::works {
namespace {
constexpr double h=.05;
constexpr double coverMass=data::cover_kg+2*data::chute_mass[CoverLines];
constexpr double pilotMass=2*data::chute_mass[Drogues]+3*data::chute_mass[Pilots];
Vec3 inflow(State s,double time){
    return s.v-spin.cross(s.r)-windAt(s.r,time,data::wind);
}
// Controlled trim. Unlike the crew mission, this vehicle has a limited
// tracking rate instead of independently fired attitude jets.
Attitude aim(Quaternion q,State s,Vec3 relative,Air air,double bank,bool lines,double hang){
    const auto axis=(-relative).unit();
    // Carry the previous heading through vertical descent, where the
    // horizontal air-relative velocity can be close to zero.
    auto side=lines?axis.cross(q.apply(Y)):axis.cross(s.r.unit());
    if(side.dot(side)<1.e-8)side=Z.cross(axis);
    if(side.dot(side)<1.e-8)return {q,{}};
    side=side.unit();
    const auto lift=side.cross(axis);
    const auto radial=lines?lift:lift*scalar::cos(bank)+side*scalar::sin(bank);
    const auto angle=lines?-hang:entryTrim(air,relative.length());
    const auto nose=axis*scalar::cos(angle)+radial*scalar::sin(angle);
    const auto x=radial.cross(nose).unit();
    auto diff=q.inverse()*Basis{x,nose.cross(x),nose}.rotation();
    if(diff.w<0)diff=diff*(-1);
    const double turn=std::min(18.*rad*h,2*scalar::atan2(diff.u.length(),diff.w));
    const auto direction=diff.u.unit();
    return {(q*Quaternion::about(direction,turn)).unit(),direction*(turn/h)};
}
}

double Capsule::mass() const {
    return gross-(drogues>=0?coverMass:0.)-(mains>=0?pilotMass:0.)-
           (touch>=0&&mains>=0?3*data::chute_mass[Mains]:0.);
}

Mass Capsule::properties() const {
    const auto kg=mass();
    double shift=0.,second=0.;
    const auto shed=[&](double weight,double lever){
        shift+=weight*lever;
        second+=weight*lever*lever;
    };
    // The equivalent suspended body includes each pack until cutaway.
    // Removing mass high in the crown moves the retained centre down.
    if(drogues>=0){
        shed(data::cover_kg,data::cover_rise);
        shed(2*data::chute_mass[CoverLines],data::chute_station[CoverLines]);
    }
    if(mains>=0){
        shed(2*data::chute_mass[Drogues],data::chute_station[Drogues]);
        shed(3*data::chute_mass[Pilots],data::chute_station[Pilots]);
    }
    if(touch>=0)shed(3*data::chute_mass[Mains],data::chute_station[Mains]);
    const auto tilt=6020.-second-shift*shift/kg;
    return {kg,Z*(shoulder-shift/kg),{tilt,tilt,7210.}};
}

namespace {
void displace(Workshop& w,Mass before){
    const auto delta=w.mass().centre-before.centre;
    const auto& a=w.body.att;
    w.body.s.r=w.body.s.r+a.q.apply(delta);
    w.body.s.v=w.body.s.v+a.q.apply(a.rate.cross(delta));
}
}

const char* Capsule::detach(Workshop& w){
    if(active()||w.design.payload!=1||w.active+1!=w.fuel.size()||w.solids||w.voyage.active||
       w.burn.running()||w.thrust>0.)return "Finish thrust on the last stage with a return capsule";
    const auto el=elements(w.body.s,data::mu,data::radius);
    if(!el.bound||el.periapsis>45000)return "Lower the orbit below 45 km first";
    if(w.altitude()<80000)return "Separate above 80 km";
    const auto before=w.mass();
    const auto q=w.body.att.q;
    const double kg=before.kg-gross;
    const auto offset=Z*(w.design.height()-2.9+shoulder)-before.centre;
    const auto along=q.apply(offset);
    const auto delta=q.apply(w.body.att.rate.cross(offset)+Z*(.8*kg/before.kg));
    const auto discarded=State{w.body.s.r-along*(gross/kg),w.body.s.v-delta*(gross/kg)};
    const auto centre=before.centre.z-offset.z*gross/kg-w.design.base(w.active);
    w.debris.push_back({discarded,q,w.body.att.rate,kg,12.,centre,int(w.active),w.time()});
    w.body.s={w.body.s.r+along,w.body.s.v+delta};
    w.fuel[w.active]=0;
    w.inserted=false;
    w.assisted=true;
    w.load=w.lever=w.bank=0;
    w.thrust=w.throttle=0;
    w.soundPath.clear();
    patch.phase=1.54;
    patch.swell=.65;
    release=w.tick;
    phase=coast;
    return nullptr;
}

const char* Capsule::open(Workshop& w,bool main){
    if(failure||mains>=0||main!=(drogues>=0))return "Open the drogues first, then the mains";
    if(w.altitude()>12000.||w.body.s.r.dot(w.body.s.v)>=0.)return "Wait until descending below 12 km";
    const auto air=atmosphere(w.altitude());
    const auto v=inflow(w.body.s,w.world());
    const auto q=.5*air.rho*v.dot(v);
    const auto before=properties();
    if(main){
        // Estimate the extraction load at the first reef. A premature
        // transition can destroy the cluster before it fully inflates.
        const double d=data::chute_size[Mains];
        const double first=3*data::chute_cd[Mains]*pi*d*d*.25*data::reef_area[Mains];
        failure=q*first>3.8*g0*mass();
        mains=w.tick;
        phase=trio;
    }else{
        failure=q>=13000||v.length()>=.75*air.sound;
        drogues=w.tick;
        phase=dragPair;
    }
    displace(w,before);
    area=extra=spread=spreadRate=0;
    return nullptr;
}

namespace {
// The CM mesh pivot is at station 36.8 m in the authored hull.
Mass hullMass(const Workshop& w){
    auto m=w.mass();
    m.centre.z+=36.8;
    return m;
}
}
void Capsule::floatStep(Workshop& w,double span){
    const auto age=w.world()-span-touch;
    if(primary<0&&age>=data::float_auto[0])primary=age;
    if(secondary<0&&age>=data::float_auto[1]&&heel*rad>data::heel_limits[2])secondary=age;
    for(int i=0;i<6;++i){
        const double start=i<3?primary:secondary;
        if(start<0)continue;
        const double t=std::clamp((age+span-start)/data::float_seconds[i/3],0.,1.);
        bags[i]=t*t*(3.-2.*t);
    }
    const auto hydro=advanceWater(w.body,hullMass(w),patch,bags,w.world()-span,span,
                                  age,{},data::wind,data::j2);
    seaLoad=std::max(seaLoad,hydro.peakG);
    w.peakLoad=std::max(w.peakLoad,seaLoad);
    volume=hydro.hydro.volume;
    heel=hydro.tilt/rad;
    w.load=hydro.total.force.length()/w.mass().kg/g0;
    const auto air=inflow(w.body.s,w.world());
    w.pressure=.5*atmosphere(w.altitude()).rho*air.dot(air);
    heat=0.;
    shield.advance({},span);
    steady=hydro.tilt<data::heel_limits[0]&&w.body.att.rate.length()<.45?steady+1:0;
    if(age+span>=8.&&steady>=ticks(data::steady_seconds[0]))phase=splash;
    else if(age+span>=120.){phase=lost;w.impact=true;}
}

void Capsule::advance(Workshop& w,int ticks,bool single){
    const auto starting=phase;
    Rig rig;
    rig.fabric[firstDrogue].stretch=rig.fabric[firstMain].stretch=0;
    while(ticks-->0&&!w.done()){
        if(phase==water){
            ++w.tick;
            floatStep(w,h);
            if(single&&starting!=water&&w.world()-touch>=.45)return;
            continue;
        }
        const auto& body=w.body.s;
        const auto time=w.world();
        const auto height=w.altitude();
        if(height<5500.&&patch.axes.up.x==1.)patch.setOrigin(body.r,time);
        const auto air=atmosphere(height);
        auto v=inflow(body,time);
        const auto speed=v.length();
        const double vertical=body.v.dot(body.r.unit());
        const auto clearance=height-(height<12000.&&terrainCandidate(body.r,time)>0.?
            footpoint(body.r,time).level:0.);
        if(vertical<0.&&automatic&&!failure){
            if(drogues<0&&clearance<=data::cover_gate&&speed<.75*air.sound&&.5*air.rho*v.dot(v)<13000.)
                open(w,false);
            if(mains<0&&drogues>=0&&clearance<=data::pilot_gate&&(w.tick-drogues)*h>6.)
                open(w,true);
            if(drogues==w.tick||mains==w.tick)v=inflow(body,time);
        }
        bank+=std::clamp(target*rad-bank,-12*rad*h,12*rad*h);
        const auto hang=mains>=0&&!failure?data::rig_angle*std::sqrt(area):0.;
        w.body.att=aim(w.body.att.q,body,v,air,bank,drogues>=0,hang);
        const auto q=w.body.att.q;
        auto now=entryLoad(air,v,q,1.);
        w.pressure=now.q;
        w.peakQ=std::max(w.peakQ,now.q);
        if(drogues<0&&vertical<0&&height<=120000.&&phase==coast)phase=entry;
        if(phase==entry&&now.heat>=data::blackout_flux)phase=hot;
        if(phase==hot&&speed<3000.)phase=braking;
        const double kg=mass();
        if(drogues>=0&&!failure){
            const bool main=mains>=0;
            const unsigned i=main?firstMain:firstDrogue;
            const auto age=(w.tick-(main?mains:drogues))*h-(main?1.8:1.4);
            area=rig.fabric[i].fill=rig.openingAt(i,age);
            extra=(main?3:2)*rig.areaCd(i);
            // Approximate divergence of a symmetric cluster. The opening
            // load excites a damped swing. Area remains referenced to the
            // nominal diameter, independent of this estimated spread.
            const double ratio=now.q*extra/(kg*g0);
            const double equilibrium=(main?.34:.24)*std::sqrt(area)+
                (main?.12:.045)*std::clamp(ratio-1.,0.,1.5);
            const double frequency=main?.57:1.15;
            spreadRate+=h*(frequency*frequency*(equilibrium-spread)-.48*frequency*spreadRate);
            spread=std::clamp(spread+h*spreadRate,0.,.72);
            if(main&&clearance<150.)phase=final;
        }
        const auto aero=[&](Air gas,Vec3 rel){
            const auto l=entryLoad(gas,rel,q,1.);
            return drogues<0?l.force:l.incident*l.drag+drag(gas,rel,extra);
        };
        w.load=aero(air,v).length()/kg/g0;
        maxLoad=std::max(maxLoad,w.load);
        w.peakLoad=std::max(w.peakLoad,w.load);
        if(drogues>=0&&w.load>8.){failure=true;area=extra=0;}
        heat=now.heat;
        peakHeat=std::max(peakHeat,heat);
        const auto start=body;
        const auto solve=[&](double span){
            return rk4(start,0.,span,[&](State at,double offset){
                const auto gas=atmosphere(at.r.length()-data::radius);
                return State{at.v,attraction(at.r,data::j2)+aero(gas,inflow(at,time+offset))/kg};
            });
        };
        w.body.s=solve(h);
        ++w.tick;
        auto& next=w.body.s;
        w.peak=std::max(w.peak,w.altitude());
        const auto surfaceAt=[&](State s,double dt){
            const auto point=footpoint(s.r,time+dt);
            if(point.chart.kind==SurfaceKind::Ocean)return patch.sample(s.r,time+dt);
            return SeaSample{s.r.unit(),s.r.unit(),{},point.level,s.r.length()-data::radius-point.level};
        };
        const auto contact=[&](State s,double dt){
            return hullContact({s,w.body.att},hullMass(w),surfaceAt(s,dt)).gap<=0.;
        };
        if(w.altitude()<9500.&&next.v.dot(next.r)<0&&
           w.altitude()<=4.+terrainCandidate(next.r,time+h)&&contact(next,h)){
            double low=0.,high=h;
            for(int i=0;i<20;++i){
                const auto mid=(low+high)*.5;
                const auto candidate=solve(mid);
                if(contact(candidate,mid)){high=mid;next=candidate;}
                else low=mid;
            }
            early=h-high;
            site=footpoint(next.r,w.world());
            const auto sample=surfaceAt(next,high);
            site.level=sample.level;
            hit=hullContact(w.body,hullMass(w),sample);
            gap=hit.gap;
            this->vertical=next.v.dot(next.r.unit());
            const bool safe=!failure&&mains>=0&&area>.9&&this->vertical>=-11.&&hit.normalSpeed<=data::impact_limit;
            phase=!safe?lost:site.chart.kind==SurfaceKind::Ocean?water:landfall;
            w.impact=phase!=water;
            if(phase==water){
                const auto before=properties();
                touch=w.world();
                displace(w,before);
                area=extra=0;
                // Cut away the released pilot and mains. Their subsequent
                // free drift is outside this short uncrewed recovery.
                w.debris.clear();
                const double rest=early;
                early=0.;
                floatStep(w,rest);
                continue;
            }
        }
        const auto flow=inflow(next,w.world());
        now.heat=.5*(heat+entryHeat(atmosphere(w.altitude()),flow.length()));
        shield.advance(now,h-early);
        if(!shield.left()||w.load>12.){phase=lost;w.torn=true;}
        for(auto& d:w.debris){
            d.s=airStep(d.s,time,h-early,{},d.kg,0.,d.areaCd,data::wind,
                        [](Vec3,double){return Vec3{};});
            const double rate=d.rate.length();
            if(rate>0)d.q=(d.q*Quaternion::about(d.rate/rate,rate*(h-early))).unit();
        }
        std::erase_if(w.debris,[](const Loose& p){return p.s.r.length()<=data::radius;});
        if(single){
            // Stop after line stretch and inflation so the player can see
            // what opened. Keep normal stepping and prediction identical.
            if(!automatic&&!failure&&mains<0&&w.altitude()<=12000.&&w.tick%200==0)return;
            if(phase==starting)continue;
            if(phase==hot&&heat<180000.&&heat>=peakHeat)continue;
            if((phase==dragPair||phase==trio)&&!failure&&area<1.)continue;
            return;
        }
    }
}

void Capsule::snapshot(const Workshop& w,std::ostream& out) const {
    constexpr const char* labels[]={"packed","coast","entry","hot","braking","drogues","mains","final","water","splash","landfall","lost"};
    const auto here=site.chart.kind!=SurfaceKind::Unknown?site:footpoint(w.body.s.r,w.world());
    out<<"{\"mode\":\""<<labels[phase]<<"\",\"release\":"<<release
       <<",\"drogues\":"<<drogues<<",\"mains\":"<<mains<<",\"automatic\":"<<automatic
       <<",\"failure\":"<<failure<<",\"area\":"<<area<<",\"sails\":"<<(failure||touch>=0?0:mains>=0?3:drogues>=0?2:0)
       <<",\"diameter\":"<<(mains>=0?data::chute_size[Mains]:data::chute_size[Drogues])
       <<",\"spread\":"<<spread<<",\"hang\":"<<hit.angle/rad<<",\"touch\":"<<touch
       <<",\"contactVertical\":"<<vertical<<",\"normal\":"<<hit.normalSpeed<<",\"contactGap\":"<<gap
       <<",\"swell\":"<<patch.swell<<",\"wavePhase\":"<<patch.phase<<",\"origin\":["
       <<patch.axes.up.x<<','<<patch.axes.up.y<<','<<patch.axes.up.z<<']'
       <<",\"impactLoad\":"<<seaLoad<<",\"volume\":"<<volume<<",\"heel\":"<<heel
       <<",\"steady\":"<<steady<<",\"primary\":"<<primary<<",\"secondary\":"<<secondary
       <<",\"floats\":[";
    if(touch>=0)for(unsigned i=0;i<bags.size();++i){
        const auto p=floatStation(i)-hullMass(w).centre;
        out<<(i?",":"")<<"{\"index\":"<<i<<",\"centre\":["<<p.x<<','<<p.y<<','<<p.z
           <<"],\"radius\":"<<floatRadius(i,bags[i])<<",\"fill\":"<<bags[i]<<'}';
    }
    out<<']'
       <<",\"shield\":"<<shield.left()<<",\"heat\":"<<heat<<",\"peakHeat\":"<<peakHeat
       <<",\"skin\":"<<shield.skin<<",\"maxLoad\":"<<maxLoad
       <<",\"bank\":"<<bank/rad<<",\"target\":"<<target
       <<",\"latitude\":"<<here.lat/rad<<",\"longitude\":"<<here.lon/rad
       <<",\"level\":"<<here.level<<",\"nearShore\":"<<here.chart.nearShore
       <<",\"ocean\":"<<(here.chart.kind==SurfaceKind::Ocean)
       <<",\"sunElevation\":"<<scalar::asin(std::clamp(w.body.s.r.unit().dot(solar(w.world()).direction),-1.,1.))/rad
       <<'}';
}
}
