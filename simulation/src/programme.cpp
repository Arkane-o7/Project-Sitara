#include "sitara/programme.hpp"
#include <charconv>
#include <iomanip>
#include <locale>
#include <sstream>

namespace sitara::works {

void Programme::roster(std::ostream& out) const {
    out<<"{\"active\":"<<active<<",\"clock\":"<<clock<<",\"ships\":[";
    bool comma=false;
    for(const auto& [id,w]:ships) {
        if(comma)out<<',';
        comma=true;
        const auto el=elements(w.body.s,data::mu,data::radius);
        const auto vec=[&](Vec3 v){out<<'['<<v.x<<','<<v.y<<','<<v.z<<']';};
        out<<"{\"id\":"<<id<<",\"phase\":\""<<(w.torn?"breakup":w.impact?"impact":w.capsule.recovered()?"recovered":w.landing.settled()?"landed":"flying")
           <<"\",\"tick\":"<<w.tick<<",\"departure\":"<<w.departure
           <<",\"maxHeight\":"<<w.peak<<",\"height\":"<<w.altitude()
           <<",\"mass\":"<<w.mass().kg<<",\"reserve\":"<<w.reserve()
           <<",\"period\":"<<el.period<<",\"periapsis\":"<<el.periapsis
           <<",\"apoapsis\":"<<el.apoapsis<<",\"inclination\":"<<el.inclination/rad
           <<",\"active\":"<<w.active<<",\"solids\":"<<w.solids
           <<",\"r\":";
        vec(w.body.s.r);out<<",\"v\":";vec(w.body.s.v);
        if(w.busLink)out<<",\"busLink\":"<<w.busLink;
        if(w.meeting.mode!=Meeting::idle){
            out<<",\"meeting\":";
            w.meeting.snapshot(out);
        }
        if(w.voyage.active){
            out<<",\"journey\":";
            w.voyage.snapshot(w,out);
        }
        if(w.capsule.active()){
            out<<",\"capsule\":";
            w.capsule.snapshot(w,out);
        }
        if(w.landing.active()){
            out<<",\"landing\":";
            w.landing.snapshot(w,out);
        }
        if(w.lab.active()){
            out<<",\"lab\":";
            w.lab.snapshot(w,out);
        }
        if(w.twins.flying()){
            out<<",\"twins\":";
            w.twins.snapshot(out);
        }
        out<<'}';
    }
    out<<"]}";
}

std::string Programme::reply(std::string_view error,std::string response) {
    std::ostringstream out;
    out.imbue(std::locale::classic());
    out<<std::boolalpha<<std::setprecision(16);
    if(response.empty()){
        out<<"{\"type\":\"workshop\",\"result\":"<<(error.empty()?0:1)
           <<",\"message\":\""<<error<<"\",\"state\":";
        current().snapshot(out);
    } else {
        // Keep the single-vehicle response (including any forecast) intact.
        response.pop_back();
        out<<response;
    }
    out<<",\"fleet\":";
    roster(out);
    // An orbit icon needs only state vectors. Within camera range send
    // the actual assembly, stage, attitude and centre of mass as well.
    // The extra observation lives outside the saved fleet transcript.
    const auto intact=[](const Workshop& w){
        return !w.done()&&!w.busLink&&!w.capsule.active()&&!w.twins.flying()&&!w.lab.active()
            &&!w.landing.active()&&!w.expedition.active&&!w.voyage.active
            &&!w.solids&&w.active+1==w.fuel.size();
    };
    if(active&&current().twins.twoLaunch){
        const auto& pilot=current();
        const auto& other=ships.at(pilot.busLink);
        if(!other.done()&&(pilot.twins.b.body.s.r-other.body.s.r).length()<25000.){
            out<<",\"launcher\":{\"id\":"<<pilot.busLink<<",\"state\":";
            other.snapshot(out);
            out<<'}';
        }
    }
    if(active&&intact(current())){
        const auto& pilot=current();
        int partner=0;
        double nearest=25000.;
        for(const auto& [id,other]:ships){
            if(id==active||(pilot.meeting.target!=id&&other.meeting.target!=active)
               ||!intact(other))continue;
            const auto separation=(pilot.body.s.r-other.body.s.r).length();
            if(separation<nearest){
                partner=id;
                nearest=separation;
            }
        }
        if(partner){
            out<<",\"contact\":{\"id\":"<<partner<<",\"state\":";
            ships.at(partner).snapshot(out);
            out<<'}';
        }
    }
    out<<'}';
    return out.str();
}

// Compare simultaneous measurements after all vehicles have advanced.
// A target may have manoeuvred since planning. Never copy the predicted
// miss distance into a mission result.
bool Programme::observe(){
    bool refresh=false;
    for(auto& [id,target]:ships){
        const auto& tag=target.watch;
        if(!tag.chaser)continue;
        auto& pilot=ships.at(tag.chaser);
        auto& plan=pilot.meeting;
        if(plan.running()&&!pilot.done())continue;
        if(plan.mode==Meeting::complete&&tag.recorded)plan.assess(tag.at);
        else if(plan.mode!=Meeting::cancelled)plan.mode=Meeting::failed;
        refresh|=active==tag.chaser;
        target.watch={};
    }
    return refresh;
}

std::string Programme::request(std::string_view line) {
    if(line.empty() || line[0]<'a' || line[0]>'z' || line.find_first_of("\t\r\n\v\f")!=line.npos)
        return reply("Invalid command");
    if(line=="fleet")return reply();
    const bool preview=line.starts_with("previewmeet ");
    const bool confirm=line.starts_with("meet ");
    if(forecast&&!preview&&!confirm&&line!="read"&&line!="trace")forecast.reset();
    if(line.starts_with("depart ") || line.starts_with("select ")){
        int id=0;
        const auto end=line.data()+line.size();
        const auto token=std::from_chars(line.data()+7,end,id);
        if(token.ec!=std::errc{}||token.ptr!=end||id<1||id>1000000)
            return reply("Invalid flight number");
        auto it=ships.find(id);
        if(line.starts_with("select ")){
            if(it==ships.end() || it->second.done())return reply("Choose a flying vehicle");
            active=id;
            return reply();
        }
        if(active || bench.design.stages.empty() || bench.launched)return reply("Build a vehicle first");
        if(it!=ships.end())return reply("Flight number already in use");
        if(bench.lift<=1.)return reply("Too heavy to lift");
        if(ships.empty())clock=bench.start*20LL;
        Workshop w;
        w.prepare(bench.design,bench.start,clock);
        w.launched=true;
        ships.emplace(id,std::move(w));
        active=id;
        return reply();
    }
    if(line.starts_with("build ")){
        bool accepted=false;
        const auto response=bench.request(line,&accepted);
        if(accepted)active=0;
        else if(active)return reply("Invalid blueprint");
        return response;
    }
    if(!active)return bench.request(line);
    if(line=="alignpair"||line=="unpack")return deployPair(line=="alignpair");
    if(preview||confirm){
        if(line.size()>128)return reply("Invalid rendezvous request");
        const auto args=line.substr(preview?12:5);
        std::istringstream in{std::string(args)};
        in.imbue(std::locale::classic());
        int id=0,delay=0,trim=0,gap=0;
        if(!(in>>id>>delay>>trim>>gap)||in.peek()!=std::char_traits<char>::eof())
            return reply("Select a target, wait, time adjustment and gap");
        const auto it=ships.find(id);
        if(it==ships.end()||id==active)return reply("Choose another flight in this programme");
        if(clock>1999500000LL)return reply("Programme time limit reached");
        auto& pilot=current();
        auto& target=it->second;
        // Reuse an expensive solve only across unmodified, paused previews.
        // Replaying the confirmed command alone always computes the route.
        if(!forecast||parameters!=args){
            MeetingPath course;
            if(auto error=intercept(pilot,target,id,delay,trim,gap,course))return reply(error);
            parameters=args;
            forecast=std::move(course);
        }
        if(confirm){
            pilot.meeting=forecast->plan;
            pilot.meeting.start(pilot);
            target.watch={active,target.tick+(pilot.meeting.arrival-pilot.tick)};
        }
        auto response=reply();
        response.pop_back();
        std::ostringstream plot;
        plot.imbue(std::locale::classic());
        plot<<std::boolalpha<<std::setprecision(16)<<",\"meeting\":";
        forecast->snapshot(plot);
        if(confirm)forecast.reset();
        return response+plot.str()+'}';
    }
    if(clock>2000000000LL && (line.starts_with("nextpair") || line.starts_with("nextmeet") || line.starts_with("step") || line.starts_with("burn") || line.starts_with("sail") || line.starts_with("nextland") || line.starts_with("nextentry") || line.starts_with("nextcue")))
        return reply("Programme time limit reached");
    auto& primary=current();
    const auto before=primary.tick;
    const auto response=primary.request(line);
    const auto elapsed=primary.tick-before;
    if(elapsed>0){
        for(auto& [id,w]:ships)if(id!=active){
            w.pass(elapsed);
        }
        clock+=elapsed;
    }
    if(observe())return reply();
    return reply({},response);
}
}
