#pragma once
#include "ReturnPanel.h"
#include "Dom/JsonObject.h"

namespace SitaraReturn {
using FEntry=TSharedPtr<FJsonObject>;
inline FString Duration(double Seconds) {
    const int Total=FMath::Max(0,FMath::FloorToInt(Seconds));
    return FString::Printf(TEXT("%02d:%02d:%02d"),Total/3600,(Total/60)%60,Total%60);
}
inline FString Reading(const FEntry& Meter) {
    if (Meter->HasTypedField<EJson::Null>(TEXT("value"))) return TEXT("—");
    const double Raw=Meter->GetNumberField(TEXT("value"));
    const FString Unit=Meter->GetStringField(TEXT("unit"));
    const int Digits=int(Meter->GetNumberField(TEXT("decimals")));
    if (Unit==TEXT("clock")) return Duration(Raw);
    const double Value=Display(Raw,Digits);
    if (Unit==TEXT("lat")||Unit==TEXT("lon")) {
        const TCHAR* Sign=Unit==TEXT("lat")?(Value<0?TEXT("S"):TEXT("N")):(Value<0?TEXT("W"):TEXT("E"));
        return FString::Printf(TEXT("%.3f° %s"),FMath::Abs(Value),Sign);
    }
    const FString Number=Digits==0?FString::Printf(TEXT("%.0f"),Value):
        Digits==1?FString::Printf(TEXT("%.1f"),Value):
        Digits==2?FString::Printf(TEXT("%.2f"),Value):FString::Printf(TEXT("%.3f"),Value);
    return Number+TEXT(" ")+Unit;
}
} // namespace SitaraReturn
