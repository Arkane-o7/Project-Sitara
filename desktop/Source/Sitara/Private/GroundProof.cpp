#include "SitaraMode.h"
#include "SitaraCamera.h"
#include "FlightEvents.h"
#include "Dom/JsonObject.h"
#include "Components/SpotLightComponent.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"
#include "InputCoreTypes.h"
#include "InputKeyEventArgs.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "ProceduralMeshComponent.h"
#include "Serialization/JsonSerializer.h"
#include "UnrealClient.h"
#include "sitara/api.h"

namespace SitaraGroundProof {
struct FStep {const TCHAR* Name; FKey Key; int64 Goal;};

void Triple(FJsonObject& Out,const TCHAR* Field,const FVector& V) {
    Out.SetArrayField(Field,{MakeShared<FJsonValueNumber>(V.X),MakeShared<FJsonValueNumber>(V.Y),
                             MakeShared<FJsonValueNumber>(V.Z)});
}

void Rotation(FJsonObject& Out,const FQuat& Q) {
    Out.SetArrayField(TEXT("q"),{MakeShared<FJsonValueNumber>(Q.W),MakeShared<FJsonValueNumber>(Q.X),
                                MakeShared<FJsonValueNumber>(Q.Y),MakeShared<FJsonValueNumber>(Q.Z)});
}
}

