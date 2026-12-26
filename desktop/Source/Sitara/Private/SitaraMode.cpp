#include "SitaraMode.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/DirectionalLight.h"
#include "Engine/PointLight.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "InputKeyEventArgs.h"
#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"
#include "Engine/GameViewportClient.h"
#include "HAL/FileManager.h"
#include "Kismet/GameplayStatics.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "ProceduralMeshComponent.h"
#include "Serialization/JsonSerializer.h"
#include "UnrealClient.h"
#include "sitara/api.h"
#include "sitara/data.hpp"

namespace
{
using Json=TSharedPtr<FJsonObject>;
FString Read(si_session* Session,uint32 Kind,uint32 First=0)
{
    TArray<ANSICHAR> Bytes;
    Bytes.SetNumUninitialized(8192);
    size_t Length=si_read(Session,Kind,First,Bytes.GetData(),Bytes.Num());
    if (Length>static_cast<size_t>(Bytes.Num()))
    {
        Bytes.SetNumUninitialized(static_cast<int32>(Length));
        Length=si_read(Session,Kind,First,Bytes.GetData(),Bytes.Num());
    }
    return Length ? FString(UTF8_TO_TCHAR(Bytes.GetData())) : FString();
}

FVector Vec(const Json& Obj,const TCHAR* Field)
{
    const auto& A=Obj->GetArrayField(Field);
    return FVector(A[0]->AsNumber(),A[1]->AsNumber(),A[2]->AsNumber());
}

FQuat Quat(const Json& Obj,const TCHAR* Field)
{
    const auto& A=Obj->GetArrayField(Field);
    return FQuat(A[1]->AsNumber(),A[2]->AsNumber(),A[3]->AsNumber(),A[0]->AsNumber());
}

FVector Cm(FVector ENU) { return FVector(ENU.Y,ENU.X,ENU.Z)*100.; }
FQuat UnrealRotation(FQuat Q) { return FQuat(-Q.Y,-Q.X,-Q.Z,Q.W); }
}

ASitaraMode::ASitaraMode()
{
    PrimaryActorTick.bCanEverTick=true;
    PrimaryActorTick.bStartWithTickEnabled=true;
    DefaultPawnClass=nullptr;
    HUDClass=ASitaraHUD::StaticClass();
}

