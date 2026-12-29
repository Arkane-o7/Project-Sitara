#include "SitaraMode.h"
#include "SitaraCamera.h"
#include "Components/SpotLightComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"
#include "InputCoreTypes.h"
#include "InputKeyEventArgs.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "ProceduralMeshComponent.h"
#include "Serialization/JsonSerializer.h"
#include "UnrealClient.h"
#include "sitara/api.h"

void ASitaraMode::ExercisePreparation() {
    struct Step {const TCHAR* Label; FKey Key; int32 Ticks;};
    static const Step Steps[]={
#include "PreparationSteps.inl"
    };
    constexpr int32 Frames=15;
    const int32 I=ProbeFrame/Frames,K=ProbeFrame%Frames;
    if (I>=UE_ARRAY_COUNT(Steps)) {
        UE_LOG(LogTemp,Display,TEXT("SITARA preparation complete"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    const auto& Sample=Steps[I];
    const auto Fail=[&](){
        UE_LOG(LogTemp,Error,TEXT("SITARA preparation failed at %s"),Sample.Label);
        FPlatformMisc::RequestExit(false);
    };
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (!PC || !PC->PlayerInput || !Viewport || TestLibrary.IsEmpty() || !Session) {Fail();return;}
    if (Sample.Key.IsValid() && (K==2 || K==3)) {
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Sample.Key,
            K==2?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    }
    Input(.05f);
    if (K==7 && Sample.Ticks) {
        const int64 End=si_tick(Session)+Sample.Ticks;
        while (si_tick(Session)<End) {
            const int64 Before=si_tick(Session);
            if (si_advance(Session,FMath::Min<int64>(End,Before+1200),SI_STOP_RATE|SI_STOP_EVENT)<=Before) {
                Fail();return;
            }
        }
        Sync();
    }
    Present();
    if (K==Frames-3) {
        auto Out=MakeShared<FJsonObject>();
        Out->SetStringField(TEXT("label"),Sample.Label);
        Out->SetObjectField(TEXT("state"),State);
        Out->SetBoolField(TEXT("hud"),bShowHud);
        Out->SetBoolField(TEXT("offered"),CanPrepare());
        Out->SetBoolField(TEXT("onFoot"),bOnFoot);
        Out->SetStringField(TEXT("lens"),Preparing()?PreparationLens():FString());
        const auto* Optics=CastChecked<USitaraOptics>(Camera->GetCameraComponent());
        Out->SetNumberField(TEXT("near"),Optics->CloseLensCm);
        Out->SetNumberField(TEXT("fov"),Optics->FieldOfView);
        const auto Describe=[](const FVector& V){
            TArray<TSharedPtr<FJsonValue>> A;
            for (const double N:{V.X,V.Y,V.Z}) A.Add(MakeShared<FJsonValueNumber>(N));
            return A;
        };
        Out->SetArrayField(TEXT("eye"),Describe(Camera->GetActorLocation()));
        Out->SetArrayField(TEXT("ahead"),Describe(Camera->GetActorForwardVector()));
        auto Rig=MakeShared<FJsonObject>();
        const auto SavePose=[&](const FString& Id,const UProceduralMeshComponent* Part){
            if (!Part->IsVisible()) return;
            const FQuat Q=Part->GetComponentQuat();
            auto Pose=MakeShared<FJsonObject>();
            Pose->SetArrayField(TEXT("cm"),Describe(Part->GetComponentLocation()));
            auto R=Describe(FVector(Q.X,Q.Y,Q.Z));
            R.Insert(MakeShared<FJsonValueNumber>(Q.W),0);
            Pose->SetArrayField(TEXT("wxyz"),R);
            Pose->SetNumberField(TEXT("sections"),Part->GetNumSections());
            Rig->SetObjectField(Id,Pose);
        };
        for (const auto& Mesh:Meshes)
            if (Mesh.Key.StartsWith(TEXT("REC."))) SavePose(Mesh.Key,Mesh.Value.Get());
        for (const auto& Lens:ClearShields) {
            SavePose(Lens.Key+TEXT(".visor"),Lens.Value.Get());
            if (Meshes.FindChecked(Lens.Key)->IsMeshSectionVisible(RescueLensSection.FindChecked(Lens.Key))==Preparing()) {
                Fail();return;
            }
        }
        Out->SetObjectField(TEXT("parts"),Rig);
        auto Power=MakeShared<FJsonObject>();
        for (const auto& Pair:ShuttleLamps) {
            FLinearColor Actual;
            if (!Pair.Value->GetVectorParameterValue(FMaterialParameterInfo(TEXT("LampRadiance")),Actual)) {
                Fail();return;
            }
            Power->SetNumberField(Pair.Key,Actual.R);
        }
        int32 Enabled=0;
        for (const auto& Lamp:ShuttleBeams) if (Lamp->IsVisible()) ++Enabled;
        Out->SetNumberField(TEXT("beams"),Enabled);
        Out->SetObjectField(TEXT("radiance"),Power);
        FString Data;
        auto Writer=TJsonWriterFactory<TCHAR,TCondensedJsonPrintPolicy<TCHAR>>::Create(&Data);
        const auto File=FPaths::ProjectSavedDir()/FString::Printf(TEXT("Screenshots/preparation-%02d"),I);
        if (!FJsonSerializer::Serialize(Out,Writer) ||
            !FFileHelper::SaveStringToFile(Data,*(File+TEXT(".json")),FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM)) {
            Fail();return;
        }
        FScreenshotRequest::RequestScreenshot(File+TEXT(".png"),false,false);
        UE_LOG(LogTemp,Display,TEXT("SITARA preparation=%d %s tick=%lld"),I,Sample.Label,static_cast<long long>(si_tick(Session)));
    }
    ++ProbeFrame;
}
