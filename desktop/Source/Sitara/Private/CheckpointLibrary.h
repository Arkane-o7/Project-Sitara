#pragma once
#include "CoreMinimal.h"
#include "Async/Async.h"

struct si_loader;

namespace SitaraCheckpoints {
struct FPoint {
    FString File,When,Phase,Before;
    int64 Tick=0;
    uint32 Run=0,Branch=0;
    FString Label() const;
    FString Time() const;
    bool Prepare(si_loader*& Job,FString& Error) const;
};
TArray<FPoint> List(const FString& Library);
}

// Owned on the game thread. Only immutable command bytes cross to the writer.
struct FSitaraCheckpointQueue {
    FString Library;
    TFuture<bool> Writer;
    TArray<FString> Pending;
    int64 QueuedBytes=0;
    bool Flush(bool Wait);
    bool Add(FString Batch);
};
