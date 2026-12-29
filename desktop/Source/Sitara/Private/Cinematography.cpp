#include "SitaraMode.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "Dom/JsonObject.h"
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

bool ASitaraMode::CameraInput(APlayerController* PC) {
    const auto Hit=[PC](const FKey& Key){return PC->WasInputKeyJustPressed(Key);};
    const bool Toggle=Hit(EKeys::P)||Hit(EKeys::Gamepad_DPad_Up);
    if (Toggle && !bOnFoot) {
        bDirected=!bDirected;
        bInCabin=bShowRig=false;
        CutTo(0);
        Azimuth=194.;Elevation=-14.;Zoom=1.;
        FlightZoom=ServiceZoom=1.;
        ServiceTilt=ServiceAzimuth=0.;
        bResetReceiver=true;
        return true;
    }
    if (!bDirected) return false;
    const bool CameraKey=Hit(EKeys::C)||Hit(EKeys::Gamepad_RightShoulder);
    const bool Move=Hit(EKeys::Left)||Hit(EKeys::Right)||Hit(EKeys::Up)||Hit(EKeys::Down)||
        PC->IsInputKeyDown(EKeys::LeftMouseButton)||
        FMath::Abs(PC->GetInputAnalogKeyState(EKeys::Gamepad_RightX))>.16||
        FMath::Abs(PC->GetInputAnalogKeyState(EKeys::Gamepad_RightY))>.16;
    if (CameraKey || Move || Hit(EKeys::Y)||Hit(EKeys::Gamepad_DPad_Left)||Hit(EKeys::R)||
        Hit(EKeys::X)||Hit(EKeys::Z)||Hit(EKeys::Gamepad_DPad_Right)||Hit(EKeys::V)||
        Hit(EKeys::Gamepad_FaceButton_Right)||Hit(EKeys::J)||Hit(EKeys::G)||
        Hit(EKeys::MouseScrollUp)||Hit(EKeys::MouseScrollDown)||Hit(EKeys::Equals)||Hit(EKeys::Hyphen)) {
        bDirected=false;
        if (CameraKey || Move) CutTo(0);
        return CameraKey;
    }
    return false;
}

void ASitaraMode::CutTo(int Shot) {
    if (View==Shot) return;
    if (auto* PCM=GetWorld()->GetFirstPlayerController()->PlayerCameraManager.Get())
        PCM->SetGameCameraCutThisFrame();
    View=Shot;
    bResetReceiver=true;
}

int ASitaraMode::PreferredShot() const {
    // Only the observed mechanism states and flight events can trigger cuts.
    // In a hold the shot waits with the mechanism. Seeking needs no history.
    const FString Phase=State->GetStringField(TEXT("phase"));
    if (Phase==TEXT("failed") || Phase==TEXT("scrub")) return 0;
    if (State->HasTypedField<EJson::Null>(TEXT("releaseTick"))) {
        const double Arm=State->GetNumberField(TEXT("arm"));
        const double Service=State->GetNumberField(TEXT("umbilical"));
        if (Arm>0 && Arm<1.) return 3;
        if (Service>0 && Service<1.) return 4;
        return Service>=1. ? 2:0;
    }
    if (State->GetNumberField(TEXT("met"))<8. && State->GetNumberField(TEXT("altitude"))<500.) return 2;
    if (!Sockets.Contains(TEXT("CY.westEye")) || !((int)State->GetNumberField(TEXT("attached"))&8)) return 0;
    for (const auto& Entry:State->GetArrayField(TEXT("parts"))) {
        const auto Part=Entry->AsObject();
        if (Part->GetStringField(TEXT("id"))!=TEXT("HS.1")) continue;
        if (Part->GetBoolField(TEXT("attached"))) return (int(State->GetNumberField(TEXT("firing")))&4)?7:0;
        const auto Released=FCString::Atoi64(*Part->GetStringField(TEXT("released")));
        if (si_tick(Session)-Released<120 && Part->HasTypedField<EJson::Null>(TEXT("landed"))) return 7;
    }
    return 0;
}

bool ASitaraMode::ClearPath(const FVector& Eye,const FVector& Aim,const FVector& Center) const {
    const double Radius=State->GetNumberField(TEXT("radius"))*100.;
    if (FMath::PointDistToSegmentSquared(Center,Eye,Aim)<Radius*Radius) return false;
    // Test the remote lens against the actual pad steel. Work in component
    // space and discard entire sections before touching individual triangles.
    for (const auto* Id:{TEXT("SLP"),TEXT("LPS"),TEXT("ARM"),TEXT("UMB")}) {
        auto* Mesh=Meshes.FindRef(Id).Get();
        if (!Mesh) continue;
        const auto& Transform=Mesh->GetComponentTransform();
        const FVector A=Transform.InverseTransformPosition(Eye), B=Transform.InverseTransformPosition(Aim);
        for (int I=0;I<Mesh->GetNumSections();++I) {
            const auto& Section=*Mesh->GetProcMeshSection(I);
            if (!FMath::LineBoxIntersection(Section.SectionLocalBox,A,B,B-A)) continue;
            const auto& V=Section.ProcVertexBuffer;
            const auto& T=Section.ProcIndexBuffer;
            FVector Point,Normal;
            for (int J=0;J+2<T.Num();J+=3) {
                if (FMath::SegmentTriangleIntersection(A,B,V[T[J]].Position,V[T[J+1]].Position,
                    V[T[J+2]].Position,Point,Normal)) return false;
            }
        }
    }
    return true;
}

