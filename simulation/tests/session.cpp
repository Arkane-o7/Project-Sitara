#include "sitara/api.h"

#include <array>
#include <cassert>
#include <cstdio>
#include <cstdlib>
#include <string>

#define CHECK(x) do { if (!(x)) {std::fprintf(stderr,"line %d: %s\n",__LINE__,#x);std::exit(1);} } while (0)
static si_session* start() {
    auto s=si_open(SI_ABI,si_scenario(),si_revision(),si_checksum(),271226,42,SI_CAP_TRAJECTORY);
    CHECK(s);
    return s;
}
static std::string readout(si_session* s,unsigned kind) {
    auto need=si_read(s,kind,0,nullptr,0);
    CHECK(need>1);
    std::string result(need,'x');
    CHECK(si_read(s,kind,0,result.data(),need-1)==need && result[0]=='x');
    CHECK(si_read(s,kind,0,result.data(),need)==need && result.back()==0);
    result.pop_back();
    return result;
}
static int act(si_session* s,uint32_t seq,uint32_t action,double value=0,int64_t tick=-1) {
    return si_send(s,tick<0?si_tick(s):tick,seq,SI_PILOT,SI_CAPSULE,action,value);
}
static void programme(si_session* s) {
    CHECK(act(s,1,SI_BOARD)==SI_OK);
    CHECK(act(s,2,SI_READY)==SI_OK);
    CHECK(act(s,3,SI_COUNT)==SI_OK);
    CHECK(act(s,4,SI_HOLD,0,200)==SI_OK);
    CHECK(act(s,5,SI_RELEASE,0,800)==SI_OK);
}
static std::string run(int fps) {
    auto s=start();
    programme(s);
    for (int64_t frame=1;si_tick(s)<179000;frame++)
        CHECK(si_advance(s,std::min<int64_t>(179000,frame*20/fps),0)>=0);
    const auto result=readout(s,SI_SNAPSHOT)+readout(s,SI_EVENTS)+readout(s,SI_SAVE);
    CHECK(result.find("orbit-certified")!=std::string::npos);
    si_close(s);
    return result;
}
static void slicedLoading() {
    si_loader* j=nullptr;
    CHECK(si_load_tick(j)==-1 && si_load_target(j)==-1 && !si_load_take(j));
    CHECK(si_load_work(j,100)==SI_INVALID && si_prepare_start(0,&j)==SI_INVALID && !j);
    CHECK(si_prepare_record(nullptr,10,&j)==SI_INVALID && !j);
    si_start_info info{};
    for(unsigned i=1;i<=SI_START_LAST;++i) {
        CHECK(si_describe_start(i,&info)==SI_OK);
        if(i==SI_START_CUTOFF) CHECK(info.mission_ticks==15909 && info.practice && info.role==SI_PILOT);
        else if(i==SI_START_INSERTION) CHECK(info.mission_ticks==59157 && info.practice && info.role==SI_PILOT);
        else if(i>=SI_START_ASSEMBLY && i<=SI_START_LOADING) CHECK(info.mission_ticks==-1200 && !info.practice && info.role==SI_ENGINEER);
        else CHECK(i==SI_START_ESCAPE ? info.mission_ticks==-140 && info.practice : info.mission_ticks>0);
        CHECK(si_prepare_start(i,&j)==SI_OK && si_load_tick(j)==0 && si_load_target(j)>info.mission_ticks);
        if(i==SI_START_ASSEMBLY) {
            CHECK(si_load_target(j)==0);
            CHECK(si_load_work(j,2048)==SI_OK && si_load_tick(j)==0); // first desktop slice
            auto* bay=si_load_take(j);
            CHECK(bay && si_tick(bay)==0 && !si_load_take(j));
            si_close(bay);
            si_load_close(j);
            continue;
        }
        CHECK(si_load_work(j,1)==SI_OK && si_load_tick(j)==1);
        CHECK(!si_load_take(j));
        si_load_close(j);
    }
    auto live=start();
    programme(live);
    for (int64_t tick:{0,10,450,799,1731}) {
        CHECK(si_advance(live,tick,0)==tick);
        auto bytes=readout(live,SI_SAVE);
        CHECK(si_prepare_record(bytes.data(),bytes.size(),&j)==SI_OK);
        bytes.clear();
        CHECK(si_load_target(j)==tick);
        CHECK(si_load_work(j,0)==SI_INVALID);
        if (tick>0) {
            CHECK(!si_load_take(j));
            CHECK(si_load_work(j,tick-1)==SI_OK && !si_load_take(j));
        }
        CHECK(si_load_work(j,INT64_MAX)==SI_OK);
        CHECK(si_load_work(j,100)==SI_OK && si_load_tick(j)==tick);
        auto loaded=si_load_take(j);
        CHECK(loaded && !si_load_take(j) && si_load_work(j,1)==SI_INVALID);
        si_load_close(j);
        for (auto kind:{SI_SAVE,SI_EVENTS,SI_SNAPSHOT,SI_COMMANDS})
            CHECK(readout(loaded,kind)==readout(live,kind));
        si_close(loaded);
    }
    si_close(live);
}
int main() {
    slicedLoading();
    CHECK(!si_open(SI_ABI+1,si_scenario(),si_revision(),si_checksum(),1,1,0));
    CHECK(!si_open(SI_ABI,"somewhere",si_revision(),si_checksum(),1,1,0));
    CHECK(!si_open(SI_ABI,si_scenario(),si_revision(),"other",1,1,0));
    CHECK(!si_open(SI_ABI,si_scenario(),si_revision(),si_checksum(),1,1,0x8000));
    auto s=start(), other=start();
    CHECK(act(s,1,SI_READY)==SI_INTERLOCK);
    CHECK(act(s,1,SI_COUNT)==SI_INTERLOCK);
    programme(s);
    CHECK(act(s,5,SI_HOLD)==SI_SEQUENCE);
    CHECK(si_advance(s,900,SI_STOP_EVENT)==200);
    CHECK(si_tick(other)==0);
    CHECK(act(s,6,SI_PAUSE)==SI_OK && si_advance(s,500,0)==200);
    auto suspended=readout(s,SI_SAVE);
    CHECK(act(s,7,SI_RESUME)==SI_OK && si_advance(s,500,0)==500);
    CHECK(si_restore(s,suspended.data(),suspended.size())==SI_OK && si_tick(s)==200);
    CHECK(si_advance(s,800,0)==200);
    CHECK(act(s,7,SI_RESUME)==SI_OK && si_advance(s,900,0)==900);
    CHECK(act(s,8,SI_PAUSE,0,100)==SI_PAST);
    auto snap=readout(s,SI_SNAPSHOT);
    auto save=readout(s,SI_SAVE);
    auto broken=save;
    broken[10]^=4;
    CHECK(si_restore(s,broken.data(),broken.size())!=SI_OK);
    CHECK(si_restore(s,save.data(),save.size()-1)!=SI_OK);
    CHECK(readout(s,SI_SNAPSHOT)==snap);
    CHECK(si_advance(s,4000,0)==4000);
    auto staged=readout(s,SI_SAVE);
    CHECK(si_restore(other,staged.data(),staged.size())==SI_OK);
    CHECK(readout(s,SI_SNAPSHOT)==readout(other,SI_SNAPSHOT));
    CHECK(si_advance(s,140000,0)==140000 && si_advance(other,140000,0)==140000);
    CHECK(readout(s,SI_SNAPSHOT)==readout(other,SI_SNAPSHOT));
    auto sibling=si_branch(s,4000,2);
    CHECK(sibling && !si_branch(s,4000,1));
    CHECK(si_send(sibling,4000,8,SI_INSTRUCTOR,SI_UPPER,SI_CUTOFF,550)==SI_OK);
    CHECK(si_advance(sibling,150000,0)<150000);
    CHECK(readout(sibling,SI_EVENTS).find("early-cutoff")!=std::string::npos);
    CHECK(readout(s,SI_EVENTS).find("early-cutoff")==std::string::npos);
    CHECK(si_tick(s)==140000);
    si_close(sibling);
    si_close(s);
    si_close(other);
    for (unsigned i=0;i<100;i++) si_close(start());
    const auto raw=run(30);
    CHECK(raw==run(60) && raw==run(144));
    std::puts("Session isolation, ordering, restore, branching, pause, cadence and teardown passed.");
}
