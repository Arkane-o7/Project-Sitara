#include "sitara/workshop.hpp"
#include "sitara/air_step.hpp"
#include <iomanip>
#include <locale>
#include <optional>
#include <sstream>

namespace sitara::works {
namespace {
constexpr double h=.05;
constexpr double limit(double x,double low,double high) {return std::clamp(x,low,high);}
Vec3 bound(Vec3 a,double max) {const auto v=a.length();return v>max?a*(max/v):a;}
Basis geographicAt(Vec3 r) {
    const auto up=r.unit(),east=Z.cross(up).unit();
    return {east,up.cross(east),up};
}
double ascentPitch(const Rigid& body,const Basis& basis,Vec3 rel,double altitudeNow,double pressure,double acceleration){
    const auto vertical=body.s.v.dot(basis.up);
    const auto eastward=body.s.v-basis.up*vertical;
    // Regulate radial speed, then trade vertical velocity for orbital
    // speed. The pilot can take the attitude target over at any time.
    const double r=body.s.r.length();
    const double gravityLoss=data::mu/(r*r)-eastward.dot(eastward)/r;
    const double climb=limit((232000-altitudeNow)/122.,-450.,1280.);
    const double command=gravityLoss+(climb-vertical)*.018;
    const double control=scalar::asin(limit(command/acceleration,-.92,1.))/rad;
    const double turn=90.-std::min(90.,std::max(0.,altitudeNow-350.)*.002);
    auto pitch=std::max(control,turn);
    if(altitudeNow>45000)pitch=control;
    if(pressure>10000) {
        const double path=scalar::asin(limit(rel.unit().dot(basis.up),-1,1))/rad;
        pitch=limit(pitch,path-12.,path+12.);
    }
    return pitch;
}
void xyz(std::ostream& o,Vec3 v){o<<'['<<v.x<<','<<v.y<<','<<v.z<<']';}
void quat(std::ostream& o,Quaternion q){o<<'['<<q.w<<','<<q.u.x<<','<<q.u.y<<','<<q.u.z<<']';}
} // namespace

double Design::payloadMass() const {
    // Each launch mass includes the adapter and any payload fairing.
    constexpr double loads[]={1600,5000,8100,14700,1600,1600,1600,90,350,1100,12000};
    return loads[payload];
}
double Design::payloadLength() const {
    constexpr double lengths[]={6.8,3.7,6.3,10.8,6.8,6.8,6.8,1.9,2.5,4.7,12.4};
    return lengths[payload];
}
double Design::payloadDiameter() const {
    constexpr double sizes[]={4,4,4,4,4,4,4,1.2,1.2,2.4,5.4};
    return sizes[payload];
}
double Design::base(unsigned index) const {
    double z=0;
    for(unsigned i=0;i<index;++i)z+=stages[i].length();
    return z;
}
double Design::height() const {return base(stages.size())+payloadLength();}

Mass Workshop::mass() const {
    if(capsule.active())return capsule.properties();
    if(landing.active())return {payload(),Z*Descent::foot,{1180.,1180.,1090.}};
    if(expedition.active)return {probeDry+expedition.propellant,Z*1.55,{1230.,1140.,940.}};
    // Axially stacked cylinders and mirrored solids around the wet centre.
    Mass m{};
    auto add=[&](double kg,Vec3 p,double radius,double length) {
        m.kg+=kg;
        m.centre=m.centre+p*kg;
        const double tilt=kg*(length*length/12+radius*radius/4);
        m.inertia = m.inertia + Vec3{tilt,tilt,.5*kg*radius*radius}
                    + (Vec3{1,1,1}*p.dot(p)-product(p,p))*kg;
    };
    double z=design.base(active);
    for(unsigned i=active;i<fuel.size();++i) {
        const auto& stage=design.stages[i];
        stage.pieces(fuel[i],[&](double kg,double base,double r,double span) {
            add(kg,Z*(z+base),r,span);
        });
        z+=stage.length();
    }
    if(design.payload==6){
        // Resolve the three payload masses separately so their actual
        // lever arms survive the split, including spin-induced velocity.
        add(580.,Z*(z+1.25),1.65,2.5);
        if(!busLink){
            add(220.,Z*(z+3.4),.78,1.3);
            add(800.,Z*(z+2.75),2.08,6.8);
        }
    }else add(payload(),Z*(z+.5*design.payloadLength()),.45*design.payloadDiameter(),design.payloadLength());
    const auto& side=design.booster();
    for(int i=0;i<solids;++i)add(side.dry+solidFuel,design.station(i),side.radius,side.span);
    m.centre=m.centre/m.kg;
    m.inertia=m.inertia-(Vec3{1,1,1}*m.centre.dot(m.centre)-product(m.centre,m.centre))*m.kg;
    return m;
}

void Workshop::prepare(Design candidate,int epoch,long long firstTick) {
    *this=Workshop{};
    start=epoch;
    departure=firstTick;
    design=std::move(candidate);
    coreTrigger=design.coreDelay<0?-1:design.coreDelay*20;
    for(const auto& s:design.stages)fuel.push_back(s.loaded());
    solids=design.pairs*2;
    solidFuel=solids?design.booster().load:0.;
    const auto m=mass();
    const auto site=launchFrame(world());
    const auto r=site.up*(data::radius+data::deck+m.centre.z);
    const auto q=installation(site);
    body={{r,spin.cross(r)},{q,q.back(spin)}};
    startMass=m.kg;
    peak=altitude();
    sample();
    const auto& first=design.stages.front();
    const auto air=atmosphere(peak).pressure/101325.;
    const auto liquid=liquidEnabled()?first.exhaust(air)*first.rate():0.;
    lift=(liquid+solids*design.booster().flow()*design.booster().jet(air))/(g0*startMass);

    // Ideal vacuum delta-v. Resolve parallel and serial burns in event order.
    double kg=startMass;
    auto burn=[&](double liquid,double solid,double exhaust) {
        if(liquid+solid<=0)return;
        const double next=kg-liquid-solid;
        estimate+=(liquid*exhaust+solid*design.booster().jet(0))/(liquid+solid)*scalar::log(kg/next);
        kg=next;
    };
    for(unsigned i=0;i<fuel.size();++i) {
        const auto& s=design.stages[i];
        double remaining=fuel[i];
        if(!i&&solids) {
            // The manual case quotes the boost-then-core ideal. During
            // flight an early light changes the overlap on the actual tick.
            const double lead=design.coreDelay<0?design.booster().duration:design.coreDelay;
            const double overlap=design.booster().duration-lead;
            burn(0,solids*design.booster().flow()*lead,0);
            const double parallel=std::min(overlap,remaining/s.rate());
            const double consumed=std::min(remaining,parallel*s.rate());
            burn(consumed,solids*design.booster().flow()*parallel,s.exhaust(0));
            remaining-=consumed;
            burn(0,solids*design.booster().flow()*(overlap-parallel),0);
            kg-=solids*design.booster().dry;
        }
        burn(remaining,0,s.exhaust(0));
        kg-=s.dry();
    }
}

void Workshop::drop() {
    const auto before=mass();
    const auto old=body;
    const auto q=old.att.q;
    auto separate=[&](Vec3 p,Vec3 impulsePerKg) {
        const auto offset=p-before.centre;
        return State{old.s.r+q.apply(offset),
                     old.s.v+q.apply(old.att.rate.cross(offset)+impulsePerKg)};
    };
    Vec3 reaction{};
    if(solids) {
        for(int n=0;n<solids;++n) {
            const auto pos=design.station(n);
            const auto ejection=(pos-Z*design.booster().centre).unit()*3.5-Z*1.2;
            const auto kg=design.booster().dry+solidFuel;
            reaction=reaction-ejection*kg;
            debris.push_back({separate(pos,ejection),q,old.att.rate,kg,10.*(design.booster().radius/1.6)*(design.booster().radius/1.6),design.booster().centre,-1-n,time()});
        }
        solids=0;
    } else {
        const auto& s=design.stages[active];
        const auto kg=s.dry()+fuel[active];
        const double centre=s.centroid(fuel[active]);
        const auto impulse=s.joint?s.ring().release:2.2;
        reaction=Z*(impulse*kg);
        debris.push_back({separate(Z*(design.base(active)+centre),-Z*impulse),q,
                          old.att.rate,kg,12.*s.scale()*s.scale(),centre,int(active),time()});
        fuel[active++]=0;
        thrust=throttle=0;
    }
    const auto after=mass();
    body.s=separate(after.centre,reaction/after.kg);
    sample();
}

void Workshop::deploy() {
    const auto before=mass();
    const auto old=body;
    const auto q=old.att.q;
    const double bay=design.height()-.5*design.payloadLength();
    Vec3 recoil{};
    const auto separate=[&](Vec3 p,Vec3 impulse,double kg) {
        recoil=recoil-impulse*kg;
        const auto offset=p-before.centre;
        return State{old.s.r+q.apply(offset),old.s.v+q.apply(old.att.rate.cross(offset)+impulse)};
    };
    twins.mode=Twins::departing;
    twins.a.body={separate(Z*(bay-1.05),Z*.85,220.),old.att};
    const auto second=q*Quaternion::about(Y,pi);
    twins.b.body={separate(Z*(bay+1.05),Z*1.19,220.),{second,second.back(q.apply(old.att.rate))}};
    for(int i:{-1,1}){
        const auto half=separate(Z*bay+X*i,X*(i*2.2),400.);
        debris.push_back({half,q,old.att.rate+Y*(i*.23),400.,9.,bay,i<0?100:101,time()});
    }
    const auto after=mass();
    body.s=separate(after.centre,recoil/after.kg,0.);
    bank=lever=0;
    stick={};
    inserted=assisted=true;
    thrust=throttle=0;
}

// A plan is a closed-loop flight command, never a velocity edit. Forecast
// and execution both use advance(), including torque, gravity and depletion.
double Workshop::reserve() const {
    if(capsule.active())return 0;
    if(landing.active())return landing.reserve();
    if(expedition.active)return expedition.reserve();
    if(fuel.empty())return 0;
    const auto kg=mass().kg;
    return design.stages[active].exhaust(0)*scalar::log(kg/(kg-fuel[active]));
}

void Workshop::finishBurn(Burn::Mode mode) {
    burn.mode=mode;
    burn.finish=tick;
    if(burn.planetary){
        if(mode==Burn::complete&&burn.injection)expedition.separate(*this);
        else if(expedition.active){
            expedition.initial=body.att.q;
            load=0;
        }
    }else if((mode==Burn::complete&&burn.injection)||burn.braking)voyage.begin(*this);
    lever=0;
    throttle=0;
    thrust=0;
}

void Workshop::armBurn(int delay,Vec3 change) {
    burn={Burn::turning,change,tick+20*delay};
    stick={};
    bank=lever=0;
    throttle=thrust=0;
    inserted=assisted=true;
}

void Workshop::throughBurn() {
    while(!done() && burn.running())advance();
}

void Workshop::pass(int n){
    while(n>0&&!done()){
        if(capsule.active()){capsule.advance(*this,n);return;}
        if(landing.active()){landing.advance(*this,n);return;}
        if(expedition.active){expedition.advance(*this,n);return;}
        if(voyage.active&&!burn.running()){
            voyage.advance(*this,n);
            return;
        }
        advance();
        --n;
    }
}

// Where guidance would point at this instant with the selected power.
// Reading the cue never steers the vehicle, changes power or advances time.
double Workshop::cue() const {
    if(inserted||burn.running()||voyage.active||expedition.active||landing.active()||
       capsule.active()||twins.flying()||lab.active()||done())return pitch;
    const auto& stage=design.stages[active];
    const auto air=atmosphere(altitude());
    const double ratio=air.pressure/101325.;
    const auto solid=solids*design.booster().jet(ratio)*std::min(solidFuel,design.booster().flow()*h)/h;
    const double liquid=liquidEnabled()?stage.exhaust(ratio)*std::min(fuel[active],stage.rate()*(lever*.01)*h)/h:0.;
    const auto acceleration=(liquid+solid)/mass().kg;
    if(acceleration<=0)return pitch;
    const auto rel=body.s.v-spin.cross(body.s.r)-windAt(body.s.r,world(),data::wind);
    return limit(ascentPitch(body,geographicAt(body.s.r),rel,altitude(),.5*rel.dot(rel)*air.rho,acceleration),-90.,90.);
}

void Workshop::advance() {
    if(capsule.active()){capsule.advance(*this,1);return;}
    if(landing.active()){landing.advance(*this,1);return;}
    if(expedition.active){expedition.advance(*this,1);return;}
    const auto m=mass();
    const auto previous=body;
    const auto& stage=design.stages[active];
    const auto basis=geographicAt(body.s.r);
    const auto altitudeNow=altitude(), t=world();
    const auto rel=body.s.v-spin.cross(body.s.r)-windAt(body.s.r,t,data::wind);
    const auto air=atmosphere(altitudeNow);
    pressure=.5*rel.dot(rel)*air.rho;
    peakQ=std::max(peakQ,pressure);
    const auto airRatio=air.pressure/101325.;
    const double solidSpent=solids?std::min(solidFuel,design.booster().flow()*h):0.;
    boosterThrust=solids*design.booster().jet(airRatio)*solidSpent/h;
    const auto full=stage.rate()*stage.exhaust(airRatio);
    if(assisted && !inserted) {
        const auto el=elements(body.s,data::mu,data::radius);
        if(el.bound && el.periapsis>190000 && solidFuel<=0)inserted=true;
    }
    Vec3 direction{};
    const bool pointing=burn.running()&&(!burn.injection||tick>=burn.target-600);
    if(pointing) {
        const auto normal=body.s.r.cross(body.s.v).unit();
        const auto along=normal.cross(basis.up);
        const auto command=burn.request.unit();
        direction=along*command.x+basis.up*command.y+normal*command.z;
        if(burn.braking)direction=(moonAt(t).v-body.s.v).unit();
        const auto local=basis.local(direction);
        pitch=scalar::asin(limit(local.z,-1,1))/rad;
        heading=compass(scalar::atan2(local.x,local.y)/rad);
        if(altitudeNow<100000 || (burn.mode==Burn::turning && tick>burn.target+2400)
           || tick>burn.target+24000)finishBurn(Burn::stopped);
        else if(burn.mode==Burn::turning && tick>=burn.target &&
                body.att.q.apply(Z).dot(direction)>scalar::cos(.4*rad)) {
            burn.mode=Burn::firing;
            burn.ignition=tick;
        }
    }
    const bool direct=stick.live()&&!assisted&&!pointing;
    if(direct)lever=std::clamp(lever+2*stick.slew,0,100);
    throttle=burn.mode==Burn::firing?1.:inserted?0.:lever*.01;
    if(fuel[active]<=0||!liquidEnabled())throttle=0.;
    if(assisted)throttle=std::min(throttle,std::max(0.,(m.kg*g0*5.-boosterThrust)/full));
    auto spent=std::min(fuel[active],stage.rate()*throttle*h);
    if(burn.mode==Burn::firing) {
        const double residual=burn.request.length()-burn.delivered;
        const double required=-m.kg*scalar::expm1(-residual/stage.exhaust(airRatio));
        spent=std::min(spent,required);
        throttle=spent/(stage.rate()*h);
    }
    if(active==0&&spent>0&&coreLit<0)coreLit=tick;
    thrust=spent/h*stage.exhaust(airRatio);
    const double acceleration=(thrust+boosterThrust)/m.kg;
    if(assisted && !inserted && acceleration>0)
        pitch=ascentPitch(body,basis,rel,altitudeNow,pressure,acceleration);
    const Vec3 flat=basis.east*scalar::sin(heading*rad)+basis.north*scalar::cos(heading*rad);
    const auto aim=pointing?direction:flat*scalar::cos(pitch*rad)+basis.up*scalar::sin(pitch*rad);
    const auto q=body.att.q;
    const auto goal=q.back(aim);
    auto error=Z.cross(goal);
    // Avoid the zero cross product when asked to flip for a retrograde burn.
    if(pointing && goal.z<0)error=error.length()>1e-6?error.unit():Y;
    const auto rate=body.att.rate;
    const double leverArm=std::max(1.,m.centre.z-design.base(active)-1.);
    const double authority=(thrust+boosterThrust)*leverArm*.085+25000;
    const auto desired=bound(error*1.1,.14);
    auto torque=bound(product((desired-rate)*2.4,m.inertia),authority);
    Vec3 propulsive{};
    if(direct){
        const auto pair=boosterThrust>0?design.station(0):Vec3{};
        const auto arm=boosterThrust>0?(thrust*leverArm+boosterThrust*std::max(1.,m.centre.z-1.))/(thrust+boosterThrust):leverArm;
        const auto liquidSpan=stage.engines>1?1.05*stage.scale():0.;
        const auto span=boosterThrust>0?(thrust*liquidSpan+boosterThrust*std::hypot(pair.x,pair.y))/
            (thrust+boosterThrust):liquidSpan;
        torque=stick.steer(body,m,thrust+boosterThrust,arm,span,fuel[active]-spent,h,propulsive);
        spent+=std::min(fuel[active]-spent,stick.flow*h);
        const auto requested=basis.local(stick.target(body));
        pitch=scalar::asin(limit(requested.z,-1,1))/rad;
        if(std::abs(requested.z)<.9999999)heading=compass(scalar::atan2(requested.x,requested.y)/rad);
    }
    // Low angle fin lift opposes the transverse airspeed at the fin.
    // Both the force and the moment about the moving wet centre matter.
    Vec3 finForce{};
    double finDrag=0;
    if(design.stages[0].motor && air.rho>0){
        const auto flow=q.back(rel);
        for(unsigned i=active;i<design.stages.size();++i){
            const auto count=design.stages[i].fins;
            if(!count)continue;
            const auto scale=design.stages[i].scale();
            const auto lever=Z*(design.base(i)+1.34*scale-m.centre.z);
            const auto local=flow+rate.cross(lever);
            const auto transverse=Vec3{local.x,local.y,0};
            const auto area=.5*count*1.7*scale*scale;
            const auto lift=bound(transverse*(-1.05*air.rho*local.length()*area),1.1*pressure*area);
            torque=torque+lever.cross(lift);
            finForce=finForce+q.apply(lift);
            finDrag+=.044*area;
        }
    }
    const double rollMoment=std::max(500.,authority*.025);
    if(!direct)torque.z=limit((bank*.25-rate.z)*m.inertia.z*2.,-rollMoment,rollMoment);
    body.att=rotate(body.att,m.inertia,torque,h);
    const auto axis=body.att.q.apply(Z);
    const auto yaw=axis.cross(rel.unit()).length();
    const double length=design.height()-design.base(active)-(busLink?4.3:twins.flying()?3.4:0.);
    const double strapArea=design.strap?design.booster().radius*design.booster().radius:2.56;
    const double width=design.diameter(active);
    const double areaCd=(.39*pi*(.25*width*width+solids*strapArea)+.9*length*width*yaw*yaw)+finDrag;
    const auto impulse=(direct?body.att.q.apply(propulsive):axis*(thrust+boosterThrust))+finForce;
    load=(impulse+drag(air,rel,areaCd)).length()/m.kg/g0;
    peakLoad=std::max(load,peakLoad);
    if(pressure>125000 || pressure*yaw>35000 || load>12.) {torn=true;return;}

    // Hold a quarter-second emitter history, independent of render rate.
    // The original acoustic model expects ENU cm, newtons and grams/s.
    if(tick%5==0) {
        while(!soundPath.empty()&&soundPath.front()[0]<=tick-400)soundPath.pop_front();
        if(air.sound>0) {
            const double exit=boosterThrust>0?0.:design.base(active)+(stage.tank==1?1.25:0.);
            const auto p=body.s.r+q.apply(Z*exit-m.centre);
            const auto nozzle=launchFrame(t).local(p)-Z*(data::radius+data::deck);
            soundPath.push_back({tick,std::llround(nozzle.x*100),std::llround(nozzle.y*100),
                std::llround(nozzle.z*100),std::llround(thrust+boosterThrust),
                std::llround(1000*(spent+solids*solidSpent)/h)});
        }
    }
    const auto integrate=[&](State s,Vec3 force,double kg,double flow,double section) {
        return airStep(s,t,h,force,kg,flow,section,data::wind,[&](Vec3 r,double seconds) {
            return voyage.active?tides(r,seconds):Vec3{};
        });
    };
    if(twins.flying())twins.advance(t);
    body.s=integrate(body.s,impulse,m.kg,(spent+solids*solidSpent)/h,areaCd);
    for(auto& d:debris) {
        d.s=integrate(d.s,{},d.kg,0,d.areaCd);
        const auto speed=d.rate.length();
        if(speed>0)d.q=(d.q*Quaternion::about(d.rate/speed,speed*h)).unit();
    }
    std::erase_if(debris,[](const Loose& piece){return piece.s.r.length()<=data::radius;});
    ++tick;
    if(lab.active())lab.advance(*this,previous);
    fuel[active]-=spent;
    if(fuel[active]<1.e-6)fuel[active]=thrust=throttle=0;
    if(burn.mode==Burn::firing) {
        burn.delivered+=stage.exhaust(airRatio)*scalar::log(m.kg/(m.kg-spent));
        if(burn.request.length()-burn.delivered<1.e-8)finishBurn(Burn::complete);
        else if(fuel[active]<=0)finishBurn(Burn::stopped);
    }
    solidFuel-=solidSpent;
    if(solidFuel<1.e-6)solidFuel=boosterThrust=0;
    peak=std::max(peak,altitude());
    if(altitude()<=0){impact=true;return;}
    if(voyage.active&&(body.s.r-moonAt(world()).r).length()<=moonRadius){
        impact=voyage.lunarImpact=true;
        return;
    }
    if(tick<=36000 && tick%(tick<=4800?40:200)==0)sample();
    if(automatic) {
        if(solids && solidFuel==0)drop();
        if(!solids && fuel[active]==0 && active+1<fuel.size())drop();
    }
    if(meeting.running())meeting.update(*this);
    if(watch.chaser && watch.tick==tick){
        watch.at=body.s;
        watch.recorded=true;
    }
}

Workshop::Reading Workshop::reading() const {
    const auto vertical=geographicAt(body.s.r).local(body.att.q.apply(Z)).z;
    return {tick,body.s.r,(body.s.v-spin.cross(body.s.r)).length(),
        scalar::asin(limit(vertical,-1,1))/rad,pitch,load,pressure,mass().kg,active,solids};
}

void Workshop::sample() {
    // Two seconds through four minutes, ten seconds through thirty minutes,
    // plus the separation poses. Never expand ordinary flight snapshots.
    if(tick>36000||voyage.active||expedition.active||capsule.active()||landing.active())return;
    if(!history.empty()&&history.back().tick==tick)history.back()=reading();
    else history.push_back(reading());
}

void Workshop::trace(std::ostream& out) const {
    const bool current=tick<=36000&&!voyage.active&&!expedition.active&&!capsule.active()&&!landing.active();
    out<<'[';
    bool comma=false;
    auto row=[&](const Reading& s){
        if(comma)out<<',';
        out<<'['<<s.tick<<','<<s.position.x<<','<<s.position.y<<','<<s.position.z<<','
           <<s.speed<<','<<s.pitch<<','<<s.target<<','<<s.load<<','<<s.pressure<<','
           <<s.mass<<','<<s.stage<<','<<s.solids<<']';
        comma=true;
    };
    for(const auto& observation:history)
        if(!current||observation.tick!=tick)row(observation);
    if(current)row(reading());
    out<<']';
}

void Workshop::snapshot(std::ostream& out) const {
    if(design.stages.empty()){out<<"null";return;}
    const auto m=mass();
    const auto el=elements(body.s,data::mu,data::radius);
    const auto basis=geographicAt(body.s.r);
    const auto direction=basis.local(body.att.q.apply(Z));
    const auto phase=torn?"breakup":impact?"impact":capsule.recovered()?"recovered":landing.settled()?"landed":launched?"flying":"ready";
    const auto site=launchFrame(world());
    out<<"{\"phase\":\""<<phase<<"\",\"tick\":"<<tick<<",\"time\":"<<time()
       <<",\"mass\":"<<m.kg<<",\"centre\":"<<m.centre.z<<",\"length\":"<<design.height()
       <<",\"base\":"<<design.base(active)<<",\"startMass\":"<<startMass
       <<",\"payloadMass\":"<<payload()<<",\"twr\":"<<lift<<",\"deltaV\":"<<estimate
       <<",\"active\":"<<active<<",\"solids\":"<<solids<<",\"solidFuel\":"<<solidFuel
       <<",\"solidCapacity\":"<<design.booster().load<<",\"fuel\":[";
    for(unsigned i=0;i<fuel.size();++i)out<<(i?",":"")<<fuel[i];
    out<<"],\"stages\":[";
    for(unsigned i=0;i<fuel.size();++i){
        const auto& s=design.stages[i];
        out<<(i?",":"")<<"{\"dry\":"<<s.dry()<<",\"capacity\":"<<s.capacity()
           <<",\"length\":"<<s.length()<<",\"base\":"<<design.base(i)
           <<",\"flow\":"<<s.rate()<<",\"vacuum\":"<<s.exhaust(0)*s.rate();
        s.parts(out,fuel[i]);
        out<<'}';
    }
    out<<']';
    if(design.stages.front().motor){
        out<<",\"parts\":true,\"strap\":"<<design.strap<<",\"solidDuration\":"<<design.booster().duration
           <<",\"diameter\":"<<design.diameter(active)<<",\"boosterOffset\":"<<design.boosterOffset()
           <<",\"inertia\":";
        xyz(out,m.inertia);
    }
    out<<",\"thrust\":"<<thrust<<",\"boosterThrust\":"<<boosterThrust
       <<",\"throttle\":"<<throttle<<",\"lever\":"<<lever<<",\"load\":"<<load
       <<",\"pressure\":"<<pressure<<",\"maxQ\":"<<peakQ<<",\"maxLoad\":"<<peakLoad
       <<",\"height\":"<<altitude()<<",\"maxHeight\":"<<peak
       <<",\"speed\":"<<(body.s.v-spin.cross(body.s.r)).length()
       <<",\"vertical\":"<<body.s.v.dot(basis.up)<<",\"inertial\":"<<body.s.v.length()
       <<",\"pitch\":"<<scalar::asin(limit(direction.z,-1,1))/rad
       <<",\"cue\":"<<cue()<<",\"surface\":";
    xyz(out,body.s.v-spin.cross(body.s.r));
    out<<",\"target\":"<<pitch<<",\"heading\":"<<heading
       <<",\"yaw\":"<<compass(scalar::atan2(direction.x,direction.y)/rad)
       <<",\"assisted\":"<<assisted<<",\"automatic\":"<<automatic<<",\"inserted\":"<<inserted
       <<",\"apoapsis\":"<<el.apoapsis<<",\"periapsis\":"<<el.periapsis<<",\"period\":"<<el.period
       <<",\"inclination\":"<<el.inclination/rad<<",\"radius\":"<<data::radius
       <<",\"mu\":"<<data::mu<<",\"deck\":"<<data::deck<<",\"r\":";
    xyz(out,body.s.r);out<<",\"v\":";xyz(out,body.s.v);out<<",\"q\":";quat(out,body.att.q);
    if(stick.live()&&!assisted)stick.snapshot(out,body);
    out<<",\"roll\":"<<body.att.rate.z/rad<<",\"bank\":"<<bank<<",\"start\":"<<(departure<0?start:departure*.05)
       <<",\"world\":"<<world()<<",\"rotation\":"<<world()*spin.z<<",\"railYaw\":"<<data::rail_yaw;
    out<<",\"site\":";quat(out,site.rotation());out<<",\"sun\":";
    xyz(out,expedition.active?(-(planetEarth(world()).r+body.s.r)).unit():solar(world()).direction);
    out<<",\"origin\":";xyz(out,site.up*(data::radius+data::deck));
    out<<",\"reserve\":"<<reserve()<<",\"burn\":{\"status\":\""<<burn.status()
       <<"\",\"target\":"<<burn.target<<",\"ignition\":"<<burn.ignition
       <<",\"finish\":"<<burn.finish<<",\"delivered\":"<<burn.delivered<<",\"request\":";
    xyz(out,burn.request);out<<'}';
    if(meeting.mode!=Meeting::idle){out<<",\"meeting\":";meeting.snapshot(out);}
    if(design.coreDelay){
        out<<",\"ignition\":{\"delay\":"<<design.coreDelay<<",\"trigger\":"<<coreTrigger<<",\"first\":"<<coreLit;
        if(coreTrigger<0)out<<",\"prompt\":"<<design.booster().prompt*20;
        out<<'}';
    }
    if(design.payload==6)
        out<<",\"busLink\":"<<busLink<<",\"pairReady\":"<<alignedForRelease();
    out<<",\"twins\":";twins.snapshot(out);
    out<<",\"lab\":";lab.snapshot(*this,out);
    out<<",\"journey\":";voyage.snapshot(*this,out);
    if(capsule.active()){out<<",\"capsule\":";capsule.snapshot(*this,out);}
    if(landing.active()){out<<",\"landing\":";landing.snapshot(*this,out);}
    if(expedition.active){out<<",\"planet\":";expedition.snapshot(*this,out);}
    out<<",\"cloudDeck\":";xyz(out,cloudDeck(world(),data::wind));
    out<<",\"cirrusDeck\":";xyz(out,cloudDeck(world(),data::wind,cirrusHeight));
    out<<",\"padWind\":";xyz(out,site.local(windAt(site.up*data::radius,world(),data::wind)));
    out<<",\"wind\":";xyz(out,windAt(body.s.r,world(),data::wind));
    out<<",\"windSetting\":"<<data::wind<<",\"seed\":"<<data::seed<<",\"soundPath\":[";
    bool first=true;
    for(const auto& knot:soundPath)for(auto value:knot){if(!first)out<<',';out<<value;first=false;}
    out<<"],\"debris\":[";
    bool comma=false;
    for(auto& d:debris){
        out<<(comma?",":"")<<"{\"part\":"<<d.part<<",\"mass\":"<<d.kg
           <<",\"centre\":"<<d.centre<<",\"released\":"<<d.released<<",\"r\":";
        xyz(out,d.s.r);out<<",\"v\":";xyz(out,d.s.v);out<<",\"q\":";quat(out,d.q);out<<'}';
        comma=true;
    }
    out<<"]}";
}

std::string Workshop::request(std::string_view line,bool* accepted) {
    std::istringstream in{std::string(line.substr(0,512))};
    in.imbue(std::locale::classic());
    std::string command;
    in>>command;
    auto end=[&](){return in && in.peek()==std::char_traits<char>::eof();};
    std::optional<Workshop> future;
    std::vector<std::array<double,3>> track;
    std::optional<Route> course;
    std::optional<PlanetRoute> red;
    auto apply=[&]() -> const char* {
        if(line.size()>512)return "Command too long";
        if(command=="build") {
            Design next{};
            if(line.starts_with("build parts ")){
                std::string kind;
                in>>kind;
                if(const char* problem=next.fit(in))return problem;
                prepare(std::move(next),start);
                return nullptr;
            }
            int count=0, motors=0;
            if(!(in>>next.payload>>motors>>count)|| next.payload<0||next.payload>6||
               motors<0||motors>4||motors%2||count<1||count>6)return "Invalid blueprint";
            next.pairs=motors/2;
            for(int i=0;i<count;++i) {
                Stage s;
                if(!(in>>s.tank>>s.engines>>s.fill)||s.tank<1||s.tank>2||
                   s.engines<1||s.engines>4||s.fill<5||s.fill>100)return "Invalid stage";
                next.stages.push_back(s);
            }
            if(!end()){
                std::string option;
                if(!motors||!(in>>option>>next.coreDelay)||!end()||option!="light"||
                    !next.coreDelay||next.coreDelay< -1||next.coreDelay>data::booster_span)
                    return "Choose core ignition during booster flight or at liftoff";
            }
            prepare(std::move(next),start);
            return nullptr;
        }
        if(design.stages.empty())return "Build a vehicle first";
        if((command=="read"||command=="trace")&&end())return nullptr;
        if(done())return "Flight has ended";
        if(command=="clock"&&!launched) {
            int epoch=0;
            if(!(in>>epoch)||!end()||epoch<0||epoch>=86400)return "Invalid launch time";
            prepare(design,epoch);
            return nullptr;
        }
        if(command=="go"&&end()&&!launched) {
            if(lift<=1.)return "Too heavy to lift. Add engines or boosters, or reduce fuel.";
            launched=true;
            return nullptr;
        }
        if(!launched)return "Launch first";
        if(meeting.running()&&command!="step"){
            if(command=="cancel"&&end()){
                if(burn.running())finishBurn(Burn::cancelled);
                meeting.mode=Meeting::cancelled;
                return nullptr;
            }
            if(command=="nextmeet"&&end()){
                pass(meeting.next(tick)-tick);
                return nullptr;
            }
            return "Stop rendezvous before flying another manoeuvre";
        }
        if(capsule.active()&&command!="step"){
            if(capsule.touch>=0&&command!="nextentry")return "Capsule afloat";
            if(command=="nextentry"&&end()){
                const int available=std::min(2000000000-tick,144000);
                if(available<1)return "Flight limit";
                capsule.advance(*this,available,true);
                return nullptr;
            }
            if(command=="steerbank"){
                int angle{};
                if(!(in>>angle)||!end()||angle< -90||angle>90||capsule.drogues>=0)
                    return "Choose a bank from -90 to 90 degrees before deployment";
                capsule.target=angle;
                return nullptr;
            }
            if(command=="chutes"){
                int choice{};
                if(!(in>>choice)||!end()||choice<0||choice>1||capsule.mains>=0||capsule.failure)
                    return "Choose automatic or manual opening before main deployment";
                capsule.automatic=choice;
                return nullptr;
            }
            if((command=="drogues"||command=="mains")&&end())
                return capsule.open(*this,command=="mains");
            return "Use the capsule controls";
        }
        if(command=="separate"&&end())return capsule.detach(*this);
        if(command=="checkhome"||command=="home"){
            int delay{},brake{},angle{};
            if(!(in>>delay>>brake>>angle)||!end()||delay<30||delay>7200||brake<1||brake>800||
               angle< -90||angle>90)return "Choose ignition 30 to 7200 s ahead, 1 to 800 m/s and up to 90 degrees bank";
            if(design.payload!=1||active+1!=fuel.size()||solids||burn.running()||voyage.active||
               (!inserted&&lever>0)||tick>1999600000)return "Coast on the final stage with a return capsule";
            if(altitude()<100000||elements(body.s,data::mu,data::radius).periapsis<100000)
                return "Start in Earth orbit above 100 km";
            if(brake>reserve())return "Not enough propellant to brake";
            const auto arm=[&](Workshop& w){
                w.capsule.target=angle;
                w.armBurn(delay,{-double(brake),0.,0.});
            };
            auto test=*this;
            arm(test);
            test.throughBurn();
            if(test.burn.mode!=Burn::complete)return "The stack cannot finish this manoeuvre safely";
            if(auto error=test.capsule.detach(test))return error;
            if(command=="home"){arm(*this);return nullptr;}
            // Sample the executed preview itself in Earth-fixed degrees.
            const auto point=[&](){
                const auto at=footpoint(test.body.s.r,test.world());
                if(test.capsule.touch>=0)
                    track.push_back({test.capsule.site.lon/rad,test.capsule.site.lat/rad,test.capsule.site.level});
                else track.push_back({at.lon/rad,at.lat/rad,test.altitude()});
            };
            for(int i=0;i<600&&!test.done();++i){
                point();
                test.capsule.advance(test,400);
            }
            point();
            if(!test.done())return "No touchdown in this forecast. Try a stronger burn.";
            future=std::move(test);
            return nullptr;
        }
        if(command=="checkdown"||command=="descend"){
            int target{};
            if(!(in>>target)||!end())return "Choose a low point for the descent";
            if(command=="descend")return landing.releaseFrom(*this,target);
            auto test=*this;
            if(auto why=test.landing.releaseFrom(test,target))return why;
            test.landing.advance(test,360000);
            if(!test.done())return "No landing in the five-hour forecast";
            future=std::move(test);
            return nullptr;
        }
        if(landing.active()&&command!="step"){
            if(command=="nextland"&&end()){
                const int limit=std::min(2000000000-tick,landing.control==Descent::guided?360000:1200);
                if(limit<1)return "Flight limit";
                landing.advance(*this,limit,true);
                return nullptr;
            }
            if(command=="autoland"&&end()){
                landing.command={};
                landing.control=Descent::guided;
                assisted=true;
                return nullptr;
            }
            if(command=="divert"||command=="landing"){
                int forward{},right{},lift{};
                if(!(in>>forward>>right>>lift)||!end())return "Check lander controls";
                if(command=="divert"){
                    if(landing.phase!=Descent::survey||forward< -500||forward>500||
                       right< -500||right>500||lift< -500||lift>500)
                        return "Target up to five metres per second during final approach";
                    landing.control=Descent::velocity;
                    landing.command={forward*.01,right*.01,lift*.01};
                    assisted=true;
                }else{
                    if(forward< -45||forward>45||right< -45||right>45||lift<0||lift>100)
                        return "Use up to 45 degrees of tilt and 0 to 100 percent thrust";
                    landing.control=Descent::direct;
                    landing.command={forward*rad,right*rad,lift*.01};
                    assisted=false;
                    if(lift==0)load=throttle=thrust=0;
                }
                return nullptr;
            }
            return "Use the lander controls";
        }
        if(command=="red"){
            int days{},altitude{},along{},up{};
            if(!(in>>days>>altitude>>along>>up)||!end())return "Check the Mars encounter";
            const auto why=plotMars(*this,days,altitude,along,up,red.emplace(),future.emplace());
            if(why){red.reset();future.reset();}
            return why;
        }
        if(command=="retarget"){
            int intercept{},height{},angle{},x{},y{};
            if(!(in>>intercept>>height>>angle>>x>>y)||!end())return "Check the course correction";
            const auto why=refineMars(*this,intercept,height,angle,x,y,red.emplace(),future.emplace());
            if(why){red.reset();future.reset();}
            return why;
        }
        if(command=="pass"){
            int intercept{};
            if(!(in>>intercept)||!end())return "Check the encounter time";
            const auto why=afterCutoff(*this,intercept,red.emplace());
            if(why)red.reset();
            return why;
        }
        if(command=="redirect"){
            long long a{},b{},c{};
            if(!(in>>a>>b>>c)||!end())return "Check the correction vector";
            return redirect(*this,a,b,c);
        }
        if(command=="outbound"){
            int delay{};
            long long a{},b{},c{};
            if(!(in>>delay>>a>>b>>c)||!end())return "Check the departure vector";
            return leaveEarth(*this,delay,a,b,c);
        }
        if(command=="cruise"){
            int n{};
            if(!(in>>n)||!end()||n<1||!expedition.active||burn.running()||
                n>calendarEnd-tick-start*20)return "Choose a coast within the planetary tables";
            pass(n);
            return nullptr;
        }
        if(command=="capture"||command=="trycapture"){
            int speed{};
            if(!(in>>speed)||!end())return "Choose a probe braking speed";
            if(command=="capture")return capture(*this,speed);
            auto test=*this;
            if(auto error=capture(test,speed))return error;
            test.throughBurn();
            future=std::move(test);
            return nullptr;
        }
        if(expedition.active&&command!="step"&&command!="cancel"&&command!="burn")
            return "Fly the released probe using the Mars controls";
        if(command=="walk"&&end())return lab.start(*this);
        if(lab.occupied()&&command!="step")return lab.command(*this,line);
        if(command=="course"||command=="inject"){
            int a{},b{},c{};
            if(!(in>>a>>b>>c)||!end())return "Check transfer values";
            if(command=="inject")return departMoon(*this,a,b,c);
            const auto error=plotMoon(*this,a,b,c,course.emplace(),future.emplace());
            if(error){course.reset();future.reset();}
            return error;
        }
        if(command=="sail"){
            int n{};
            if(!(in>>n)||!end()||!voyage.active||burn.running()||n<1||n>12096000||
               tick>2000000000-n)return "Choose a coast of up to seven days";
            pass(n);
            return nullptr;
        }
        if(command=="checkbrake"||command=="brake"){
            int cut{};
            if(!(in>>cut)||!end())return "Choose a braking speed";
            if(command=="brake")return lunarBrake(*this,cut);
            auto test=*this;
            if(auto error=lunarBrake(test,cut))return error;
            test.throughBurn();
            if(test.done()||test.burn.mode!=Burn::complete)return "The burn cannot complete before contact";
            future=std::move(test);
            return nullptr;
        }
        if(voyage.active&&command!="step"&&command!="burn"&&command!="cancel")
            return "Use the lunar flight controls";
        if(command=="deploy" && end()){
            if(design.payload!=4 || twins.flying())return "Fit a fresh satellite pair";
            const auto orbit=elements(body.s,data::mu,data::radius);
            if(!orbit.bound || orbit.periapsis<150000 || burn.running() ||
               solids || (!inserted&&lever>0))return "Coast above a 150 km low point to deploy";
            deploy();
            return nullptr;
        }
        if(twins.flying()&&command!="step"){
            if(command=="nextpair"&&end()){
                const auto cue=twins.cue();
                if(cue.empty())return "Choose a docking action first";
                if(tick>2000000000-40000)return "Flight limit";
                // Only stop on an observed change. The same holds, thrust,
                // recoil and contact equations also drive continuous time.
                for(int n=0;n<40000&&!done()&&twins.cue()==cue;++n)advance();
                return nullptr;
            }
            if(command=="link"&&twins.mode==Twins::docked){
                int direction{};
                if(!(in>>direction)||!end()||direction< -1||direction>1)return "Invalid transfer";
                twins.link=direction;
                return nullptr;
            }
            if(command=="undock"&&end()&&twins.mode==Twins::docked){
                twins.release();
                return nullptr;
            }
            if(twins.joined()||twins.mode==Twins::damaged)return "The docking ports are locked";
            if(twins.ticks<200)return "Wait for the dispenser to clear";
            if(command=="jet"){
                int right{},forward{},up{},span{};
                if(!(in>>right>>forward>>up>>span)||!end()||span<1||span>40
                   ||right< -1||right>1||forward< -1||forward>1||up< -1||up>1)
                    return "Invalid thruster pulse";
                twins.jet={double(right),double(forward),double(up)};
                twins.jetTicks=span;
                twins.mode=Twins::manual;
                return nullptr;
            }
            if(command=="hold"&&end()){
                twins.mode=Twins::holding;
                twins.stopAt=std::max(.85,twins.measure().gap);
                twins.jetTicks=0;
                return nullptr;
            }
            if(command=="dock"&&end()){
                if(!twins.cleared || twins.measure().gap<=0)return "Wait for clearance ahead of the carrier";
                twins.mode=Twins::approach;
                twins.stopAt=0.;
                twins.jetTicks=0;
                return nullptr;
            }
            return "Use the satellite controls";
        }
        if(command=="ignite"&&end()){
            if(liquidEnabled()||burn.running()||!fuel[active])return "Core start is unavailable";
            if(!lever||inserted)return "Set liquid power before starting the core";
            coreTrigger=tick;
            return nullptr;
        }
        if(command=="preview" || command=="plan") {
            if(!liquidEnabled())return "Light the core before planning a burn";
            int delay{},forward{},up{},normal{};
            if(!(in>>delay>>forward>>up>>normal)||!end()||delay<0||delay>7200)
                return "Use a delay of 0 to 7200 seconds and whole metres per second";
            const Vec3 delta{double(forward),double(up),double(normal)};
            if(burn.running())return "Cancel the current burn first";
            if(tick>1999800000)return "Flight limit";
            const auto el=elements(body.s,data::mu,data::radius);
            if(!el.bound||el.periapsis<100000||altitude()<100000||solids||(!inserted && lever>0))
                return "Coast in orbit above 100 km with boosters released";
            if(delta.length()<1)return "Set at least one speed change";
            if(delta.length()>reserve())return "Not enough propellant in this stage";
            const auto arm=[&](Workshop& w){w.armBurn(delay,delta);};
            if(command=="preview") {
                future=*this;
                arm(*future);
                future->throughBurn();
                if(future->burn.mode!=Burn::complete) {
                    future.reset();
                    return "The stack cannot finish this manoeuvre safely";
                }
            } else arm(*this);
            return nullptr;
        }
        if(command=="burn" && end() && burn.running()) {
            throughBurn();
            return nullptr;
        }
        if(command=="cancel" && end() && burn.running()) {
            finishBurn(Burn::cancelled);
            return nullptr;
        }
        if(burn.running() && command!="step")return "Cancel the planned burn to fly manually";
        if(command=="nextcue"&&end()){
            if(stick.live()&&!assisted)return "Use the steering reference or switch to target steering";
            if(assisted||inserted||voyage.active||expedition.active||twins.flying()||lab.active())
                return "Use manual ascent controls";
            if(tick>2000000000-1800)return "Flight limit";
            const auto reached=[&](){
                const auto el=elements(body.s,data::mu,data::radius);
                return el.bound && el.periapsis>=150000;
            };
            if(reached())return "Orbit reached. Cut liquid power to coast";
            if(!automatic && ((solids&&!solidFuel)||(!solids&&!fuel[active]&&active+1<fuel.size())))
                return "Press Enter to release the empty stage";
            if(!solidFuel&&!liquidEnabled())return "Light the core or release the stage";
            if(!solidFuel&&(!lever||!fuel[active]))return "No thrust. Resume time or throttle up";
            const auto index=active;
            const int count=solids;
            const bool wet=fuel[active]>0;
            // The player commands every change. Only advance the same integrator,
            // stopping at physical transitions or a turn large enough to act on.
            const bool already=std::abs(cue()-pitch)>=6.;
            for(int i=1;i<=1800 && !done();++i){
                advance();
                if(done()||tick==coreTrigger||(coreTrigger<0&&tick==design.booster().prompt*20)||
                   solids!=count||active!=index||(solids&&!solidFuel)||
                   (wet&&!fuel[active])||(altitude()>150000&&reached()))break;
                if(i%10==0 && (i>=80||!already) && std::abs(cue()-pitch)>=6.)break;
            }
            return nullptr;
        }
        if(command=="stage"&&end()){
            if(solidFuel>0)return "Solid boosters still burning";
            if(!solids && active+1>=fuel.size())return "Last stage";
            drop();
            return nullptr;
        }
        if(command=="stick"){
            Stick next{};
            int throttleInput{},stageMode{},jets{};
            if(!(in>>next.pitch>>next.yaw>>next.roll>>next.mode>>throttleInput>>stageMode>>next.slew>>jets)
               ||!end()||next.pitch< -100||next.pitch>100||next.yaw< -100||next.yaw>100||
               next.roll< -100||next.roll>100||next.mode<0||next.mode>9||
               throttleInput<0||throttleInput>100||stageMode<0||stageMode>1||
               next.slew< -1||next.slew>1||jets<0||jets>1)return "Check stick, throttle and assist settings";
            if(voyage.active||twins.flying()||lab.active()||busLink)return "Use the active spacecraft controls";
            next.jets=jets;
            next.lock=!assisted&&stick.mode==1&&next.mode==1&&!stick.moving()?stick.lock:body.att.q;
            next.torque=stick.torque;
            next.flow=stick.flow;
            next.deflection=stick.deflection;
            stick=next;
            assisted=inserted=false;
            bank=0;
            automatic=stageMode;
            lever=throttleInput;
            if(!lever)thrust=throttle=0;
            return nullptr;
        }
        if(command=="roll") {
            if(stick.live()&&!assisted)return "Use the active stick";
            int requested=0;
            if(!(in>>requested)||!end()||requested< -1||requested>1)return "Invalid roll control";
            bank=requested;
            return nullptr;
        }
        if(command=="helm") {
            int p=0,a=0,l=0,assist=0,staging=0;
            if(!(in>>p>>a>>l>>assist>>staging)||!end()||p< -90||p>90||a<0||a>=360||
                l<0||l>100||assist<0||assist>1||staging<0||staging>1)return "Invalid flight control";
            stick={};
            pitch=p;heading=a;lever=l;assisted=assist;automatic=staging;
            if(!assisted)inserted=false;
            if(!lever)thrust=throttle=0;
            return nullptr;
        }
        if(command=="step"){
            int n=0;
            if(!(in>>n)||!end()||n<1||n>24000)return "Invalid flight duration";
            if(tick>2000000000-n)return "Flight limit";
            if(expedition.active&&n>calendarEnd-tick-start*20)return "End of the planetary tables";
            pass(n);
            return nullptr;
        }
        return "Invalid command";
    };
    const char* error=apply();
    if(accepted)*accepted=error==nullptr;
    std::ostringstream out;
    out.imbue(std::locale::classic());
    out<<std::boolalpha<<std::setprecision(16)
       <<"{\"type\":\"workshop\",\"result\":"<<(error?1:0)
       <<",\"message\":\""<<(error?error:"")<<"\",\"state\":";
    snapshot(out);
    if(command=="trace"&&!error){out<<",\"trace\":";trace(out);}
    if(future){out<<",\"preview\":";future->snapshot(out);}
    if(future&&!track.empty()){
        out<<",\"groundTrack\":[";
        for(unsigned i=0;i<track.size();++i){
            const auto& at=track[i];
            out<<(i?",":"")<<'['<<at[0]<<','<<at[1]<<','<<at[2]<<']';
        }
        out<<']';
    }
    if(course){out<<",\"course\":";course->snapshot(out);}
    if(red){out<<",\"planetRoute\":";red->snapshot(out);}
    out<<'}';
    return out.str();
}
}
