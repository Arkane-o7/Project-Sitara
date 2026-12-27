#pragma once
#include "Dom/JsonObject.h"
#include "Serialization/JsonSerializer.h"
#include "sitara/api.h"

namespace SitaraEvents {
inline bool ReadAll(const si_session* Source,TArray<TSharedPtr<FJsonValue>>& List) {
    const auto Count=si_read(Source,SI_EVENTS,0,nullptr,0);
    if (!Count || Count>32*1024*1024) return false;
    TArray<char> Data;
    Data.SetNumUninitialized(static_cast<int32>(Count));
    if (si_read(Source,SI_EVENTS,0,Data.GetData(),Count)!=Count) return false;
    const auto Reader=TJsonReaderFactory<>::Create(FString(UTF8_TO_TCHAR(Data.GetData())));
    return FJsonSerializer::Deserialize(Reader,List) && uint32(List.Num())==si_event_count(Source);
}

inline FString Moment(int64 Tick) {
    const auto T=FMath::Abs(Tick);
    return FString::Printf(TEXT("%s%02lld:%02lld:%02lld.%02lld"),Tick<0?TEXT("-"):TEXT(""),
        static_cast<long long>(T/72000),static_cast<long long>(T/1200%60),
        static_cast<long long>(T/20%60),static_cast<long long>(T%20*5));
}
} // namespace SitaraEvents
