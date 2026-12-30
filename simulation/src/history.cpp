#include "sitara/history.hpp"
#include "sitara/air_step.hpp"
#include "sitara/arrival.hpp"
#include "sitara/escape.hpp"
#include <charconv>
#include <iomanip>
#include <locale>
#include <sstream>

namespace sitara::history {
namespace {
constexpr double h=.05;
constexpr double highMass=4*271.;
constexpr double patMass=12600.,tvMass=7000.+19000.+12500.+4520.+highMass+753.;
constexpr double tvUpper=tvMass-26000.;
constexpr double patCharge=1750.+465.;
constexpr double axisRatio=.8571673007021123; // 31 degrees
double ease(double x) {
    x=std::clamp(x,0.,1.);
    return x*x*(3.-2*x);
}
Basis vertical(Vec3 r) {
    const auto up=r.unit(),east=Z.cross(up).unit();
    return {east,up.cross(east),up};
}
double height(State s) {return s.r.length()-data::radius;}
Vec3 throughAir(State s,double t,double east) {
    return s.v-spin.cross(s.r)-windAt(s.r,t,-east);
}
struct Source {double burnt{},impulse{};};
// Integral of the effective thrust profile. H07 Table 2 constrains total
// impulse and duration. The short upper group is an independent estimate.
template<unsigned N>
double integrated(double t,const double (&x)[N],const double (&y)[N]) {
    double total=0,part=0;
    for(unsigned i=1;i<N;++i) {
        const double span=x[i]-x[i-1],u=std::clamp((t-x[i-1])/span,0.,1.);
        total+=span*(y[i]+y[i-1])*.5;
        part+=span*u*(y[i-1]+u*.5*(y[i]-y[i-1]));
    }
    return part/total;
}
Source pat(double t) {
    constexpr double a[]={0,.09,.3,1.45,3.15,4.47,5.,6.,7.13};
    constexpr double b[]={0,.94,1,.98,.91,.73,.21,.045,0};
    constexpr double c[]={0,.06,.34,1.6,2.,2.36};
    constexpr double d[]={0,.95,1,.89,.3,0};
    const double low=integrated(t,a,b),high=integrated(t,c,d);
    return {1750.*low+465.*high,3319000.*low+465.*1940.*axisRatio*high};
}
Source airborne(double t,double pressure) {
    const auto motor=pulse(EscapeMotor::High,t,pressure/101325.);
    return {4*motor.spent,4*motor.spent*motor.exhaust*axisRatio};
}
void vec(std::ostream& o,Vec3 v) {o<<'['<<v.x<<','<<v.y<<','<<v.z<<']';}
void rot(std::ostream& o,Quaternion q) {o<<'['<<q.w<<','<<q.u.x<<','<<q.u.y<<','<<q.u.z<<']';}
bool number(std::string_view s,int& result) {
    if(s.empty())return false;
    const auto end=s.data()+s.size();
    auto v=std::from_chars(s.data(),end,result);
    return v.ec==std::errc{}&&v.ptr==end;
}
} // namespace

Basis Trial::site(double t) const {
    // GCAT SHAR RH and G19 FLP. t is elapsed in a frame whose reference
    // meridian is Greenwich at the start of each flight.
    return geographic(pad()?13.6977*rad:data::first_latitude,
                      (pad()?80.2327*rad:data::first_longitude)+spin.z*t);
}
double Trial::centre() const {
    if(!pad()&&escapeTick<0)return ((mass-tvUpper)*9.65+tvUpper*(19.4+5.3))/mass;
    if(freeTick<0)return pad()?5.7:5.3;
    return pad()?1.22:1.36;
}
Quaternion Trial::attitude() const {
    return (vertical(body.r).rotation()*Quaternion::about(Y,pitch)).unit();
}
Trial::Reading Trial::read() const {
    const auto air=atmosphere(height(body));
    const auto rel=throughAir(body,time(),eastWind);
    const auto local=site(time()).local(body.r);
    return {height(body),body.v.dot(body.r.unit()),(body.v-spin.cross(body.r)).length(),
            air.sound>0?rel.length()/air.sound:0.,.5*air.rho*rel.dot(rel),scalar::hypot(local.x,local.y)};
}
void Trial::record(const char* name,bool inWindow) {
    log.push_back({name,tick,read(),inWindow});
}
void Trial::configure(int date,int wind) {
    *this=Trial{};
    year=date;
    epoch=pad()?-267576900.:-100468500.;
    deck=pad()?8.5:12.9;
    eastWind=wind;
    mass=pad()?patMass:tvMass;
    fuel=pad()?patCharge:19000.;
    body.r=site(0).up*(data::radius+deck+centre());
    body.v=spin.cross(body.r);
    peak=height(body);
}

bool Trial::cue() const {
    if(phase==Ready)return true;
    const auto a=read();
    if(phase==Boost)
        return a.mach>=1.2&&a.mach<=1.31&&a.height>=11650&&a.height<=12800&&a.vertical>0;
    if(phase==Escape)
        return tick-escapeTick>=200&&a.vertical<=(pad()?46.:12.)&&a.vertical>=-38.&&
               a.height>(pad()?2150.:13700.)&&a.pressure<(pad()?2400.:4500.);
    if(phase==Drogue)
        return tick-dragTick>60&&a.vertical<0&&a.height<=(pad()?1870.:2470.)&&a.height>=700.;
    return false;
}

void Trial::separate(const char* name,double retained,double pieceCentre,double area,double relative) {
    const double shed=mass-retained;
    const auto q=attitude();
    const auto axis=q.apply(Z);
    const double offset=pieceCentre-centre();
    const auto r=axis*offset,v=axis*(relative*retained/mass);
    debris.push_back({name,{body.r+r,body.v+v},q,shed,area,pieceCentre,time()});
    body.r=body.r-r*(shed/retained);
    body.v=body.v-v*(shed/retained);
    mass=retained;
    thrust=flow=0;
}

void Trial::advance() {
    const double t=time();
    const auto a=read();
    const auto air=atmosphere(a.height);
    const auto local=vertical(body.r);
    const auto rel=throughAir(body,t,eastWind);
    const double over=local.east.dot(rel),up=local.up.dot(rel);
    const double since=(tick-escapeTick)*h;
    thrust=flow=opened=size=0;
    const double machBump=ease((a.mach-.72)/.33)*(1-ease((a.mach-1.14)/.65));
    double section=9.2;
    if(phase==Boost) {
        // Estimated effective AR6 stage with pressure recovery. Terminate
        // at exhaustion if the player never sends the escape command.
        flow=std::min(278.,fuel/h);
        thrust=flow*(2620.+155.*(1-air.pressure/101325.));
        section=5.55+10.3*machBump;
        target=std::clamp((27.*ease((t-7.)/54.)+trim)*rad,-.25,.8);
    } else if(phase==Escape) {
        const auto before=pad()?pat(since):airborne(since,air.pressure);
        const auto after=pad()?pat(since+h):airborne(since+h,air.pressure);
        flow=std::min(fuel,std::max(0.,after.burnt-before.burnt))/h;
        thrust=(after.impulse-before.impulse)/h;
        section=(pad()?4.32:8.5)+3.1*machBump;
        target=pad()?rad*10.5*ease((since-.9)/.42):scalar::atan2(over,std::max(10.,up));
        if(since>4.)target=std::clamp(scalar::atan2(over,std::max(10.,up)),-1.55,1.55);
    } else {
        // Capsule heat shield into flow. Reduce aerodynamic authority at
        // the apex, then let the risers support the crown.
        target=scalar::atan2(-over,std::max(13.,-up));
        if(phase==Drogue) {
            const double age=(tick-dragTick)*h;
            opened=.22*ease((age-.25)/.65)+.78*ease((age-3.)/1.6);
            size=pad()?6.3:5.8;
            section+=2*(pad()?.59:.535)*pi*size*size*.25*opened;
        } else if(phase==Main) {
            const double age=(tick-mainTick)*h;
            const double reefed=pad()?.11:.055;
            opened=reefed*ease((age-.5)/1.8)+(1.-reefed)*ease((age-7.)/6.);
            size=pad()?31.:25.;
            section+=(pad()?2*.81:3*.68)*pi*size*size*.25*opened;
        }
    }
    // Rate-limited pitch response about local north. Trim changes the
    // thrust vector. Velocity, range and altitude are never prescribed.
    const double limit=phase==Boost?4.:phase==Escape?22.:54.;
    const double omega=phase==Boost?2.6:phase==Escape?3.:1.45;
    pitchRate=std::clamp(pitchRate+h*(omega*omega*(target-pitch)-1.7*omega*pitchRate),-limit*rad,limit*rad);
    pitch+=pitchRate*h;
    const auto axis=attitude().apply(Z);
    const auto force=axis*thrust;
    const auto loadAt=[&](double area){return (force+drag(air,rel,area)).length()/mass/g0;};
    load=loadAt(section);
    maxQ=std::max(maxQ,a.pressure);
    maxLoad=std::max(maxLoad,load);
    // The first reef can overload the lines at extraction even before
    // the mean area opens. A screening load for the game, not a rating.
    const double packedArea=pad()?.11*2*.81*pi*31*31*.25:.055*3*.68*pi*25*25*.25;
    const bool snatch=phase==Main&&tick==mainTick&&a.pressure*packedArea>3.8*g0*mass;
    if(snatch||((phase==Main||phase==Drogue)&&load>8.)) {
        record("canopy lost",false);
        const double packMass=phase==Main?(pad()?124.:186.):34.;
        separate("lines",mass-packMass,centre()+1.15,7.,1.5);
        phase=Torn;
        section=9.2;
        size=opened=0;
        load=loadAt(section);
    }
    if(tick%5==0) {
        while(!audio.empty()&&audio.front()[0]<=tick-400)audio.pop_front();
        if(thrust>0||!audio.empty()) {
            const double exit=phase==Escape?(pad()?9.1:4.8):0.;
            const auto nozzle=site(t).local(body.r+axis*(exit-centre()))-Z*(data::radius+deck);
            audio.push_back({tick,std::llround(nozzle.x*100),std::llround(nozzle.y*100),
                std::llround(nozzle.z*100),std::llround(thrust),std::llround(flow*1000)});
        }
    }
    const auto travel=[&](State s,Vec3 f,double kg,double rate,double area) {
        return airStep(s,t,h,f,kg,rate,area,-eastWind,[](Vec3,double){return Vec3{};});
    };
    const auto previous=body;
    body=travel(body,force,mass,flow,section);
    for(auto& piece:debris)piece.s=travel(piece.s,{},piece.mass,0,piece.section);
    std::erase_if(debris,[](const auto& p){return height(p.s)<0;});
    ++tick;
    mass-=flow*h;
    fuel=std::max(0.,fuel-flow*h);
    if(fuel<1.e-6)fuel=0;
    peak=std::max(peak,height(body));
    if(phase==Free&&tick-freeTick==(pad()?185:112)) {
        separate("cover",mass-58.,pad()?2.61:2.91,7.1,7.);
        record("cover away");
    }
    if(phase==Free&&tick-freeTick==(pad()?211:152)) {
        phase=Drogue;
        dragTick=tick;
        size=pad()?6.3:5.8;
        record("drogues");
    }
    if(height(body)<90.&&body.v.dot(body.r)<0.) {
        auto ground=footpoint(body.r,time());
        if(height(body)>ground.level+centre())return;
        // Stop at the first contact within the final tick, including on
        // a fast descent. The command clock retains its integer index.
        double low=0.,high=h;
        const double length=centre();
        for(int n=0;n<20;++n) {
            const double dt=.5*(low+high);
            const auto candidate=airStep(previous,t,dt,force,mass+flow*h,flow,section,-eastWind,
                                         [](Vec3,double){return Vec3{};});
            const auto surface=footpoint(candidate.r,t+dt);
            if(height(candidate)>surface.level+length)low=dt;
            else {high=dt;body=candidate;ground=surface;}
        }
        early=h-high;
        mass+=flow*early;
        fuel+=flow*early;
        level=ground.level;
        inWater=ground.chart.kind==SurfaceKind::Ocean;
        nearShore=ground.chart.nearShore;
        const auto end=read();
        phase=phase==Main&&-end.vertical<=11.?Landed:Impact;
        record(phase==Landed?(inWater?"splashdown":"landfall"):"hard impact",phase==Landed&&inWater);
        thrust=flow=0;
    }
}

std::string Trial::request(std::string_view line) {
    if(line.starts_with("setup ")) {
        int date,wind;
        auto args=line.substr(6);
        const auto sep=args.find(' ');
        if(sep==args.npos||!number(args.substr(0,sep),date)||(date!=2018&&date!=2023)||
           !number(args.substr(sep+1),wind)||wind < -12||wind>16)
            return response("Choose 2018 or 2023 and a wind between -12 and 16 m/s");
        configure(date,wind);
    } else if(!year)return response("Choose a test flight");
    else if(line=="read")return response();
    else if(line=="fire"&&phase==Ready) {
        phase=pad()?Escape:Boost;
        if(pad()){escapeTick=0;abortOK=true;}
        record(pad()?"pad escape":"lift-off");
    } else if(line.starts_with("trim ")&&phase==Boost) {
        int degrees;
        if(!number(line.substr(5),degrees)||degrees<-16||degrees>16)
            return response("Trim is limited to 16 degrees each way");
        trim=degrees;
    } else if(line=="escape"&&phase==Boost&&tick>=120) {
        abortOK=cue();
        record("airborne escape",abortOK);
        separate("stage",tvUpper,9.65,10.,-2.5);
        phase=Escape;
        escapeTick=tick;
        fuel=highMass;
    } else if(line=="separate"&&phase==Escape&&tick-escapeTick>=(pad()?144:60)) {
        releaseOK=cue();
        record("capsule free",releaseOK);
        const double keep=pad()?4000.:4520.;
        const double tower=(mass*centre()-keep*(pad()?1.22:1.36))/(mass-keep);
        separate("tower",keep,tower,14.,4.8);
        phase=Free;
        freeTick=tick;
        fuel=0;
    } else if(line=="mains"&&phase==Drogue&&tick-dragTick>=20) {
        mainOK=cue();
        record("mains",mainOK);
        separate("drogues",mass-34.,centre()+1.2,pad()?36.:28.,2.);
        phase=Main;
        mainTick=tick;
        opened=0;
        size=pad()?31.:25.;
    } else if((line.starts_with("step ")||line.starts_with("watch "))&&!done()&&phase!=Ready) {
        const bool watch=line.starts_with("watch ");
        int steps;
        if(!number(line.substr(watch?6:5),steps)||steps<1||steps>20000)
            return response("Choose a duration from one to 20000 ticks");
        for(int i=0;i<steps&&!done();++i) {
            if(watch&&cue())break;
            advance();
        }
    } else return response("This action is unavailable in the current phase");
    return response();
}

std::string Trial::response(std::string_view error) const {
    constexpr const char* phases[]={"ready","boost","escape","free","drogue","main","torn","landed","impact"};
    std::ostringstream o;
    o.imbue(std::locale::classic());
    o<<std::boolalpha<<std::setprecision(16);
    o<<"{\"type\":\"history\",\"result\":"<<(!error.empty()?1:0)<<",\"message\":\""<<error<<"\",\"state\":";
    if(!year)return o.str()+"null}";
    const auto a=read();
    const auto padFrame=site(time());
    const auto below=a.height<1600.?footpoint(body.r,time()):Footpoint{};
    const auto sun=Quaternion::about(Z,-spin.z*epoch).apply(solar(world()).direction);
    const bool clear=site(time()).east.dot(body.r)>400.;
    const bool won=phase==Landed&&abortOK&&releaseOK&&mainOK&&clear&&inWater;
    const auto stats=[&](Reading m) {
        o<<",\"height\":"<<m.height<<",\"speed\":"<<m.speed<<",\"vertical\":"<<m.vertical
         <<",\"mach\":"<<m.mach<<",\"pressure\":"<<m.pressure<<",\"range\":"<<m.range;
    };
    o<<"{\"year\":"<<year<<",\"phase\":\""<<phases[phase]<<"\",\"tick\":"<<tick
     <<",\"escapeTick\":"<<escapeTick<<",\"freeTick\":"<<freeTick<<",\"dragTick\":"<<dragTick
     <<",\"mainTick\":"<<mainTick<<",\"time\":"<<time()<<",\"windSetting\":"<<-eastWind
     <<",\"cue\":"<<cue()<<",\"abortOK\":"<<abortOK<<",\"releaseOK\":"<<releaseOK
     <<",\"overOcean\":"<<(below.chart.kind==SurfaceKind::Ocean)<<",\"railYaw\":"<<data::rail_yaw
     <<",\"inWater\":"<<inWater<<",\"nearShore\":"<<nearShore<<",\"level\":"<<level
     <<",\"mainOK\":"<<mainOK<<",\"won\":"<<won<<",\"clear\":"<<clear<<",\"mass\":"<<mass
     <<",\"thrust\":"<<thrust<<",\"fuel\":"<<fuel<<",\"load\":"<<load<<",\"trim\":"<<trim
     <<",\"maxQ\":"<<maxQ<<",\"maxLoad\":"<<maxLoad<<",\"maxHeight\":"<<peak
     <<",\"centre\":"<<centre()<<",\"target\":"<<90-target/rad<<",\"pitch\":"<<90-pitch/rad
     <<",\"area\":"<<opened<<",\"diameter\":"<<size<<",\"sails\":"<<(size>0?(size<10||pad()?2:3):0)
     <<",\"grid\":"<<(escapeTick<0?0.:ease((tick-escapeTick)*h/.525))
     <<",\"east\":"<<padFrame.east.dot(body.r)<<",\"north\":"<<padFrame.north.dot(body.r);
    stats(a);
    o<<",\"r\":";vec(o,body.r);o<<",\"v\":";vec(o,body.v);o<<",\"q\":";rot(o,attitude());
    o<<",\"site\":";rot(o,padFrame.rotation());o<<",\"sun\":";vec(o,sun);
    o<<",\"radius\":"<<data::radius<<",\"deck\":"<<deck<<",\"rotation\":"<<time()*spin.z
     <<",\"world\":"<<time()<<",\"seed\":"<<data::seed<<",\"origin\":";
    vec(o,padFrame.up*(data::radius+deck));
    o<<",\"landscape\":";vec(o,launchFrame(time()).up*(data::radius+data::deck));
    o<<",\"reference\":";rot(o,launchFrame(time()).rotation());
    o<<",\"wind\":";vec(o,windAt(body.r,time(),-eastWind));
    o<<",\"cloudDeck\":";vec(o,cloudDeck(time(),-eastWind));
    o<<",\"cirrusDeck\":";vec(o,cloudDeck(time(),-eastWind,cirrusHeight));
    o<<",\"padWind\":";vec(o,padFrame.local(windAt(padFrame.up*data::radius,time(),-eastWind)));
    o<<",\"soundPath\":[";
    bool first=true;
    for(const auto& knot:audio)for(auto value:knot){if(!first)o<<',';o<<value;first=false;}
    o<<"],\"debris\":[";
    first=true;
    for(const auto& p:debris) {
        if(!first)o<<',';
        first=false;
        o<<"{\"part\":\""<<p.kind<<"\",\"mass\":"<<p.mass<<",\"centre\":"<<p.centre
         <<",\"released\":"<<p.released<<",\"r\":";
        vec(o,p.s.r);o<<",\"v\":";vec(o,p.s.v);o<<",\"q\":";rot(o,p.q);o<<'}';
    }
    o<<"],\"log\":[";
    first=true;
    for(const auto& m:log) {
        if(!first)o<<',';
        first=false;
        o<<"{\"name\":\""<<m.event<<"\",\"tick\":"<<m.tick<<",\"ok\":"<<m.inWindow;
        stats(m.at);
        o<<'}';
    }
    o<<"]}}";
    return o.str();
}
} // namespace sitara::history
