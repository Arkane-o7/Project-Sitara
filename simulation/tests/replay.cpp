#include "../src/session.hpp"

#include <algorithm>
#include <array>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>

#define CHECK(X) do {if (!(X)) {std::fprintf(stderr,"replay.cpp:%d %s\n",__LINE__,#X);std::exit(1);}} while (false)
namespace {
std::string read(si_session* s,uint32_t field) {
    size_t bytes=si_read(s,field,0,nullptr,0);
    CHECK(bytes>1);
    std::string str(bytes,'!');
    CHECK(si_read(s,field,0,str.data(),str.size())==bytes);
    str.pop_back();
    return str;
}
struct Frame {
    int64_t tick;
    std::string snapshot,events,recording;
    explicit Frame(si_session* s):tick(si_tick(s)),snapshot(read(s,SI_SNAPSHOT)),
        events(read(s,SI_EVENTS)),recording(read(s,SI_SAVE)) {}
    void check(si_session* s) const {
        CHECK(tick==si_tick(s));
        CHECK(snapshot==read(s,SI_SNAPSHOT));
        CHECK(events==read(s,SI_EVENTS));
        CHECK(recording==read(s,SI_SAVE));
    }
};
}

int main() {
    si_session* source=si_open(SI_ABI,si_scenario(),si_revision(),si_checksum(),271226,37,SI_CAP_REPLAY);
    CHECK(source && !si_replay_open(nullptr,0) && !si_replay_open(source,-1));
    CHECK(si_seek(source,0)==SI_INVALID);
    uint32_t sequence=0;
    auto command=[&](uint32_t action, double value=0, int64_t at=-1) {
        CHECK(si_send(source,at<0?si_tick(source):at,++sequence,SI_PILOT,SI_CAPSULE,action,value)==SI_OK);
    };
    command(SI_BOARD);
    command(SI_READY);
    command(SI_COUNT);
    command(SI_HOLD,0,200);
    command(SI_RELEASE,0,800);
    std::vector<Frame> frames;
    for (int64_t t:{0,100,200,600,800,1199,1200,1799,1800,1801,1850,3999,4520,4550,6000,6001,9500,20000,100000,178600}) {
        CHECK(si_advance(source,t,0)==t);
        if (t==1200 || t==6000) {
            command(SI_PAUSE); command(SI_RATE,10); command(SI_RESUME);
        }
        frames.emplace_back(source);
    }
    auto* a=si_replay_open(source,0);
    auto* b=si_replay_open(source,4550);
    CHECK(a && b && !si_replay_open(source,si_tick(source)+1) && !si_replay_open(a,0));
    CHECK(si_seek(nullptr,0)==SI_INVALID && si_seek(a,-1)==SI_INVALID);
    CHECK(si_send(a,0,6,SI_PILOT,SI_CLOCK,SI_RATE,100)==SI_FORBIDDEN);
    CHECK(si_advance(a,2000,0)<0);
    const auto& end=frames.back().recording;
    CHECK(si_restore(a,end.data(),end.size())==SI_FORBIDDEN);
    frames.front().check(a);
    frames.back().check(source);
    si_close(source);
    // The cursors have independent, immutable input even after closing the source.
    for (auto& f:frames) {CHECK(si_seek(a,f.tick)==SI_OK);f.check(a);}
    CHECK(si_seek(a,178601)==SI_INVALID);
    frames.back().check(a);
    for (auto it=frames.rbegin();it!=frames.rend();++it) {
        CHECK(si_seek(b,it->tick)==SI_OK);
        it->check(b);
    }
    for (int i:{0,1,6,7,12,15,18,16,2,11,19,8,9,12}) {
        CHECK(si_seek(a,frames.at(i).tick)==SI_OK);
        frames.at(i).check(a);
    }
    auto* fork=si_branch(a,4500,2);
    CHECK(fork && si_tick(fork)==4500);
    CHECK(si_send(fork,4500,23,SI_INSTRUCTOR,SI_UPPER,SI_CUTOFF,550)==SI_OK);
    CHECK(si_advance(fork,178600,0)<178600);
    CHECK(read(fork,SI_EVENTS).find("early-cutoff")!=std::string::npos);
    CHECK(si_seek(a,178600)==SI_OK);
    frames.back().check(a);
    frames.front().check(b);
    // The live flight keeps recent snapshots. Long jumps on a read-only
    // cursor also need their own bounded set of exact editorial in points.
    CHECK(std::any_of(a->checkpoints.begin(),a->checkpoints.end(),
                      [](const auto& p){return p.state.flight.tick==178600;}));
    const auto tape=a->playback->snapshots.size();
    const auto other=b->checkpoints.size();
    for (int i=0;i<24;++i) {
        const auto tick=6000*(i+1)+875;
        CHECK(si_seek(a,tick)==SI_OK);
        const Frame first(a);
        CHECK(si_seek(a,1)==SI_OK);
        CHECK(si_seek(a,tick)==SI_OK);
        first.check(a);
        CHECK(a->checkpoints.size()<=12);
    }
    CHECK(a->checkpoints.size()==12);
    CHECK(a->playback->snapshots.size()==tape && b->checkpoints.size()==other);
    for(auto it=frames.rbegin();it!=frames.rend();++it) {
        CHECK(si_seek(a,it->tick)==SI_OK);
        it->check(a);
    }
    frames.front().check(b);
    si_close(fork);
    si_close(a);
    si_close(b);
    std::puts("Independent cursors, scheduled holds, pause, revisiting a checkpoint and failed sibling passed");
}
