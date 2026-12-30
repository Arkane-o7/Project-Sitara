// Local development client and WASM worker share the same line protocol.
#include "sitara/api.h"
#include "sitara/programme.hpp"
#include "sitara/history.hpp"
#include "sitara/data.hpp"
#include <charconv>
#include <cmath>
#include <iostream>
#include <locale>
#include <memory>
#include <sstream>
#include <string>
#include <string_view>

namespace {
struct SessionDelete { void operator()(si_session* s) const { si_close(s); } };
using Handle=std::unique_ptr<si_session,SessionDelete>;

using Load=std::unique_ptr<si_loader,decltype(&si_load_close)>;

struct Tokens {
    std::string_view remaining;
    // Floating from_chars is only available from macOS 26 in Apple libc++.
    // Command values must parse identically regardless of the user's locale.
    bool get(double& n) {
        const auto end=remaining.find(' ');
        const auto token=remaining.substr(0,end);
        if (token.empty() || token.size()>64 || token.front()=='+') return false;
        std::istringstream input{std::string(token)};
        input.imbue(std::locale::classic());
        input>>std::noskipws>>n;
        if (!input || !input.eof() || !std::isfinite(n)) return false;
        remaining.remove_prefix(token.size()+(end==remaining.npos?0:1));
        return true;
    }
    template<class T> bool get(T& n) {
        const auto end=remaining.data()+remaining.size();
        const auto result=std::from_chars(remaining.data(),end,n);
        if (result.ec!=std::errc{} || (result.ptr<end && *result.ptr!=' ')) return false;
        remaining.remove_prefix(result.ptr-remaining.data()+(result.ptr<end ? 1:0));
        return true;
    }
    template<class... Args> bool parse(Args&... a) { return (get(a)&&...) && remaining.empty(); }
};

struct Pilot {
    sitara::works::Programme workshop;
    sitara::history::Trial history;
    Handle active, original;
    Load job{nullptr,si_load_close};
    std::uint32_t source{};
    std::uint32_t cursor{}, body{};
    std::string output, prediction;
    Pilot() { reset(sitara::data::seed,1); }
    int reset(std::uint32_t seed,std::uint32_t run) {
        Handle next(si_open(SI_ABI,sitara::data::scenario,sitara::data::revision,
                            sitara::data::checksum,seed,run,SI_CAP_TRAJECTORY|SI_CAP_REPLAY));
        if (!next) return SI_INCOMPATIBLE;
        active.swap(next);
        cursor=0;
        return SI_OK;
    }
    int execute(std::string_view line) {
        const auto split=line.find(' ');
        const auto verb=line.substr(0,split);
        Tokens args{split==line.npos ? line.substr(line.size()) : line.substr(split+1)};
        if (line=="read" || line=="save" || line=="log") return SI_OK;
        if (line=="starts") {
            si_start_info info{};
            return si_describe_start(1,&info);
        }
        if (job) {
            int64_t budget{};
            if (verb=="work") return args.parse(budget)?si_load_work(job.get(),budget):SI_INVALID;
            if (line=="adopt") {
                Handle completed(si_load_take(job.get()));
                if (!completed) return SI_INTERLOCK;
                active.swap(completed);
                cursor=0;
            } else if (line!="discard") return SI_INTERLOCK;
            job.reset();
            return SI_OK;
        }
        if (verb=="work" || verb=="adopt" || verb=="discard") return SI_INTERLOCK;
        if (verb=="prepare" || verb=="rebuild") {
            if (original) return SI_FORBIDDEN;
            source=0;
            si_loader* fresh=nullptr;
            if (verb=="prepare" && !args.parse(source)) return SI_INVALID;
            const int result=verb=="prepare"?si_prepare_start(source,&fresh):
                si_prepare_record(args.remaining.data(),args.remaining.size(),&fresh);
            job.reset(fresh);
            return result;
        }
        if (line=="live") {
            if (!original) return SI_INTERLOCK;
            active=std::move(original);
            cursor=0;
            return SI_OK;
        }
        if (verb=="reset") {
            if (original) return SI_FORBIDDEN;
            std::uint32_t seed=sitara::data::seed, run=1;
            if (!args.remaining.empty() && !args.parse(seed,run)) return SI_INVALID;
            return reset(seed,run);
        }
        auto* s=active.get();
        int64_t tick;
        uint32_t id;
        if (verb=="career") {
            if (original) return SI_FORBIDDEN;
            return args.parse(id) && id && id<=SI_COURSE_LAST ? SI_OK:SI_INVALID;
        }
        if (verb=="seek" && args.parse(tick)) {
            if (!original) {
                Handle playback(si_replay_open(s,tick));
                if (!playback) return SI_INVALID;
                original=std::move(active);
                active=std::move(playback);
            } else {
                const int result=si_seek(s,tick);
                if (result!=SI_OK) return result;
            }
            cursor=0;
            return SI_OK;
        }
        if (line=="landing") {
            prediction=read(SI_LANDING);
            return prediction.empty()?SI_INTERLOCK:SI_OK;
        }
        if (verb=="manoeuvre" || verb=="plane") {
            int duration;
            if (!args.parse(duration) || !duration || duration==INT32_MIN) return SI_INVALID;
            const auto section=verb=="plane"?
                (duration>0?SI_PREVIEW_NORMAL:SI_PREVIEW_ANTINORMAL):
                (duration>0?SI_PREVIEW_PROGRADE:SI_PREVIEW_RETROGRADE);
            prediction=read(section,static_cast<uint32_t>(std::abs(duration)));
            return prediction.empty()?SI_INTERLOCK:SI_OK;
        }
        if (verb=="forecast" && args.parse(body)) {
            prediction=read(SI_FORECAST,body);
            return prediction.empty()?SI_INTERLOCK:SI_OK;
        }
        if (verb=="advance" && args.parse(tick,id))
            return si_advance(s,tick,id)<0 ? SI_INVALID : SI_OK;
        if ((verb=="branch" && args.parse(tick,id)) || (verb=="revisit" && args.parse(id))) {
            auto* next=verb=="branch"?si_branch(s,tick,id):si_revisit_escape(s,id);
            if (!next) return SI_INVALID;
            active.reset(next);
            original.reset();
            cursor=0;
            return SI_OK;
        }
        if (verb=="restore") {
            const int result=si_restore(s,args.remaining.data(),args.remaining.size());
            if (result==SI_OK) cursor=0;
            return result;
        }
        uint32_t actor,target,action;
        double value;
        if (verb=="cmd" && args.parse(tick,id,actor,target,action,value))
            return si_send(s,tick,id,actor,target,action,value);
        return SI_INVALID;
    }
    std::string read(std::uint32_t section,std::uint32_t first=0) {
        const bool query=section==SI_LANDING || section==SI_FORECAST ||
            section==SI_PREVIEW_PROGRADE || section==SI_PREVIEW_RETROGRADE ||
            section==SI_PREVIEW_NORMAL || section==SI_PREVIEW_ANTINORMAL;
        std::string data(query?100000:8192,'\0');
        auto n=si_read(active.get(),section,first,data.data(),data.size());
        if (!n && query) return {};
        if (!n) throw std::runtime_error("read");
        if (n>data.size()) {
            data.resize(n);
            if (si_read(active.get(),section,first,data.data(),n)!=n)
                throw std::runtime_error("read size");
        }
        data.resize(n-1);
        return data;
    }
    const char* request(std::string_view line) {
        if (line.starts_with("trial ")) {
            output=history.request(line.substr(6));
            return output.c_str();
        }
        if (line.starts_with("shop ")) {
            output=workshop.request(line.substr(5));
            return output.c_str();
        }
        const bool protect=line.starts_with("protect ");
        if(protect) line.remove_prefix(8);
        const bool eligible=line.starts_with("cmd ") || line.starts_with("advance ");
        const int result=protect && !eligible?SI_INVALID:execute(line);
        const auto state=read(SI_SNAPSHOT);
        const auto events=read(SI_EVENTS,cursor);
        output="{\"result\":"+std::to_string(result)+",\"message\":\""+si_message(result)+
               "\",\"state\":"+state+",\"events\":"+events;
        if (job) {
            const auto t=si_load_tick(job.get()),end=si_load_target(job.get());
            output+=",\"preparation\":{\"source\":"+std::to_string(source)+",\"tick\":"+std::to_string(t)+
                   ",\"target\":"+std::to_string(end)+",\"ready\":"+(t==end?"true":"false")+"}";
        }
        if (protect && result==SI_OK) output+=",\"checkpoints\":"+read(SI_CHECKPOINTS);
        if (line=="read") output+=",\"couches\":"+read(SI_COUCHES);
        const bool assess=result==SI_OK && line.starts_with("career ");
        if (assess) {
            // Keep evidence, save and the state used for the assessment atomic.
            std::uint32_t course{};
            if (!Tokens{line.substr(7)}.parse(course)) throw std::runtime_error("course");
            output+=",\"career\":"+read(SI_CAREER,course);
        }
        if (line=="save" || assess) output+=",\"save\":\""+read(SI_SAVE)+"\"";
        if (result==SI_OK && line.starts_with("forecast ")) output+=",\"forecast\":"+prediction;
        if (result==SI_OK && line=="landing") output+=",\"landing\":"+prediction;
        if (result==SI_OK && (line.starts_with("manoeuvre ") || line.starts_with("plane "))) output+=",\"preview\":"+prediction;
        if (original) output+=",\"replayEnd\":\""+std::to_string(si_tick(original.get()))+"\"";
        if (line=="starts" && result==SI_OK) {
            output+=",\"starts\":[";
            for (unsigned id=SI_START_ORBIT;id<=SI_START_LAST;++id) {
                si_start_info b{};
                if (si_describe_start(id,&b)!=SI_OK) throw std::runtime_error("phase");
                if (id!=SI_START_ORBIT) output+=',';
                output+="{\"id\":"+std::to_string(id)+",\"name\":\""+b.name+"\",\"prior\":\""+b.prior+
                        "\",\"condition\":\""+b.condition+"\",\"next\":\""+b.next+
                        "\",\"ticks\":"+std::to_string(b.mission_ticks)+",\"role\":"+std::to_string(b.role)+
                        ",\"ground\":"+(id>=SI_START_ASSEMBLY && id<=SI_START_LOADING?"true":"false")+
                        ",\"practice\":"+(b.practice?"true":"false")+"}";
            }
            output+=']';
        }
        if (line=="log") output+=",\"commands\":"+read(SI_COMMANDS);
        output+='}';
        // The JSON snapshot includes the event count. Obtain the next cursor
        // directly from the C boundary, independently of the event payload.
        cursor=si_event_count(active.get());
        return output.c_str();
    }
};
} // namespace

#ifdef __EMSCRIPTEN__
extern "C" {
SI_EXPORT Pilot* pilot_new() {
    try { return new Pilot; } catch (...) { return nullptr; }
}
SI_EXPORT void pilot_delete(Pilot* p) { delete p; }
SI_EXPORT const char* pilot_request(Pilot* p,const char* data) {
    if (!p || !data) return nullptr;
    try { return p->request(data); } catch (...) { return nullptr; }
}
}
#else
int main() {
    Pilot client;
    std::string operation;
    while (std::getline(std::cin,operation)) {
        std::cout << client.request(operation) << '\n' << std::flush;
    }
}
#endif
