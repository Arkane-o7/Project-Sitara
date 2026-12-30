#include "sitara/programme.hpp"
#include <algorithm>
#include <charconv>
#include <iomanip>
#include <locale>
#include <sstream>

namespace sitara::works {
namespace {
constexpr int span=30*60*20, spacing=30*20;
}

void Programme::remember(std::string_view line){
    if(!bench.launched)return;
    const auto verb=line.substr(0,line.find(' '));
    if(verb=="go"){
        replay=Replay{};
        replay.anchors.emplace(0,bench);
        replay.end=0;
        return;
    }
    if(replay.end<0||replay.finished)return;
    if(verb=="read"||verb=="trace"||verb=="preview"||verb=="checkhome"||
       verb=="red"||verb=="course")return;
    // A jump to the next cue only advances time. Its duration is already
    // known. Never issue it again from a different point in the jump.
    if(verb=="step"||verb=="nextcue"){
        replay.end=std::min(span,bench.tick);
        replay.overload=bench.torn&&bench.tick==replay.end;
        replay.finished=bench.tick>span||bench.done();
        return;
    }
    if(verb!="helm"&&verb!="stick"&&verb!="roll"&&verb!="stage"&&verb!="ignite"){
        // Stop before the first orbital plan, deployment or return action.
        replay.finished=true;
        return;
    }
    // Serialize validated controls in the same form accepted by the archive.
    // Keep same-tick commands ordered, including drops before the next burn.
    std::string command(verb);
    if(verb=="helm"){
        command+=" "+std::to_string(int(bench.pitch))+" "+std::to_string(int(bench.heading))+
            " "+std::to_string(bench.lever)+" "+std::to_string(int(bench.assisted))+
            " "+std::to_string(int(bench.automatic));
    }else if(verb=="stick")command=bench.stick.format(bench.lever,bench.automatic);
    else if(verb=="roll")command+=" "+std::to_string(bench.bank);
    replay.actions.push_back({bench.tick,std::move(command)});
}

std::string Programme::review(std::string_view line,bool branch){
    if(active||!bench.launched||replay.end<0||replay.anchors.empty())
        return reply("Launch a solo flight to review its ascent");
    const bool before=line.ends_with(" before");
    if(before)line.remove_suffix(7);
    int target=-1;
    const auto stop=line.data()+line.size();
    const auto token=std::from_chars(line.data(),stop,target);
    if(line.empty()||line.front()<'0'||line.front()>'9'||token.ec!=std::errc{}||token.ptr!=stop||
       target<0||target>replay.end)return reply("Choose a recorded ascent tick");

    auto nearest=std::prev(replay.anchors.upper_bound(target));
    const int anchor=nearest->first;
    Workshop past=nearest->second;
    auto& actions=replay.actions;
    auto input=std::lower_bound(actions.begin(),actions.end(),anchor,
        [](const Control& a,int tick){return a.tick<tick;});
    for(;;){
        if(before&&past.tick==target)break;
        while(input!=actions.end()&&input->tick==past.tick){
            bool success=false;
            past.request(input->line,&success);
            if(!success)return reply("Recorded control unavailable. Original flight unchanged");
            ++input;
        }
        if(past.tick==target)break;
        int next=std::min(target,(past.tick/spacing+1)*spacing);
        if(input!=actions.end())next=std::min(next,input->tick);
        past.pass(next-past.tick);
        if(past.tick!=next)return reply("Replay ended early. Original flight unchanged");
        if(next%spacing==0)replay.anchors.try_emplace(next,past);
    }
    // The crossflow and acceleration limits can fail before translation.
    // In that case the loss and the last live state share a tick number.
    if(target==replay.end&&replay.overload&&!before)past.advance();
    if(branch&&past.done())return reply("Choose a moment before the loss");

    std::ostringstream out;
    out.imbue(std::locale::classic());
    out<<std::boolalpha<<std::setprecision(16);
    if(branch){
        actions.erase(input,actions.end());
        replay.anchors.erase(replay.anchors.upper_bound(target),replay.anchors.end());
        replay.end=target;
        replay.finished=replay.overload=false;
        bench=std::move(past);
    }
    const auto original=reply();
    out<<std::string_view(original).substr(0,original.size()-1);
    if(!branch){
        out<<",\"preview\":";
        past.snapshot(out);
    }
    out<<",\"replay\":{\"end\":"<<replay.end<<",\"anchor\":"<<anchor<<",\"before\":"<<before;
    if(branch){
        // Rebuild a portable journal. It needs no checkpoint, future plan,
        // trial command or branch operation to reproduce the new attempt.
        out<<",\"log\":[\"go\"";
        int from=0;
        auto step=[&](int tick){
            while(tick>from){
                const auto count=std::min(24000,tick-from);
                out<<",\"step "<<count<<'"';
                from+=count;
            }
        };
        for(const auto& a:actions){
            step(a.tick);
            out<<",\""<<a.line<<'"';
        }
        step(target);
        out<<']';
    }
    out<<",\"events\":[[0,\"launch\"]";
    if(bench.coreLit>0&&bench.coreLit<=replay.end)
        out<<",["<<bench.coreLit<<",\"ignition\"]";
    auto solids=bench.design.pairs*2;
    unsigned stage=0;
    for(const auto& s:bench.history){
        if(s.tick>replay.end)break;
        if(s.solids!=solids)out<<",["<<s.tick<<",\"boosters\"]";
        if(s.stage!=stage)out<<",["<<s.tick<<",\"stage\"]";
        solids=s.solids;
        stage=s.stage;
    }
    out<<"]}}";
    return out.str();
}
}
