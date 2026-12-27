#include "session.hpp"
#include <cstring>
#include <memory>

using namespace sitara;
const char* si_scenario() { return data::scenario; }
const char* si_checksum() { return data::checksum; }
uint32_t si_revision() { return data::revision; }
const char* si_message(int result) {
    switch(result) {
        case SI_OK: return "Accepted";
        case SI_INVALID: return "Unsupported command or value";
        case SI_PAST: return "Command precedes the live tick";
        case SI_SEQUENCE: return "Duplicate or unordered command";
        case SI_FULL: return "Input recorder or queue is full";
        case SI_INTERLOCK: return "Unavailable in the current state";
        case SI_FORBIDDEN: return "This station lacks command authority";
        case SI_DAMAGED: return "Incomplete or damaged recording";
        case SI_INCOMPATIBLE: return "This recording needs another model or scenario revision";
        default: return "Simulation error";
    }
}
si_session* si_open(uint32_t abi,const char* scenario,uint32_t revision,
                    const char* checksum,uint32_t seed,uint32_t run,uint32_t capabilities) {
    if (!scenario || !checksum || abi!=SI_ABI || !seed || !run ||
        std::strcmp(scenario,si_scenario()) || std::strcmp(checksum,si_checksum()) ||
        revision!=si_revision() || (capabilities & ~(SI_CAP_TRAJECTORY|SI_CAP_REPLAY))) return nullptr;
    try { return new si_session(seed,run); } catch (...) { return nullptr; }
}
void si_close(si_session* s) { delete s; }
uint32_t si_event_count(const si_session* s) { return s ? static_cast<uint32_t>(s->state.flight.events.size()) : 0; }
int64_t si_tick(const si_session* s) { return s ? s->state.flight.tick : -1; }
int si_send(si_session* s,int64_t tick,uint32_t sequence,uint32_t actor,
            uint32_t target,uint32_t action,double value) {
    if (!s) return SI_INVALID;
    if (s->playback) return SI_FORBIDDEN;
    try { return s->send({si_tick(s),tick,sequence,actor,target,action,value}); }
    catch (...) { return SI_INTERNAL; }
}
int64_t si_advance(si_session* s,int64_t limit,uint32_t stop) {
    if (!s || s->playback) return -1;
    try { return s->advance(limit,stop); } catch (...) { return -1; }
}
size_t si_read(const si_session* s,uint32_t section,uint32_t first,char* destination,size_t capacity) {
    if (!s) return 0;
    try {
        auto bytes=s->read(section,first);
        if (bytes.empty()) return 0;
        const size_t need=bytes.size()+1;
        if (destination && capacity>=need) std::memcpy(destination,bytes.c_str(),need);
        return need;
    } catch (...) { return 0; }
}
int si_restore(si_session* s,const char* source,size_t bytes) {
    if (!s || !source) return SI_INVALID;
    if (s->playback) return SI_FORBIDDEN;
    try { return s->restore(std::string_view(source,bytes)); }
    catch (...) { return SI_INTERNAL; }
}
si_session* si_replay_open(const si_session* s,int64_t tick) {
    if (!s || s->playback || tick<0 || tick>si_tick(s)) return nullptr;
    try {
        auto cursor=std::make_unique<si_session>(s->state.flight.seed,s->run,s->branch);
        cursor->playback=std::make_unique<Recording>(Recording{s->log,s->checkpoints,si_tick(s)});
        if (si_seek(cursor.get(),tick)!=SI_OK) return nullptr;
        return cursor.release();
    } catch (...) { return nullptr; }
}
int si_seek(si_session* cursor,int64_t tick) {
    if (!cursor || !cursor->playback || tick<0 || tick>cursor->playback->end) return SI_INVALID;
    const auto& tape=*cursor->playback;
    try { return cursor->seekFrom(tape.input,tape.snapshots,tick)?SI_OK:SI_INTERNAL; }
    catch (...) { return SI_INTERNAL; }
}
si_session* si_branch(const si_session* s,int64_t tick,uint32_t branch) {
    if (!s || branch==0 || s->branch==branch || tick<0 || tick>si_tick(s)) return nullptr;
    try {
        auto fork=std::make_unique<si_session>(s->state.flight.seed,s->run,branch);
        const auto& snapshots=s->playback?s->playback->snapshots:s->checkpoints;
        if (!fork->seekFrom(s->log,snapshots,tick)) return nullptr;
        return fork.release();
    } catch (...) { return nullptr; }
}

si_session* si_revisit_escape(const si_session* s,uint32_t branch) {
    if(!s || s->playback || !branch || s->branch==branch)return nullptr;
    const auto index=s->escapeCommand();
    if(index==s->log.size())return nullptr;
    try {
        const auto& fire=s->log[index];
        const std::vector<Command> prefix(s->log.begin(),s->log.begin()+index);
        auto fork=std::make_unique<si_session>(s->state.flight.seed,s->run,branch);
        // A stored snapshot at the same tick could already include
        // ignition. Replay the bounded pad history from its initial seed.
        if(!fork->seekFrom(prefix,{},fire.issued) || !fork->state.flight.canEscape())return nullptr;
        if(!fork->state.flight.held &&
           si_send(fork.get(),fire.issued,fire.sequence,fire.actor,SI_RANGE,SI_HOLD,0.)!=SI_OK)
            return nullptr;
        return fork.release();
    } catch (...) {return nullptr;}
}
