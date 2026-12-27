#pragma once
#include "Async/Async.h"
#include "sitara/api.h"
#include <atomic>

// The worker owns only a new simulation. Its inputs are already copied.
// Cancellation or closing the game waits for at most the current slice.
class FPhaseStart {
    si_loader* Job;
    std::atomic<bool> Stop{false};
    std::atomic<int64> Current{0};
    TFuture<int> Work;
public:
    const int64 Target;
    const int Source;
    explicit FPhaseStart(si_loader* Owned,int Id)
        : Job(Owned),Target(si_load_target(Owned)),Source(Id) {
        Work=Async(EAsyncExecution::ThreadPool,[this]() -> int {
            while (!Stop.load()) {
                const int Result=si_load_work(Job,2048);
                if (Result!=SI_OK) return Result;
                const int64 Tick=si_load_tick(Job);
                Current.store(Tick);
                if (Tick==Target) return SI_OK;
            }
            return SI_INTERLOCK;
        });
    }
    ~FPhaseStart() {
        Stop.store(true);
        if (Work.IsValid()) Work.Wait();
        si_load_close(Job);
    }
    bool Done() const { return Work.IsReady(); }
    float Fraction() const { return Target>0?float(double(Current.load())/Target):1.f; }
    si_session* Take(FString& Error) {
        const int Result=Work.Get();
        if (Result!=SI_OK) { Error=UTF8_TO_TCHAR(si_message(Result));return nullptr; }
        auto* Session=si_load_take(Job);
        if (!Session) Error=TEXT("This flight did not reach the chosen phase.");
        return Session;
    }
};