// The only injected values are local player keys and observation times.
// Tests use the same title loader, recording library and inputs as play.
void ASitaraMode::ExerciseGround() {
    using namespace SitaraGroundProof;
    static const FStep Plan[]={
#include "GroundSteps.inl"
    };
    constexpr int Frames=18;
    const int I=ProbeFrame/Frames,K=ProbeFrame%Frames;
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (!PC || !PC->PlayerInput || !Viewport || TestLibrary.IsEmpty() || !Session) {
        UE_LOG(LogTemp,Error,TEXT("SITARA ground needs an isolated player and a live session"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    if (I>=UE_ARRAY_COUNT(Plan)) {
        CheckWrites(true);
        UE_LOG(LogTemp,Display,TEXT("SITARA ground complete"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    const auto& Step=Plan[I];
    // Leave two additional game ticks for continuous camera axes.
    // Hold the engineer's strafe through the 20-tick interval.
    const int Release=Step.Key==EKeys::D && Step.Goal>=0?12:
        (Step.Key==EKeys::Right || Step.Key==EKeys::Up)?5:3;
    if (Step.Key.IsValid() && (K==2 || K==Release)) {
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Step.Key,
            K==2?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    }
    if (Title) TitleInput(.06);
    else Input(.05);
    if (K==9 && StartingPhase()) return;
    if (K==9 && Step.Goal>=0) {
        const bool GroundWork=AtYard();
        while (si_tick(Session)<Step.Goal) {
            const int64 Now=si_tick(Session);
            const int64 Stop=FMath::Min<int64>(Step.Goal,Now+1200);
            const int64 End=si_advance(Session,Stop,SI_STOP_EVENT|SI_STOP_RATE);
            if (End<=Now || End>Stop) {
                UE_LOG(LogTemp,Error,TEXT("SITARA ground stopped at %s"),Step.Name);
                FPlatformMisc::RequestExit(false);
                return;
            }
            Preserve();
        }
        Sync();
        if (GroundWork && !AtYard() && !Study) SetReplayMouse(false);
    }
    Present();
    if (K==Frames-3) {
        auto Out=MakeShared<FJsonObject>();
        Out->SetStringField(TEXT("label"),Step.Name);
        Out->SetObjectField(TEXT("state"),State);
        ReportStart(*Out);
        Out->SetBoolField(TEXT("inspect"),Study.IsValid());
        Out->SetBoolField(TEXT("replay"),Replay.IsValid());
        Out->SetBoolField(TEXT("menu"),Files.IsValid());
        Out->SetBoolField(TEXT("pointer"),PC->bShowMouseCursor);
        Out->SetBoolField(TEXT("hud"),bShowHud);
        Out->SetBoolField(TEXT("walk"),bOnFoot);
        Out->SetBoolField(TEXT("mist"),Vapour && Vapour->IsVisible());
        Out->SetNumberField(TEXT("lens"),WorkView);
        Out->SetNumberField(TEXT("pan"),WorkPan);
        Out->SetNumberField(TEXT("tilt"),WorkPitch);
        Out->SetNumberField(TEXT("zoom"),WorkZoom);
        int32 Width=0,HeightPx=0;
        PC->GetViewportSize(Width,HeightPx);
        Out->SetNumberField(TEXT("width"),Width);
        Out->SetNumberField(TEXT("height"),HeightPx);
        const auto* Optics=CastChecked<USitaraOptics>(Camera->GetCameraComponent());
        Out->SetNumberField(TEXT("horizontal"),Optics->FieldOfView);
        Out->SetNumberField(TEXT("shiftX"),Optics->Shift.X);
        Out->SetNumberField(TEXT("shiftY"),Optics->Shift.Y);
        if (const auto* MST=Meshes.FindRef(TEXT("FLP.MST")).Get())
            Triple(*Out,TEXT("mst"),MST->GetComponentLocation());
        Triple(*Out,TEXT("eye"),Camera->GetActorLocation());
        Triple(*Out,TEXT("forward"),Camera->GetActorForwardVector());
        Triple(*Out,TEXT("up"),Camera->GetActorUpVector());
        TArray<TSharedPtr<FJsonValue>> Events;
        if (!SitaraEvents::ReadAll(Session,Events)) {FPlatformMisc::RequestExit(false);return;}
        Out->SetArrayField(TEXT("events"),Events);
        auto Rig=MakeShared<FJsonObject>();
        // Read actual component transforms in UE centimetres after presentation.
        // Compare against SI independently in tests/desktop_ground.py.
        if (AtYard() && !Title && !Study) {
            const auto Yard=State->GetObjectField(TEXT("yard"));
            for (const TCHAR* Group:{TEXT("poses"),TEXT("platforms"),TEXT("hoist")}) {
                if (!Yard->HasTypedField<EJson::Array>(Group)) continue;
                for (const auto& Item:Yard->GetArrayField(Group)) {
                    const auto Id=Item->AsObject()->GetStringField(TEXT("id"));
                    const auto* Mesh=Meshes.FindRef(Id).Get();
                    if (!Mesh) continue;
                    auto Part=MakeShared<FJsonObject>();
                    Triple(*Part,TEXT("at"),Mesh->GetComponentLocation());
                    Triple(*Part,TEXT("scale"),Mesh->GetComponentScale());
                    Rotation(*Part,Mesh->GetComponentQuat());
                    Part->SetBoolField(TEXT("visible"),Mesh->IsVisible());
                    Rig->SetObjectField(Id,Part);
                }
            }
        }
        Out->SetObjectField(TEXT("rig"),Rig);
        Out->SetBoolField(TEXT("low"),bLow);
        TArray<TSharedPtr<FJsonValue>> Lamps;
        for(const auto& Source:BayLights) {
            if (!Source->IsVisible()) continue;
            auto Lamp=MakeShared<FJsonObject>();
            Triple(*Lamp,TEXT("source"),Source->GetComponentLocation());
            Triple(*Lamp,TEXT("beam"),Source->GetForwardVector());
            Lamp->SetNumberField(TEXT("power"),Source->Intensity);
            Lamp->SetNumberField(TEXT("inner"),Source->InnerConeAngle);
            Lamp->SetNumberField(TEXT("outer"),Source->OuterConeAngle);
            Lamp->SetNumberField(TEXT("radius"),Source->AttenuationRadius);
            Lamps.Add(MakeShared<FJsonValueObject>(Lamp));
        }
        Out->SetArrayField(TEXT("lamps"),Lamps);
        FString Data;
        auto Writer=TJsonWriterFactory<TCHAR,TCondensedJsonPrintPolicy<TCHAR>>::Create(&Data);
        const auto File=FPaths::ProjectSavedDir()/FString::Printf(TEXT("Screenshots/ground-%02d"),I);
        if (!FJsonSerializer::Serialize(Out,Writer) ||
            !FFileHelper::SaveStringToFile(Data,*(File+TEXT(".json")),FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM)) {
            UE_LOG(LogTemp,Error,TEXT("SITARA ground cannot save %s"),Step.Name);
            FPlatformMisc::RequestExit(false);
            return;
        }
        FScreenshotRequest::RequestScreenshot(File+TEXT(".png"),false,false);
        UE_LOG(LogTemp,Display,TEXT("SITARA ground=%d %s tick=%lld"),I,Step.Name,static_cast<long long>(si_tick(Session)));
    }
    ++ProbeFrame;
}
