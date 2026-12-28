#pragma once
#include "CoreMinimal.h"
#include "Dom/JsonObject.h"
#include "sitara/vent.h"

namespace SitaraGround {
// Both consumers may reuse their buffers after seeking into a dry interval.
inline double Vent(const TSharedPtr<FJsonObject>& State,double* History)
{
    FMemory::Memzero(History,sizeof(double)*SI_VENT_WORDS);
    if (!State->HasTypedField<EJson::Object>(TEXT("yard"))) return 0.;
    const auto Yard=State->GetObjectField(TEXT("yard"));
    if (Yard->HasTypedField<EJson::Array>(TEXT("ventTrail"))) {
        const auto& Words=Yard->GetArrayField(TEXT("ventTrail"));
        if (!ensure(Words.Num()<=SI_VENT_WORDS)) return -1.;
        for (int32 I=0;I<Words.Num();++I) History[I]=Words[I]->AsNumber();
    }
    return Yard->GetNumberField(TEXT("ventAge"));
}
}
