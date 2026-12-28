#pragma once
#include "Dom/JsonObject.h"

namespace SitaraControl {
using Report=TSharedPtr<FJsonObject>;
inline const TCHAR* const Tracks[]={TEXT("Primary"),TEXT("HS.1"),TEXT("HS.2"),TEXT("L110"),
    TEXT("C32"),TEXT("Service"),TEXT("Crew"),TEXT("Escape")};
inline Report SubReport(const Report& Parent,const TCHAR* Key) {
    return Parent && Parent->HasTypedField<EJson::Object>(Key)?Parent->GetObjectField(Key):Report();
}
inline const TCHAR* const Stations[]={TEXT("Crew"),TEXT("Vehicle"),TEXT("Interfaces"),TEXT("Weather"),TEXT("Telemetry")};
inline FString Notice(const Report& E) {
    FString K=E->GetStringField(TEXT("kind"));
    if (K.StartsWith(TEXT("station-"))) {
        const int Mask=int(E->GetNumberField(TEXT("value")));
        for (int I=0;I<5;I++) if (Mask==(1<<I))
            return FString(Stations[I])+(K==TEXT("station-go")?TEXT("   GO"):TEXT("   NO GO"));
    }
    return K.Replace(TEXT("-"),TEXT(" ")).ToUpper();
}
inline FString ClockText(double Time) {
    const int S=Time<0?FMath::CeilToInt(-Time):FMath::FloorToInt(Time);
    return FString::Printf(TEXT("T%s%02d:%02d:%02d"),Time<0?TEXT("-"):TEXT("+"),S/3600,S/60%60,S%60);
}
}