void ASitaraMode::GradeShot(bool Enabled) {
    if (Enabled==bAppliedGrade) return;
    auto* Optics=Camera->GetCameraComponent();
    auto& Grade=Optics->PostProcessSettings;
    Grade.bOverride_ColorSaturation=Grade.bOverride_ColorContrast=Enabled;
    Grade.bOverride_VignetteIntensity=Grade.bOverride_BloomIntensity=Enabled;
    Grade.ColorSaturation=FVector4(1.,1.,1.,.955);
    Grade.ColorContrast=FVector4(1.,1.,1.,1.055);
    Grade.bOverride_BloomThreshold=Enabled;
    Grade.bOverride_MotionBlurAmount=Grade.bOverride_MotionBlurMax=Enabled;
    Grade.VignetteIntensity=.17f;
    Grade.BloomThreshold=1.65f;
    Grade.BloomIntensity=.33f;
    Grade.MotionBlurAmount=.24f;
    Grade.MotionBlurMax=1.4f;
    bAppliedGrade=Enabled;
}

void ASitaraMode::ExerciseCamera() {
    const auto Dir=FPaths::ProjectSavedDir()/TEXT("Screenshots");
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (CameraPlan.IsEmpty()) {
        if (!FFileHelper::LoadFileToStringArray(CameraPlan,*(Dir/TEXT("camera-plan.txt"))) ||
            CameraPlan.IsEmpty() || !PC || !Viewport || !PC->PlayerInput ||
            !Issue(SI_BOARD) || !Issue(SI_READY) || !Issue(SI_COUNT)) {
            UE_LOG(LogTemp,Error,TEXT("SITARA missing camera proof inputs"));
            FPlatformMisc::RequestExit(false);return;
        }
    }
    if (ProbeFrame>=CameraPlan.Num()) {
        UE_LOG(LogTemp,Display,TEXT("SITARA camera complete"));
        FPlatformMisc::RequestExit(false);return;
    }
    TArray<FString> Fields;
    CameraPlan[ProbeFrame].ParseIntoArrayWS(Fields);
    if (Fields.Num()!=3) {FPlatformMisc::RequestExit(false);return;}
    const int64 Tick=FCString::Atoi64(*Fields[0]);
    const bool Capture=Fields[2]==TEXT("1");
    const auto Key=Fields[1]==TEXT("P")?EKeys::P:Fields[1]==TEXT("Right")?EKeys::Right:
        Fields[1]==TEXT("C")?EKeys::C:Fields[1]==TEXT("Gamepad_DPad_Up")?EKeys::Gamepad_DPad_Up:EKeys::Invalid;
    if (!CameraStep) {
        if (si_advance(Session,Tick,0)!=Tick) {FPlatformMisc::RequestExit(false);return;}
        Sync();
        bShowHud=(CameraCaptures%5==0 || Key.IsValid());
    }
    if (Key.IsValid() && (CameraStep==2||CameraStep==3)) {
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,IPlatformInputDeviceMapper::Get().GetDefaultInputDevice(),
            Key,CameraStep==2?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    }
    Input(.05f);
    Present();
    if (CameraStep==(Capture?9:0)) {
        auto Row=MakeShared<FJsonObject>();
        auto Vector=[&](const TCHAR* Name,FVector V) {
            TArray<TSharedPtr<FJsonValue>> Values;
            for (double N:{V.Y,V.X,V.Z}) Values.Add(MakeShared<FJsonValueNumber>(N));
            Row->SetArrayField(Name,Values);
        };
        Vector(TEXT("eye"),Camera->GetActorLocation()*.01);
        Vector(TEXT("cm"),Meshes[TEXT("CM")]->GetComponentLocation()*.01);
        Vector(TEXT("forward"),Camera->GetActorForwardVector());
        Vector(TEXT("up"),Camera->GetActorUpVector());
        Row->SetNumberField(TEXT("tick"),si_tick(Session));
        Row->SetNumberField(TEXT("view"),View);
        Row->SetBoolField(TEXT("directed"),bDirected);
        Row->SetBoolField(TEXT("grade"),bAppliedGrade);
        Row->SetNumberField(TEXT("fov"),Camera->GetCameraComponent()->FieldOfView);
        if (Capture) {
            Row->SetObjectField(TEXT("state"),State);
            const auto File=Dir/FString::Printf(TEXT("camera-%02d.png"),CameraCaptures++);
            FScreenshotRequest::RequestScreenshot(File,false,false);
        }
        FString Data;
        const auto Writer=TJsonWriterFactory<TCHAR,TCondensedJsonPrintPolicy<TCHAR>>::Create(&Data);
        FJsonSerializer::Serialize(Row,Writer);
        UE_LOG(LogTemp,Display,TEXT("SITARA shot=%s"),*Data);
    }
    if (++CameraStep>=(Capture?14:1)) {CameraStep=0; ++ProbeFrame;}
}
