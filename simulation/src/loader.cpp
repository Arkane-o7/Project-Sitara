#include "loader.hpp"
#include <algorithm>

using namespace sitara;

int si_loader::work(Tick budget) {
    if (!candidate || budget<=0) return SI_INVALID;
    if (ready) return SI_OK;
    const Tick current=candidate->state.flight.tick;
    const Tick end=current+std::min(budget,target-current);
    for (auto i=candidate->log.size();i<commands.size();++i) {
        const auto& c=commands[i];
        if (c.issued>end) break;
        if (candidate->advance(c.issued,0)!=c.issued || candidate->send(c)!=SI_OK)
            return source?SI_INCOMPATIBLE:SI_DAMAGED;
    }
    if (candidate->advance(end,0)!=end) return source?SI_INCOMPATIBLE:SI_DAMAGED;
    if (end==target) {
        if (candidate->log.size()!=commands.size() || (source && !arrived())) return SI_INCOMPATIBLE;
        ready=true;
    }
    return SI_OK;
}

int si_session::restore(std::string_view bytes) {
    si_loader job;
    if (const int code=job.decode(bytes)) return code;
    if (const int code=job.work(maxTick)) return code;
    *this=std::move(*job.candidate);
    return SI_OK;
}

namespace {
template<class Init> int prepare(si_loader** out,Init init) {
    if (!out) return SI_INVALID;
    *out=nullptr;
    try {
        auto job=std::make_unique<si_loader>();
        if (const int code=init(*job)) return code;
        // Apply the commands issued at tick zero, even for pad saves.
        if (!job->target) {
            if (const int code=job->work(1)) return code;
        }
        *out=job.release();
        return SI_OK;
    } catch (...) { return SI_INTERNAL; }
}
}

int si_prepare_start(uint32_t source,si_loader** out) {
    return prepare(out,[source](si_loader& j){return j.plan(source);});
}
int si_prepare_record(const char* bytes,size_t size,si_loader** out) {
    return prepare(out,[=](si_loader& j){return bytes?j.decode({bytes,size}):int(SI_INVALID);});
}
int64_t si_load_target(const si_loader* job) { return job?job->target:-1; }
int64_t si_load_tick(const si_loader* job) { return job?si_tick(job->candidate.get()):-1; }
int si_load_work(si_loader* job,int64_t ticks) {
    if (!job || !job->candidate || ticks<=0) return SI_INVALID;
    if (job->failure) return job->failure;
    try { return job->failure=job->work(ticks); }
    catch (...) { return job->failure=SI_INTERNAL; }
}
si_session* si_load_take(si_loader* job) {
    return job && !job->failure && job->ready ? job->candidate.release():nullptr;
}
void si_load_close(si_loader* job) { delete job; }