void ASitaraMode::StartPlay()
{
    Super::StartPlay();
    UWorld* World=GetWorld();
    Display=World->SpawnActor<AActor>();
    Camera=World->SpawnActor<ACameraActor>();
    Camera->GetCameraComponent()->bConstrainAspectRatio=false;
    Camera->GetCameraComponent()->SetFieldOfView(53);
    APlayerController* PC=World->GetFirstPlayerController();
    if (!PC) return;
    PC->SetViewTarget(Camera);
    PC->SetInputMode(FInputModeGameOnly());
    bLow=FParse::Param(FCommandLine::Get(),TEXT("SitaraLow"));
    bProbe=FParse::Param(FCommandLine::Get(),TEXT("SitaraProbe"));
    bKeys=FParse::Param(FCommandLine::Get(),TEXT("SitaraKeys"));
    bShowRig=bProbe || FParse::Param(FCommandLine::Get(),TEXT("SitaraRig"));
    Session=si_open(SI_ABI,sitara::data::scenario,sitara::data::revision,sitara::data::checksum,
                    sitara::data::seed,1,SI_CAP_TRAJECTORY|SI_CAP_REPLAY);
    if (!Session || !LoadPack(TEXT("rig")) || !LoadPack(bLow?TEXT("vehicle-low"):TEXT("vehicle"))
                 || !LoadPack(bLow?TEXT("pad-low"):TEXT("pad")) || !Sockets.Contains(TEXT("CAL.socket")))
    {
        Feedback=TEXT("Missing or incompatible flight data. Run tools/desktop_data.py and rebuild.");
        UE_LOG(LogTemp,Error,TEXT("SITARA %s"),*Feedback);
        si_close(Session);
        Session=nullptr;
        return;
    }

    GaugePoint=NewObject<UStaticMeshComponent>(Display);
    GaugePoint->SetStaticMesh(LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Sphere.Sphere")));
    GaugePoint->SetMobility(EComponentMobility::Movable);
    GaugePoint->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    GaugePoint->SetWorldScale3D(FVector(.17));
    GaugePoint->RegisterComponent();
    GaugePoint->SetMaterial(0,LoadObject<UMaterialInterface>(nullptr,
        TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial")));
    if (auto* Tip=GaugePoint->CreateDynamicMaterialInstance(0))
        Tip->SetVectorParameterValue(TEXT("Color"),FLinearColor(.96f,.36f,.04f));

    auto Light=[World](FRotator Facing,FLinearColor Colour,float Intensity)
    {
        ADirectionalLight* Sun=World->SpawnActor<ADirectionalLight>();
        auto* Component=Sun->GetLightComponent();
        Component->SetMobility(EComponentMobility::Movable);
        Component->SetIntensity(Intensity);
        Component->SetLightColor(Colour);
        Sun->SetActorRotation(Facing);
    };
    Light(FRotator(-28,35,0),FLinearColor(1,.84f,.69f),5.f);
    Light(FRotator(-45,216,0),FLinearColor(.48f,.66f,1),2.1f);
    Light(FRotator(18,-80,0),FLinearColor(.45f,.63f,.96f),1.8f);
    Sync();
    Present();
    UE_LOG(LogTemp,Display,TEXT("SITARA live ABI=%d components=%d"),SI_ABI,Meshes.Num());
}

void ASitaraMode::Sync()
{
    if (!Session) return;
    const auto Reader=TJsonReaderFactory<>::Create(Read(Session,SI_SNAPSHOT));
    if (!FJsonSerializer::Deserialize(Reader,State) || !State.IsValid()) {
        UE_LOG(LogTemp,Error,TEXT("SITARA invalid core snapshot"));
        return;
    }
    const auto Count=si_event_count(Session);
    if (Count!=LastEvent)
    {
        UE_LOG(LogTemp,Display,TEXT("SITARA events=%s"),*Read(Session,SI_EVENTS,LastEvent));
        LastEvent=Count;
    }
}

bool ASitaraMode::Issue(uint32 Action,double Value)
{
    if (!Session || !State) return false;
    const bool Fault=Action==SI_CUTOFF;
    const bool Clock=Action==SI_RATE || Action==SI_PAUSE || Action==SI_RESUME;
    const auto Code=si_send(Session,si_tick(Session),
        static_cast<uint32>(State->GetNumberField(TEXT("sequence")))+1,
        Fault?SI_INSTRUCTOR:SI_PILOT,Fault?SI_UPPER:(Clock?SI_CLOCK:SI_CAPSULE),Action,Value);
    Feedback=Code==SI_OK ? FString() : FString(UTF8_TO_TCHAR(si_message(Code)));
    Sync();
    return Code==SI_OK;
}

void ASitaraMode::EndPlay(const EEndPlayReason::Type Reason)
{
    si_close(Session);
    Session=nullptr;
    Super::EndPlay(Reason);
}

void ASitaraMode::Present()
{
    if (!Session || !State || !Camera) return;
    const FQuat SiteInv=Quat(State,TEXT("site")).Inverse();
    const FVector Position=Vec(State,TEXT("r"));
    const FVector Pad=Cm(SiteInv.RotateVector(Vec(State,TEXT("origin"))-Position));
    const FQuat Attitude=UnrealRotation(SiteInv*Quat(State,TEXT("q")));
    const FVector Centre=Cm(Vec(State,TEXT("com")));
    const double Degrees=-FMath::Fmod(State->GetNumberField(TEXT("world"))*20.,360.);
    GaugePoint->SetVisibility(bShowRig);
    GaugePoint->SetWorldLocation(FRotator(0,Degrees,0).RotateVector(Sockets[TEXT("CAL.socket")]));
    for (auto& Pair:Meshes) {
        const FString& Id=Pair.Key;
        Pair.Value->SetVisibility((Id==TEXT("CAL"))==bShowRig);
        if (Id==TEXT("CAL")) {
            Pair.Value->SetWorldLocationAndRotation(FVector::ZeroVector,FRotator::ZeroRotator);
        }
        else {
            const double Sense=Id==TEXT("ARM") ? -1. : Id==TEXT("UMB") ? 1. : 0.;
            const double Angle=Sense*90.*State->GetNumberField(TEXT("arm"));
            Pair.Value->SetWorldLocationAndRotation(Pad+Pivots[Id],FRotator(0,Angle,0));
        }
    }
    for (const auto& Entry:State->GetArrayField(TEXT("parts"))) {
        const Json Part=Entry->AsObject();
        const FString Id=Part->GetStringField(TEXT("id"));
        auto* Mesh=Meshes.FindRef(Id).Get();
        if (!Mesh) continue;
        if (Part->GetBoolField(TEXT("attached"))) {
            Mesh->SetWorldLocationAndRotation(Attitude.RotateVector(Pivots[Id]-Centre),Attitude);
        }
        else {
            const FQuat Spin=UnrealRotation(SiteInv*Quat(Part,TEXT("q")));
            const FVector Offset=Spin.RotateVector(Pivots[Id]-Cm(Vec(Part,TEXT("station"))));
            const FVector Where=Cm(SiteInv.RotateVector(Vec(Part,TEXT("r"))-Position));
            Mesh->SetVisibility(!bShowRig && Part->HasTypedField<EJson::Null>(TEXT("landed")));
            Mesh->SetWorldLocationAndRotation(Where+Offset,Spin);
        }
    }
    const uint32 Attached=static_cast<uint32>(State->GetNumberField(TEXT("attached")));
    const bool HasCore=(Attached&4)!=0, HasUpper=(Attached&8)!=0;
    const double Height=HasCore?2650.:(HasUpper?3050.:3680.);
    const double Distance=HasCore?12100.:(HasUpper?4900.:1630.);
    FVector Aim=Attitude.RotateVector(FVector(0,0,Height)-Centre);
    FVector Eye=Aim+FRotator(Elevation,Azimuth,0).Vector()*Distance*Zoom;
    double Fov=53;
    if (bShowRig) {
        Aim=FVector(80,45,146);
        Eye=Aim+FRotator(15,Azimuth-30,0).Vector()*700.*Zoom;
        Fov=62;
    }
    else if (View==1) {
        Eye=Pad+Pivots[TEXT("SLP")]+Sockets[TEXT("SLP.towerCam")];
        Aim=Attitude.RotateVector(FVector(0,0,3800)-Centre);
        Fov=72;
    }
    else if (View==2) {
        Eye=Pad+FVector(-71500,-163000,-400);
        const double Span=HasCore?5300.:(HasUpper?2100.:780.);
        Fov=FMath::Clamp(FMath::RadiansToDegrees(2.*FMath::Atan(Span*1.15/FVector::Distance(Aim,Eye)))*Zoom,.05,55.);
    }
    Camera->GetCameraComponent()->SetFieldOfView(static_cast<float>(Fov));
    Camera->SetActorLocationAndRotation(Eye,(Aim-Eye).Rotation());
}

void ASitaraMode::Input(float Seconds)
{
    auto* PC=GetWorld()->GetFirstPlayerController();
    if (!PC) return;
    if (PC->WasInputKeyJustPressed(EKeys::R)) bShowRig=!bShowRig;
    if (PC->WasInputKeyJustPressed(EKeys::Tab)) bShowHud=!bShowHud;
    if (PC->WasInputKeyJustPressed(EKeys::C)) View=(View+1)%3;
    if (PC->WasInputKeyJustPressed(EKeys::SpaceBar)) Issue(State->GetBoolField(TEXT("paused"))?SI_RESUME:SI_PAUSE);
    if (PC->WasInputKeyJustPressed(EKeys::H)) Issue(State->GetBoolField(TEXT("hold"))?SI_RELEASE:SI_HOLD);
    if (PC->WasInputKeyJustPressed(EKeys::Enter)) {
        if (!State->GetBoolField(TEXT("boarded"))) Issue(SI_BOARD);
        else if (!State->GetBoolField(TEXT("checked"))) Issue(SI_READY);
        else Issue(SI_COUNT);
    }
    if (PC->WasInputKeyJustPressed(EKeys::One)) Issue(SI_RATE,1);
    if (PC->WasInputKeyJustPressed(EKeys::Two)) Issue(SI_RATE,10);
    if (PC->WasInputKeyJustPressed(EKeys::Three)) Issue(SI_RATE,1000);
    if (PC->WasInputKeyJustPressed(EKeys::MouseScrollUp)) Zoom=FMath::Max(.22,Zoom*.9);
    if (PC->WasInputKeyJustPressed(EKeys::MouseScrollDown)) Zoom=FMath::Min(4.,Zoom/.9);
    if (PC->IsInputKeyDown(EKeys::Left)) Azimuth-=Seconds*42;
    if (PC->IsInputKeyDown(EKeys::Right)) Azimuth+=Seconds*42;
    if (PC->IsInputKeyDown(EKeys::Up)) Elevation+=Seconds*42;
    if (PC->IsInputKeyDown(EKeys::Down)) Elevation-=Seconds*42;
    if (PC->IsInputKeyDown(EKeys::LeftMouseButton)) {
        float X=0,Y=0;
        PC->GetInputMouseDelta(X,Y);
        Azimuth+=X*.25;
        Elevation-=Y*.25;
    }
    Elevation=FMath::Clamp(Elevation,-79.,79.);
}

void ASitaraMode::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    if (!Session || !State) return;
    if (bProbe) { Probe(); return; }
    if (bKeys) ExerciseControls();
    Input(DeltaSeconds);
    const double Rate=State->GetNumberField(TEXT("rate"));
    Budget+=FMath::Min(DeltaSeconds,.25f)*Rate*20;
    if (Budget>=1) {
        const int64 Now=si_tick(Session);
        const int64 Steps=FMath::FloorToInt64(Budget);
        const int64 End=si_advance(Session,Now+Steps,SI_STOP_EVENT|SI_STOP_RATE);
        Budget=End==Now+Steps ? Budget-Steps:0;
        Sync();
    }
    Present();
}

// Inject at the engine input boundary. These actions still have to cross
// PlayerInput, our actual bindings, interlocks and the fixed-step clock.
void ASitaraMode::ExerciseControls()
{
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (!PC || !Viewport || !PC->PlayerInput) {
        UE_LOG(LogTemp,Error,TEXT("SITARA missing player input"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    const FKey Keys[]={EKeys::Enter,EKeys::Enter,EKeys::Enter,EKeys::H,EKeys::Three,
                       EKeys::C,EKeys::SpaceBar,EKeys::C,EKeys::SpaceBar,EKeys::H,EKeys::C};
    const int Frame=ProbeFrame++ - 12;
    if (Frame<0) return;
    const int Index=Frame/10, Step=Frame%10;
    if (Index>=UE_ARRAY_COUNT(Keys)) {
        UE_LOG(LogTemp,Display,TEXT("SITARA key proof complete"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    if (Step==0 || Step==3) {
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Keys[Index],
            Step==0 ? IE_Pressed : IE_Released,FPlatformTime::Cycles64()));
    }
    if (Step==8) {
        UE_LOG(LogTemp,Display,TEXT("SITARA key=%d view=%d snapshot=%s"),Index,View,*Read(Session,SI_SNAPSHOT));
        if (Index==0 || Index==5 || Index==7) {
            const FString File=FPaths::ProjectSavedDir()/TEXT("Screenshots")/FString::Printf(TEXT("input-%02d.png"),Index);
            IFileManager::Get().MakeDirectory(*FPaths::GetPath(File),true);
            FScreenshotRequest::RequestScreenshot(File,false,false);
        }
    }
}

void ASitaraMode::Probe()
{
    static const int64 Ticks[]={0,90,400,1200,1300,3900,4030,7000,18000,70000,177000};
    constexpr int32 FramesPerShot=30;
    const int32 Index=ProbeFrame/FramesPerShot;
    const int32 Step=ProbeFrame%FramesPerShot;
    if (Index>=UE_ARRAY_COUNT(Ticks)) {
        UE_LOG(LogTemp,Display,TEXT("SITARA proof complete"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    if (Step==0) {
        bShowRig=Index<2;
        bShowHud=Index!=1 && Index!=3;
        if (Index==0) {
            Issue(SI_BOARD);
            Issue(SI_READY);
            Issue(SI_COUNT);
        }
        si_advance(Session,Ticks[Index],0);
        Sync();
        Present();
        const FVector Socket=GaugePoint->GetComponentLocation();
        for (const TCHAR* Id:{TEXT("HS.1"),TEXT("CM"),TEXT("ARM")}) {
            UE_LOG(LogTemp,Display,TEXT("SITARA item=%s at=%s"),Id,*Meshes[Id]->GetComponentLocation().ToString());
        }
        UE_LOG(LogTemp,Display,TEXT("SITARA shot=%d socket=%s snapshot=%s"),Index,*Socket.ToString(),*Read(Session,SI_SNAPSHOT));
    }
    if (Step==FramesPerShot-8) {
        const FString File=FPaths::ProjectSavedDir()/TEXT("Screenshots")/FString::Printf(TEXT("sitara-%02d.png"),Index);
        IFileManager::Get().MakeDirectory(*FPaths::GetPath(File),true);
        FScreenshotRequest::RequestScreenshot(File,false,false);
    }
    ++ProbeFrame;
}
