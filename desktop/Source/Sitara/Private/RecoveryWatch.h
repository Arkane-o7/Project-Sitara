#pragma once
#include "ControlReadout.h"
#include "sitara/api.h"

// Selection and readouts belong to the interface. Ship commands, availability,
// the delayed fix and all water measurements come from the simulation.
namespace SitaraControl {
struct FRecoveryWatch {
    Report Team,Best,Chart,Sea,Exit,Well,Panel,Boat;
    bool Predicted,Held,Complete;
    int32 Received;

    explicit FRecoveryWatch(const Report& State)
        :Team(SubReport(State,TEXT("recovery"))),Best(SubReport(Team,TEXT("best"))),
         Chart(SubReport(Team,TEXT("plot"))),Sea(SubReport(Team,TEXT("approach"))),
         Exit(SubReport(Team,TEXT("egress"))),Well(SubReport(Team,TEXT("well"))),
         Panel(SubReport(State,TEXT("returnDesk"))),Boat(SubReport(Team,TEXT("boat"))),
         Predicted(Best && Best->GetStringField(TEXT("source"))==TEXT("prediction")),
         Held(Chart && Chart->GetBoolField(TEXT("held"))),
         Complete(State->GetStringField(TEXT("phase"))==TEXT("recovered")) {
        const int32 Mask=Exit?int32(Exit->GetNumberField(TEXT("received"))):0;
        Received=(Mask&1)+((Mask>>1)&1)+((Mask>>2)&1);
    }
    const TCHAR* Source() const {
        if (!Best) return TEXT("NO FIX");
        if (Held) return TEXT("HELD FIX");
        if (Predicted) return TEXT("PREDICTED");
        const FString Type=Best->GetStringField(TEXT("source"));
        return Type==TEXT("direct")?TEXT("IN SIGHT"):Type==TEXT("flash")?TEXT("FLASH FIX"):TEXT("RADIO FIX");
    }
    bool InWell() const {
        return Well && Well->HasTypedField<EJson::String>(TEXT("start"));
    }
    FString Signature() const {
        // Extra samples at 4 Hz while afloat. A new indication, observation,
        // assignment or command can force an earlier redraw.
        const int64 Tick=Sea?FCString::Atoi64(*Sea->GetStringField(TEXT("tick"))):-1;
        const FString Epoch=Best?Best->GetStringField(TEXT("epoch")):FString(TEXT("-"));
        const FString Order=Boat?Boat->GetStringField(TEXT("order")):FString(TEXT("-"));
        return FString::Printf(TEXT("%s/%s/%s/%lld/%d/%d/%d/%d/%d/"),Source(),*Epoch,*Order,
            static_cast<long long>(Tick/5),Chart?int(Chart->GetNumberField(TEXT("step"))):0,
            Boat && Boat->GetBoolField(TEXT("ready")),Received,Exit?int(Exit->GetNumberField(TEXT("active"))):0,InWell());
    }
    Report Selected(const FString& Name,bool Next=false) const {
        if (!Panel) return {};
        Report First;
        bool Found=false;
        for (const auto& Value:Panel->GetArrayField(TEXT("options"))) {
            const auto Option=Value->AsObject();
            const int32 Action=int32(Option->GetNumberField(TEXT("action")));
            if ((Action!=SI_RECOVER && Action!=SI_WELL && Action!=SI_EXIT) ||
                Option->GetBoolField(TEXT("confirm")) || Option->GetNumberField(TEXT("step"))!=0.) continue;
            if (!First) First=Option;
            if (Found) return Option;
            if (Option->GetStringField(TEXT("label"))==Name) {
                if (!Next) return Option;
                Found=true;
            }
        }
        return First;
    }
};
}
