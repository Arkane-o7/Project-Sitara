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
    out<<'}';
    return out.str();
}

std::string Programme::request(std::string_view line) {
    if(line.empty() || line[0]<'a' || line[0]>'z' || line.find_first_of("\t\r\n\v\f")!=line.npos)
        return reply("Invalid command");
    if(line=="fleet")return reply();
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
    if(clock>2000000000LL && (line.starts_with("step") || line.starts_with("burn") || line.starts_with("sail") || line.starts_with("nextland") || line.starts_with("nextentry") || line.starts_with("nextcue")))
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
    return reply({},response);
}
}
