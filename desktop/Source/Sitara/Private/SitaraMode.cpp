#include "SitaraMode.h"
#include "CheckpointLibrary.h"
#include "Study.h"
#include "SitaraSound.h"
#include "SitaraCamera.h"
#include "GroundPanel.h"
#include "Misc/App.h"
#include "Misc/ConfigCacheIni.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SpotLightComponent.h"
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

// Preserve the original nine indices. At the pad visit the three matched
// camera stations before advancing the simulation for the daylight pass.
static int SurveyIndex(int Order)
{
    // Predawn views (including N25 and U38) come first. Never
    // rewind a live session between renderer observations.
    static constexpr int Stations[]={0,1,2,3,4,5,9,10,11,28,30,6,7,8,
        12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,29};
    return Order<UE_ARRAY_COUNT(Stations)?Stations[Order]:-1;
}

void ASitaraMode::StartPlay()
{
    Super::StartPlay();
    // Presentation only. Recordings and the simulation have stable identifiers.
    GConfig->GetString(TEXT("/Script/EngineSettings.GeneralProjectSettings"),TEXT("ProjectName"),ProductName,GGameIni);
    if (ProductName.IsEmpty()) ProductName=FApp::GetProjectName();
    for (TCHAR C:ProductName) {
        if (C<'A'||C>'Z'||ProductName.Len()>8) {PanelName=ProductName;break;}
        if (!PanelName.IsEmpty()) PanelName+=TEXT(" ");
        PanelName.AppendChar(C);
    }
    UE_LOG(LogTemp,Display,TEXT("SITARA archive=%s"),UTF8_TO_TCHAR(SITARA_CORE_DIGEST));
    UWorld* World=GetWorld();
    Display=World->SpawnActor<AActor>();
    Camera=World->SpawnActor<ASitaraCamera>();
    Camera->GetCameraComponent()->bConstrainAspectRatio=false;
    Camera->GetCameraComponent()->bOverrideAspectRatioAxisConstraint=true;
    Camera->GetCameraComponent()->SetAspectRatioAxisConstraint(AspectRatio_MaintainXFOV);
    Camera->GetCameraComponent()->SetFieldOfView(53);
    APlayerController* PC=World->GetFirstPlayerController();
    if (!PC) return;
    PC->SetViewTarget(Camera);
    PC->SetInputMode(FInputModeGameOnly());
    bLow=FParse::Param(FCommandLine::Get(),TEXT("SitaraLow"));
    bStudyProof=FParse::Param(FCommandLine::Get(),TEXT("SitaraInspectTest"));
    if (FParse::Value(FCommandLine::Get(),TEXT("SitaraFilesTest="),TestLibrary)) {
        FGuid Safe;
        if (!FGuid::ParseExact(TestLibrary,EGuidFormats::Digits,Safe)) {
            UE_LOG(LogTemp,Error,TEXT("SITARA invalid recording test folder"));
            FPlatformMisc::RequestExit(false);
            return;
        }
    }
    bReplayProof=!TestLibrary.IsEmpty() && FParse::Param(FCommandLine::Get(),TEXT("SitaraReplayTest"));
    bMapProof=FParse::Param(FCommandLine::Get(),TEXT("SitaraMapTest"));
    bTrackProof=FParse::Param(FCommandLine::Get(),TEXT("SitaraTrackTest"));
    bDeskProof=FParse::Param(FCommandLine::Get(),TEXT("SitaraControlTest"));
    bSoundProof=FParse::Param(FCommandLine::Get(),TEXT("SitaraSoundTest"));
    bLaunchProof=FParse::Param(FCommandLine::Get(),TEXT("SitaraLaunchTest"));
    bProbe=FParse::Param(FCommandLine::Get(),TEXT("SitaraProbe"));
    bKeys=FParse::Param(FCommandLine::Get(),TEXT("SitaraKeys"));
    bCabinProof=FParse::Param(FCommandLine::Get(),TEXT("SitaraCabinTest"));
    bWalkProof=bCabinProof || FParse::Param(FCommandLine::Get(),TEXT("SitaraWalkTest"));
    bSurvey=FParse::Param(FCommandLine::Get(),TEXT("SitaraSurvey"));
    bOnFoot=FParse::Param(FCommandLine::Get(),TEXT("SitaraWalk"));
    bShowRig=bProbe || FParse::Param(FCommandLine::Get(),TEXT("SitaraRig"));
    Session=si_open(SI_ABI,sitara::data::scenario,sitara::data::revision,sitara::data::checksum,
                    sitara::data::seed,1,SI_CAP_TRAJECTORY|SI_CAP_REPLAY);
    if (!Session || !LoadPack(TEXT("rig")) || !LoadPack(bLow?TEXT("vehicle-low"):TEXT("vehicle"))
                 || !LoadPack(bLow?TEXT("recovery-low"):TEXT("recovery"))
                 || !LoadPack(bLow?TEXT("pad-low"):TEXT("pad")) || !Sockets.Contains(TEXT("CAL.socket"))
                 || !Sockets.Contains(TEXT("CY.eastEye")) || !Sockets.Contains(TEXT("HS.1.rearLook"))
                 || !HasFirstLenses())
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

    if (!LoadLandscape() || !LoadCabin()) {
        Feedback=TEXT("Missing landscape or materials. Run desktop_data.py and desktop.py --materials.");
        UE_LOG(LogTemp,Error,TEXT("SITARA %s"),*Feedback);
        si_close(Session);
        Session=nullptr;
        return;
    }
    // The seated rig is constant in vehicle coordinates. The pilot gives
    // up those poses together when the recovery transfer takes ownership.
    TArray<TSharedPtr<FJsonValue>> Rig;
    const auto RigReader=TJsonReaderFactory<>::Create(Read(Session,SI_COUCHES));
    if (FJsonSerializer::Deserialize(RigReader,Rig)) {
        for (const auto& Entry:Rig) {
            const auto Pose=Entry->AsObject();
            if (!Pose.IsValid()) break;
            const FString Id=Pose->GetStringField(TEXT("id"));
            if (!Id.StartsWith(TEXT("REC.")) || !Meshes.Contains(Id) || Couches.Contains(Id) ||
                Pose->GetArrayField(TEXT("r")).Num()!=3 || Pose->GetArrayField(TEXT("q")).Num()!=4) break;
            const FVector At=Cm(Vec(Pose,TEXT("r")));
            const FQuat Turn=UnrealRotation(Quat(Pose,TEXT("q")));
            if (At.ContainsNaN() || !Turn.IsNormalized()) break;
            Couches.Add(Id,FTransform(Turn,At));
        }
    }
    if (Rig.Num()!=36 || Couches.Num()!=36) {
        UE_LOG(LogTemp,Error,TEXT("SITARA missing installed crew. Rebuild the pilot and desktop packs."));
        si_close(Session);
        Session=nullptr;
        return;
    }
    BuildBayLights();
    BuildStandards();
    // Illustrative work lights at the lift, landings, bridge and service equipment.
    const float LightLevels[]={4.2f,17.f,11.f,6.f,4.f,46.f,34.f};
    for (float Level:LightLevels) {
        auto* Lamp=NewObject<UPointLightComponent>(Display);
        Lamp->SetMobility(EComponentMobility::Movable);
        Lamp->SetIntensityUnits(ELightUnits::Candelas);
        Lamp->SetIntensity(Level);
        Lamp->SetAttenuationRadius(Level<10?340.f:580.f);
        Lamp->SetLightColor(WorkLights.IsEmpty()?FLinearColor(.807f,.913f,1.f):FLinearColor(1.f,.855f,.695f));
        Lamp->SetCastShadows(false);
        Lamp->RegisterComponent();
        WorkLights.Add(Lamp);
    }
    if (auto* Hull=Meshes.FindRef(TEXT("REC.Ship")).Get()) {
        // Use a subset of the lamp rows on both tiers. The overhead
        // strips and the lights share ship space as the Earth turns.
        for (int I=0;I<(bLow?2:3);++I) for (int Side:{-1,1}) {
            const int Row=1+(bLow?5:4)*I;
            auto* Lamp=NewObject<UPointLightComponent>(Display);
            Lamp->SetMobility(EComponentMobility::Movable);
            Lamp->SetIntensityUnits(ELightUnits::Candelas);
            Lamp->SetIntensity(bLow?56.f:41.f);
            Lamp->SetAttenuationRadius(bLow?1800.f:1400.f);
            Lamp->SetLightColor(FLinearColor(1.f,.898f,.714f));
            Lamp->SetCastShadows(false);
            Lamp->SetupAttachment(Hull);
            Lamp->SetRelativeLocation(FVector((Row+.5)*5120.64/12.,Side*619.2,419.));
            Lamp->SetVisibility(false);
            Lamp->RegisterComponent();
            WellLights.Add(Lamp);
        }
    }
    if (auto* Deck=Meshes.FindRef(TEXT("REC.Landing")).Get()) {
        TransferLight=NewObject<USpotLightComponent>(Display);
        TransferLight->SetupAttachment(Deck);
        TransferLight->SetMobility(EComponentMobility::Movable);
        TransferLight->SetIntensityUnits(ELightUnits::Candelas);
        TransferLight->SetIntensity(bLow?7.f:11.f);
        TransferLight->SetLightColor(FLinearColor(1.f,.87f,.716f));
        TransferLight->SetOuterConeAngle(60.f);
        TransferLight->SetInnerConeAngle(21.f);
        TransferLight->SetAttenuationRadius(550.f);
        TransferLight->SetCastShadows(!bLow);
        TransferLight->SetRelativeLocation(FVector(286.,-124.,404.));
        TransferLight->SetRelativeRotation(FVector(124.,124.,-218.).Rotation());
        TransferLight->SetVisibility(false);
        TransferLight->RegisterComponent();
    }
    if (!LoadPlume() || !LoadFabric() || !LoadWater() || !LoadEntryLight()) {
        Feedback=TEXT("Missing plume, entry, sea or parachute assets. Run desktop_data.py and desktop.py --materials.");
        UE_LOG(LogTemp,Error,TEXT("SITARA %s"),*Feedback);
        si_close(Session); Session=nullptr;
        return;
    }
    StartAudio();
    Sync();
    const auto* Args=FCommandLine::Get();
    bSteady=FParse::Param(Args,TEXT("SitaraSteady"));
    bCameraProof=FParse::Param(Args,TEXT("SitaraCameraTest"));
    bDirected=FParse::Param(Args,TEXT("SitaraDirected")) && !bOnFoot && !bShowRig;
    bRescueProof=!TestLibrary.IsEmpty() && FParse::Param(Args,TEXT("SitaraRescueTest"));
    bReentryProof=!TestLibrary.IsEmpty() && FParse::Param(Args,TEXT("SitaraReentryTest"));
    bDescentProof=bRescueProof || bReentryProof || (!TestLibrary.IsEmpty() && FParse::Param(Args,TEXT("SitaraDescentTest")));
    bInlandProof=!TestLibrary.IsEmpty() && FParse::Param(Args,TEXT("SitaraInlandTest"));
    bEscapeProof=bInlandProof || (!TestLibrary.IsEmpty() && FParse::Param(Args,TEXT("SitaraEscapeTest")));
    bPreparationProof=!TestLibrary.IsEmpty() && FParse::Param(Args,TEXT("SitaraPreparationTest"));
    bRoomProof=!TestLibrary.IsEmpty() && FParse::Param(Args,TEXT("SitaraRoomTest"));
    bGroundProof=!TestLibrary.IsEmpty() && FParse::Param(Args,TEXT("SitaraGroundTest"));
    bTitleProof=bGroundProof || bEscapeProof || (!TestLibrary.IsEmpty() && FParse::Param(Args,TEXT("SitaraTitleTest")));
    const bool Testing=bCameraProof || bProbe || bStudyProof || bKeys || bWalkProof || bSurvey || bDeskProof ||
        bSoundProof || bTrackProof || bMapProof || bLaunchProof || !TestLibrary.IsEmpty();
    if (!Testing || bTitleProof) {
        CheckpointQueue=MakeShared<FSitaraCheckpointQueue>();
        CheckpointQueue->Library=FlightFolder();
    }
    int32 Cadence=0;
    if (!TestLibrary.IsEmpty() && FParse::Value(Args,TEXT("SitaraDemo="),Cadence)) {
        if (!StartDemo(Cadence)) {
            UE_LOG(LogTemp,Error,TEXT("SITARA invalid demonstration"));
            FPlatformMisc::RequestExit(false);
            return;
        }
        OpenTitle(false);
        if (auto* Viewport=World->GetGameViewport()) Viewport->SetIgnoreInput(true);
    }
    else if (FParse::Param(Args,TEXT("SitaraStudy"))) ToggleStudy();
    else if (bTitleProof || (!Testing && !bShowRig && !bOnFoot && !FParse::Param(Args,TEXT("SitaraPad"))))
        OpenTitle(false);
    Present();
    UE_LOG(LogTemp,Display,TEXT("SITARA live ABI=%d components=%d"),SI_ABI,Meshes.Num());
}

void ASitaraMode::Preserve() {
    if (CheckpointQueue && !Replay && !CheckpointQueue->Add(Read(Session,SI_CHECKPOINTS)))
        Feedback=TEXT("Checkpoint write failed. Use F5 for a manual save.");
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
    if (Replay) LastEvent=Count;
    if (Count!=LastEvent)
    {
        UE_LOG(LogTemp,Display,TEXT("SITARA events=%s"),*Read(Session,SI_EVENTS,LastEvent));
        LastEvent=Count;
    }
}

bool ASitaraMode::Issue(uint32 Action,double Value)
{
    if (!Session || !State || Replay) return false;
    const bool Fault=Action==SI_SUIT_FAULT || Action==SI_SQUALL || Action==SI_CUTOFF || Action==SI_PITCH_FAULT;
    const bool Clock=Action==SI_RATE || Action==SI_PAUSE || Action==SI_RESUME;
    const bool Local=Action==SI_PREPARE || Action==SI_WALK || Action==SI_USE || Action==SI_FIELD;
    const bool Range=Action==SI_WORKS || Action==SI_ROLE || Action==SI_HOLD || Action==SI_RELEASE || Action==SI_COUNT ||
        Action==SI_POLL || Action==SI_WEATHER_REPORT || Action==SI_CREW_REPORT || Action==SI_VEHICLE_REPORT || Action==SI_SCRUB ||
        Action==SI_CALL || Action==SI_CANCEL_CALL || Action==SI_TRACK || Action==SI_FLAG_PATH;
    const uint32 Sender=static_cast<uint32>(State->GetNumberField(TEXT("role")));
    const bool Vessel=Action==SI_RECOVER || Action==SI_HELM || Action==SI_BOAT_SPEED || Action==SI_WELL ||
        (Action==SI_EXIT && Sender==SI_RECOVERY);
    const auto Destination=Action==SI_SUIT_FAULT?SI_SERVICE:Fault?(Action==SI_CUTOFF?SI_UPPER:SI_RANGE):
        Vessel?SI_VESSEL:Clock?SI_CLOCK:Local?SI_SERVICE:
        (Range || (Action==SI_ESCAPE && Sender==SI_DIRECTOR))?SI_RANGE:SI_CAPSULE;
    const auto Code=si_send(Session,si_tick(Session),
        static_cast<uint32>(State->GetNumberField(TEXT("sequence")))+1,
        Fault?uint32(SI_INSTRUCTOR):Sender,Destination,Action,Value);
    Feedback=Code==SI_OK ? FString() : FString(UTF8_TO_TCHAR(si_message(Code)));
    if (Code==SI_OK) Preserve();
    Sync();
    if (Code==SI_INTERLOCK && Action==SI_ROLE && State->GetBoolField(TEXT("paused"))) Feedback=TEXT("Resume before changing station");
    if (Code!=SI_OK && (Action==SI_COUNT || Action==SI_RELEASE) && State->GetObjectField(TEXT("range"))->GetBoolField(TEXT("manual")))
        Feedback=Sender==SI_DIRECTOR?TEXT("All five desks must report GO first"):TEXT("K   Return to flight director for clearance");
    if (Code==SI_INTERLOCK && Action==SI_WEATHER_REPORT && Value>0) Feedback=TEXT("Wait for a fresh profile inside the weather limits");
    if (Code==SI_INTERLOCK && Action==SI_CREW_REPORT && Value>0) Feedback=TEXT("Await the crew reply and a fresh cabin sample");
    if (Code==SI_INTERLOCK && Action==SI_VEHICLE_REPORT && Value>0) Feedback=TEXT("Wait for a new vehicle sample before review");
    if (Code==SI_OK && Action==SI_USE && State->GetBoolField(TEXT("boarded"))
        && State->GetObjectField(TEXT("access"))->GetBoolField(TEXT("manual"))) {
        bInCabin=true;
        bOnFoot=false;
        Pan=Nod=0;
        Port=CrewLens=0;
    }
    if (Code==SI_INTERLOCK && Action==SI_READY && State->GetBoolField(TEXT("boarded"))) {
        const auto Access=State->GetObjectField(TEXT("access"));
        if (!Access->GetBoolField(TEXT("sealed"))) Feedback=TEXT("Readiness blocked. Close both covers first.");
        else if (Access->GetNumberField(TEXT("restraints"))!=7) Feedback=TEXT("Readiness blocked. Check all three belts.");
    }
    return Code==SI_OK;
}

void ASitaraMode::EndPlay(const EEndPlayReason::Type Reason)
{
    CheckWrites(true);
    CheckpointQueue.Reset();
    Title.Reset();
    Replay.Reset();
    Study.Reset();
    Globe.Reset();
    Plume.Reset();
    Fabric.Reset();
    WaterView.Reset();
    if (Speaker) Speaker->Stop();
    si_close(Session);
    Session=nullptr;
    Super::EndPlay(Reason);
}

void ASitaraMode::UpdatePanels()
{
    const TArray<TSharedPtr<FJsonValue>> Rest;
    for(const bool Escape:{false,true}) {
        const auto Block=Escape?TEXT("escape"):TEXT("habitat");
        const auto& Poses=State->HasTypedField<EJson::Object>(Block)?
            State->GetObjectField(Block)->GetArrayField(Escape?TEXT("panels"):TEXT("wings")):Rest;
        const bool Visible=Meshes[Escape?TEXT("ES"):TEXT("SM")]->IsVisible();
        const auto& Order=Escape?GridOrder:WingOrder;
        const auto& Moving=Escape?Grids:Wings;
        if (!ensure(Poses.IsEmpty() || Poses.Num()==Order.Num())) continue;
        for (int32 I=0;I<Order.Num();++I) {
            auto* Layer=Moving[Order[I]].Get();
            Layer->SetVisibility(Visible);
            if (Poses.IsEmpty()) Layer->SetRelativeLocationAndRotation(FVector::ZeroVector,FQuat::Identity);
            else {
                const auto& Pose=Poses[I]->AsObject();
                Layer->SetRelativeLocationAndRotation(Cm(Vec(Pose,TEXT("offset"))),
                    UnrealRotation(Quat(Pose,TEXT("rotation"))));
            }
        }
    }
}

void ASitaraMode::Present()
{
    if (!Session || !State || !Camera) return;
    const FQuat SiteInv=Quat(State,TEXT("site")).Inverse();
    const FVector Craft=Vec(State,TEXT("r"));
    const FVector Site=Vec(State,TEXT("origin"));
    const FVector SiteRelative=Cm(SiteInv.RotateVector(Site-Craft));
    // Pin the render origin to Sriharikota for the fixed daylight survey.
    // Inertial positions and timestamps stay in the pilot's reference frame.
    const int32 Station=bSurvey?SurveyIndex(ProbeFrame/40):-1;
    const bool SurfaceOrigin=(Station==6 || Station>=12) && SiteRelative.SizeSquared()>1.e12;
    const FVector Position=SurfaceOrigin?Site:Craft;
    const FVector OffsetCM=SurfaceOrigin?-SiteRelative:FVector::ZeroVector;
    const FVector Pad=SurfaceOrigin?FVector::ZeroVector:SiteRelative;
    const FQuat Attitude=UnrealRotation(SiteInv*Quat(State,TEXT("q")));
    const FVector Centre=Cm(Vec(State,TEXT("com")));
    const auto Access=State->GetObjectField(TEXT("access"));
    const FVector Feet=Cm(Vec(Access,TEXT("feet")));
    // Pad assets are local. Swapping north and east for Unreal reverses
    // the sign of the rotation about up. Never rotate the terrain itself.
    const double RailYaw=State->GetNumberField(TEXT("railYaw"));
    const FQuat Rail(FVector::UpVector,-RailYaw);
    const auto Installed=[&](const FVector& Local){return Pad+Rail.RotateVector(Local);};
    const FVector Locations[]={FVector(1246,0,203+Feet.Z),FVector(978,0,249),
        FVector(970,0,4002),FVector(657,15,3950),FVector(373,-24,3944),
        FVector(524,-274,3250),FVector(449,-584,345)};
    for (int i=0;i<WorkLights.Num();++i) {
        const bool On=!bShowRig && !Study && SiteRelative.SizeSquared()<FMath::Square(20000.);
        WorkLights[i]->SetVisibility(On);
        if (On) {
            FVector At=Locations[i];
            if (i>=3 && i<=4) {
                const FVector Pivot=Pivots[TEXT("ARM")];
                At=Pivot+FRotator(0,-90*State->GetNumberField(TEXT("arm")),0).RotateVector(At-Pivot);
            }
            WorkLights[i]->SetWorldLocation(Installed(At));
        }
    }
    if (State->GetBoolField(TEXT("boarded"))) bOnFoot=false;
    const double Degrees=-FMath::Fmod(State->GetNumberField(TEXT("world"))*20.,360.);
    GaugePoint->SetVisibility(bShowRig && !Study);
    GaugePoint->SetWorldLocation(FRotator(0,Degrees,0).RotateVector(Sockets[TEXT("CAL.socket")]));
    const Json Yard=State->HasTypedField<EJson::Object>(TEXT("yard"))?State->GetObjectField(TEXT("yard")):nullptr;
    const int NewStep=Yard && Yard->GetBoolField(TEXT("live"))?int(Yard->GetNumberField(TEXT("step"))):0;
    if (WorkStep!=NewStep) {
        WorkStep=NewStep;
        ResetWorkView(0);
        Feedback.Reset();
    }
    const bool Moving=Yard && Yard->HasTypedField<EJson::Array>(TEXT("poses"));
    if (Moving) {
        // The core maps authored pad points into the current pad frame. Apply
        // this to each exported pivot before installing the pad in ENU.
        for (const auto& Element:Yard->GetArrayField(TEXT("poses"))) {
            const auto Transform=Element->AsObject();
            const FString Id=Transform->GetStringField(TEXT("id"));
            auto* Mesh=Meshes.FindRef(Id).Get();
            if (!ensure(Mesh && Pivots.Contains(Id))) continue;
            const FQuat Turn=UnrealRotation(Quat(Transform,TEXT("rotation")));
            const FVector At=Cm(Vec(Transform,TEXT("offset")))+Turn.RotateVector(Pivots[Id]);
            const FQuat Joint=Id==TEXT("T0")?
                FRotator(-118.*State->GetNumberField(TEXT("plug")),0.,0.).Quaternion():FQuat::Identity;
            Mesh->SetVisibility(!Study && !bShowRig);
            Mesh->SetWorldLocationAndRotation(Installed(At),Rail*Turn*Joint);
        }
    }
    const bool OnPlatform=Moving && Yard->HasTypedField<EJson::Array>(TEXT("platforms"));
    if (OnPlatform) {
        for (const auto& Element:Yard->GetArrayField(TEXT("platforms"))) {
            const auto Joint=Element->AsObject();
            const FString Id=Joint->GetStringField(TEXT("id"));
            auto* Mesh=Meshes.FindRef(Id).Get();
            if (!ensure(Mesh && Pivots.Contains(Id))) continue;
            const FQuat Turn=UnrealRotation(Quat(Joint,TEXT("rotation")));
            Mesh->SetVisibility(!Study && !bShowRig);
            Mesh->SetWorldLocationAndRotation(Installed(Pivots[Id]),Rail*Turn);
        }
    }
    const bool Hoisting=Moving && Yard->HasTypedField<EJson::Array>(TEXT("hoist"));
    FString Fixture;
    if (Hoisting) {
        for (const auto& Element:Yard->GetArrayField(TEXT("hoist"))) {
            const auto Hoist=Element->AsObject();
            const FString Id=Hoist->GetStringField(TEXT("id"));
            auto* Mesh=Meshes.FindRef(Id).Get();
            if (!ensure(Mesh && Pivots.Contains(Id))) continue;
            if (Id.StartsWith(TEXT("HOIST.SLING."))) Fixture=Id;
            // Drum axles are part-local. All other rotations are identity.
            const FVector At=Pivots[Id]+Cm(Vec(Hoist,TEXT("offset")));
            const FQuat Turn=UnrealRotation(Quat(Hoist,TEXT("rotation")));
            const double Length=Hoist->GetNumberField(TEXT("stretch"));
            Mesh->SetVisibility(!Study && !bShowRig);
            Mesh->SetWorldTransform(FTransform(Rail*Turn,Installed(At),FVector(1.,1.,Length)));
        }
    }
    // Keep components present on successive ticks registered. Cycling all
    // visible crew sections through Hidden marked their render state dirty.
    PlacePreparation(Pad,Rail);
    for (auto& Pair:Meshes) {
        const FString& Id=Pair.Key;
        if (OnPlatform && Id.StartsWith(TEXT("AP2."))) continue;
        if (Id.StartsWith(TEXT("HOIST."))) {
            if (Id.StartsWith(TEXT("HOIST.SLING."))) {
                if (Id!=Fixture) Pair.Value->SetVisibility(false);
                continue;
            }
            if (Hoisting) continue;
            if (Id==TEXT("HOIST.FALL")) Pair.Value->SetWorldScale3D(FVector::OneVector);
        }
        const bool Freight=Id.StartsWith(TEXT("TRUCK")) || Id.StartsWith(TEXT("JACK")) ||
            Id.StartsWith(TEXT("AXLE")) || Id==TEXT("CARRIER");
        if (Moving && (Freight || Id.StartsWith(TEXT("HSD")) || Id==TEXT("MOUNT") || Id==TEXT("T0"))) continue;
        if (Id.StartsWith(TEXT("REC.")) || Freight) {
            if (!PreparationParts.Contains(Id)) Pair.Value->SetVisibility(false);
            continue;
        }
        Pair.Value->SetVisibility(!Study && ((Id==TEXT("CAL"))==bShowRig));
        if (Id==TEXT("CAL")) {
            Pair.Value->SetWorldLocationAndRotation(FVector::ZeroVector,FRotator::ZeroRotator);
        }
        else {
            FRotator Pose=FRotator::ZeroRotator;
            if (Id==TEXT("ARM")) Pose.Yaw=-90.*State->GetNumberField(TEXT("arm"));
            if (Id==TEXT("UMB")) Pose.Yaw=90.*State->GetNumberField(TEXT("umbilical"));
            if (Id==TEXT("T0")) Pose.Pitch=-118.*State->GetNumberField(TEXT("plug"));
            FVector Origin=Installed(Pivots[Id]);
            if ((bSurvey?Station>=25:(InField() || FirstView()>=6)) && Id==TEXT("FLP.MST"))
                Origin+=Rail.RotateVector(Sockets.FindChecked(TEXT("FLP.MST.Park")));
            if (Id==TEXT("LIFT") || Id==TEXT("GATE")) Origin.Z+=Feet.Z;
            if (Id==TEXT("GATE")) Origin.Z+=Access->GetNumberField(TEXT("gate"))*115.;
            Pair.Value->SetWorldLocationAndRotation(Origin,Rail*Pose.Quaternion());
        }
    }
    const FString Selected=FString::FromInt(int(State->GetNumberField(TEXT("crew"))));
    const auto HiddenBySeat=[&](const FString& Id) {
        return bInCabin && !CrewLens && !Port && Id.EndsWith(Selected)
            && (Id.StartsWith(TEXT("REC.Suit")) || Id.StartsWith(TEXT("REC.Head"))
                || Id.StartsWith(TEXT("REC.UpperL")) || Id.StartsWith(TEXT("REC.UpperR"))
                || Id.StartsWith(TEXT("REC.ForeL")) || Id.StartsWith(TEXT("REC.ForeR")));
    };
    bool Transferring=false;
    Json RescueScene;
    if (!bShowRig && !Study && !Title && !Globe && State->HasTypedField<EJson::Object>(TEXT("recovery"))) {
        const auto Rescue=State->GetObjectField(TEXT("recovery"));
        if (Rescue->HasTypedField<EJson::Object>(TEXT("view"))) {
            RescueScene=Rescue->GetObjectField(TEXT("view"));
            for(const auto& ActorPose:RescueScene->GetArrayField(TEXT("poses"))) {
                const auto Pose=ActorPose->AsObject();
                auto* Mesh=Meshes.FindRef(Pose->GetStringField(TEXT("id"))).Get();
                if (!ensure(Mesh)) continue;
                Mesh->SetWorldLocationAndRotation(Cm(SiteInv.RotateVector(Vec(Pose,TEXT("r"))-Position)),
                    UnrealRotation(SiteInv*Quat(Pose,TEXT("q"))));
                const FString Id=Pose->GetStringField(TEXT("id"));
                Transferring|=Couches.Contains(Id);
                Mesh->SetVisibility(!HiddenBySeat(Id));
            }
        }
    }
    const bool InSeats=!Transferring && !Preparing() && !bShowRig && !Study && !Title && !Globe &&
        State->GetBoolField(TEXT("boarded")) && (bInCabin || !Access->GetBoolField(TEXT("sealed")));
    if (InSeats) {
        // Same origin as the attached CM. Avoid a one-frame lag under
        // staging and reverse seeks by using the current attitude directly.
        for (const auto& Pair:Couches) {
            auto* Body=Meshes.FindChecked(Pair.Key).Get();
            Body->SetWorldLocationAndRotation(OffsetCM+Attitude.RotateVector(Pair.Value.GetLocation()-Centre),
                                             Attitude*Pair.Value.GetRotation());
            Body->SetVisibility(!HiddenBySeat(Pair.Key));
        }
    }
    // The ship's work lamp cannot reflect in a sealed capsule.
    for (const auto& Pair:Visors) {
        auto* Suit=Meshes.FindChecked(Pair.Key).Get();
        const int32 Index=RescueLensSection.FindChecked(Pair.Key);
        UMaterialInterface* Pane=InSeats?ClearShields.FindChecked(Pair.Key)->GetMaterial(0):Pair.Value.Get();
        if (Suit->GetMaterial(Index)!=Pane) Suit->SetMaterial(Index,Pane);
    }
    const auto* Vessel=Meshes.FindRef(TEXT("REC.Ship")).Get();
    const bool Lit=Vessel && Vessel->IsVisible() && Vessel->GetComponentLocation().SizeSquared()<FMath::Square(13000.);
    for (const auto& Lamp:WellLights) Lamp->SetVisibility(Lit);
    if (TransferLight) TransferLight->SetVisibility(Lit && TransferLight->GetAttachParent()->IsVisible());
    // Update after all actor poses, so neither the lamp nor ship trails a frame.
    if (Lit && TransferLight) {
        for (const auto& Pair:Visors) {
            const auto* Suit=Meshes.FindChecked(Pair.Key).Get();
            if (!Suit->IsVisible()) continue;
            const FVector At=Suit->GetComponentTransform().TransformPosition(FVector(64.,0.,1.7));
            const FVector Local=Vessel->GetComponentTransform().InverseTransformPosition(At)*.01;
            auto Set=[&](const FName Name,const FVector& V) {
                Pair.Value->SetVectorParameterValue(Name,FLinearColor(V.X,V.Y,V.Z,1.f));
            };
            Set(TEXT("Centre"),FVector(Local.Y,Local.X,Local.Z));
            Set(TEXT("Starboard"),Vessel->GetRightVector());
            Set(TEXT("Bow"),Vessel->GetForwardVector());
            Set(TEXT("Roof"),Vessel->GetUpVector());
            Set(TEXT("WorkLight"),(TransferLight->GetComponentLocation()-At).GetSafeNormal());
        }
    }
    double Escape=0.,Core=0.,Upper=0.,ServiceClear=0.;
    for (const auto& Entry:State->GetArrayField(TEXT("parts"))) {
        const Json Part=Entry->AsObject();
        const FString Id=Part->GetStringField(TEXT("id"));
        if (Part->HasField(TEXT("pending"))) {
            // No inertial track exists until this component is installed.
            auto* Mesh=Meshes.FindRef(Id).Get();
            if (!Mesh) continue;
            const bool Suspended=Yard && Part->HasField(TEXT("suspended"));
            Mesh->SetVisibility(Suspended && !bShowRig && !Study);
            if (Suspended) {
                const FVector Hook=Cm(Vec(Yard,TEXT("delta")));
                Mesh->SetWorldLocationAndRotation(Attitude.RotateVector(Pivots[Id]+Hook-Centre),Attitude);
            }
            continue;
        }
        if (!Part->GetBoolField(TEXT("attached"))) {
            const auto Released=FCString::Atoi64(*Part->GetStringField(TEXT("released")));
            const double Ease=FMath::SmoothStep(1.,11.,(si_tick(Session)-Released)*.05);
            if (Id==TEXT("ES")) Escape=Ease;
            else if (Id==TEXT("LC")) Core=Ease;
            else if (Id==TEXT("CY")) Upper=Ease;
            else if (Id==TEXT("SM")) ServiceClear=Ease;
        }
        auto* Mesh=Meshes.FindRef(Id).Get();
        if (!Mesh) continue;
        if (Part->GetBoolField(TEXT("attached"))) {
            Mesh->SetWorldLocationAndRotation(OffsetCM+Attitude.RotateVector(Pivots[Id]-Centre),Attitude);
        }
        else {
            const FQuat Spin=UnrealRotation(SiteInv*Quat(Part,TEXT("q")));
            const FVector Offset=Spin.RotateVector(Pivots[Id]-Cm(Vec(Part,TEXT("station"))));
            const FVector Where=Cm(SiteInv.RotateVector(Vec(Part,TEXT("r"))-Position));
            Mesh->SetVisibility(!bShowRig && !Study && Part->HasTypedField<EJson::Null>(TEXT("landed")));
            Mesh->SetWorldLocationAndRotation(Where+Offset,Spin);
        }
    }
    UpdatePanels();
    UpdateCabin();
    const uint32 Attached=static_cast<uint32>(State->GetNumberField(TEXT("attached")));
    const bool HasCore=(Attached&4)!=0, HasUpper=(Attached&8)!=0;
    // Follow a body datum, independent of the centre-of-mass change. Give
    // each stage one second to part before the ten-second camera movement.
    const auto Abort=State->HasTypedField<EJson::Object>(TEXT("escape"))?
        State->GetObjectField(TEXT("escape")):nullptr;
    const bool Escaping=Abort && Abort->HasTypedField<EJson::String>(TEXT("fired"));
    if (Escaping) ServiceClear=0.;
    const double Height=2650.-600.*Escape+1000.*Core+635.*Upper+114.*ServiceClear;
    const double Travel=State->GetObjectField(TEXT("habitat"))->GetNumberField(TEXT("deployed"));
    const double Reach=(1.-ServiceClear)*FMath::Sin(UE_HALF_PI*FMath::SmoothStep(0.,1.,Travel));
    const double Distance=12100.-2700.*Escape-4500.*Core-3270.*Upper+3200.*Reach-220.*ServiceClear;
    const FVector Center=Cm(SiteInv.RotateVector(-Position));
    const bool Direct=bDirected && !WorkStep && !bShowRig && !bOnFoot && !bInCabin && !Title && !Globe && !Study && !AtDesk();
    GradeShot(Direct);
    const double DirectorMet=State->GetNumberField(TEXT("met"));
    const double Clearance=Attitude.RotateVector(-Centre).Z-Pad.Z;
    const bool LongLens=!Direct || (State->HasTypedField<EJson::Null>(TEXT("releaseTick")) ?
        DirectorMet>=-6.:Clearance<5200.);
    const FVector Tripod=Installed(LongLens?FVector(-71500,-163000,-400):FVector(-7800,0,160));
    const FVector Framing=Attitude.RotateVector(FVector(0,0,Height-
        (Direct?640.*FMath::SmoothStep(0.,5.,DirectorMet):0.))-Centre);
    if (Direct) {
        int Shot=PreferredShot();
        if (Shot==2 && !ClearPath(Tripod,Framing,Center)) Shot=0;
        CutTo(Shot);
    }
    FVector Aim=Attitude.RotateVector(FVector(0,0,Height)-Centre);
    const FVector Radial=Cm(SiteInv.RotateVector(Position)).GetSafeNormal();
    const double Rise=FMath::SmoothStep(110.,54000.,State->GetNumberField(TEXT("altitude")));
    // Follow the actual orbital plane. A launch-site north axis can point
    // at the local zenith and reverse the horizon half an orbit later.
    const FVector Velocity=Cm(SiteInv.RotateVector(Vec(State,TEXT("v"))));
    const FVector Normal=Velocity.Cross(Radial).GetSafeNormal();
    const double Airborne=FMath::SmoothStep(2000.,19000.,State->GetNumberField(TEXT("altitude")));
    const auto Rig=State->GetObjectField(TEXT("rig"));
    const bool Returning=Rig->HasTypedField<EJson::String>(TEXT("start")) ||
        State->GetStringField(TEXT("phase"))==TEXT("entry");
    const double Follow=Returning?0.:Escaping?
        1.-FMath::SmoothStep(19.,28.,State->GetNumberField(TEXT("met"))):1.;
    const FVector YardNorth=FQuat(FVector::UpVector,-Follow*RailYaw).RotateVector(FVector::ForwardVector);
    const FVector North=FMath::Lerp(YardNorth,Normal,Airborne);
    const FQuat OrbitFrame=FRotationMatrix::MakeFromZX(Radial,North).ToQuat();
    FVector Eye=Aim+OrbitFrame.RotateVector(FRotator(FMath::Clamp(Elevation+Rise*31.,-84.,84.),
        Azimuth,0).Vector())*Distance*Zoom;
    if ((Returning || ServiceClear>0.) && View==0) {
        const double Rim=ServiceClear*FMath::SmoothStep(9200.,30200.,State->GetNumberField(TEXT("altitude")));
        const auto Age=[&](const Json& Obj,const TCHAR* Key) {
            return Obj->HasTypedField<EJson::String>(Key)?
                double(si_tick(Session)-FCString::Atoi64(*Obj->GetStringField(Key)))*.05:0.;
        };
        const double Afloat=FMath::SmoothStep(0.,4.2,Age(State->GetObjectField(TEXT("sea")),TEXT("touch")));
        // The spent cover is already leaving the frame by 0.7 s.
        // Prepare during approach. Escapes still pull away after fire.
        const double Ready=ServiceClear*(1.-FMath::SmoothStep(7400.,8050.,State->GetNumberField(TEXT("altitude"))));
        const double Pull=FMath::Lerp(Ready,1.,FMath::SmoothStep(0.,1.35,Age(Rig,TEXT("start"))))*(1.-Afloat);
        const double Expand=FMath::SmoothStep(0.,2.1,Age(Rig,TEXT("pilots")));
        Aim=FMath::Lerp(Aim,Radial*(570.+1260.*Expand),Pull);
        Aim=FMath::Lerp(Aim,Radial*32.,Afloat);
        const double PitchAngle=Elevation-12.75*Rim+FMath::Lerp(Rise*31.+23.*Afloat,19.,Pull);
        const double Across=(1.-FMath::SmoothStep(7050.,7750.,State->GetNumberField(TEXT("altitude"))))*
            (1.-FMath::SmoothStep(0.,7.,Age(Rig,TEXT("pilots"))));
        const auto Axis=OrbitFrame.RotateVector(FRotator(FMath::Clamp(PitchAngle,-84.,84.),Azimuth-82.*Across-37.63*Rim,0).Vector());
        Eye=Aim+Axis*FMath::Lerp(FMath::Lerp(Distance,1170.,Afloat),3990.+7700.*Expand,Pull)*Zoom;
        // Keep the tracking camera out of the waves while orbiting.
        const double Level=100.*State->GetNumberField(TEXT("altitude"))+Eye.Dot(Radial);
        Eye+=Radial*FMath::Max(0.,95.-Level);
    }
    FVector FieldUp=FVector::UpVector;
    double Fov=53;
    if (View>=3 && View<=6 && State->GetNumberField(TEXT("met"))>60.) View=0;
    if (View>=FirstStationView && !CanVisit()) CutTo(0);
    if (bShowRig) {
        Aim=FVector(80,45,146);
        Eye=Aim+FRotator(15,Azimuth-30,0).Vector()*700.*Zoom;
        Fov=62;
    }
    else if (bOnFoot && InField()) {
        const auto Survey=State->GetObjectField(TEXT("field"));
        const FVector Here=Cm(Vec(Survey,TEXT("feet")));
        FVector Base=FVector::ZeroVector;
        FVector Up=FVector::UpVector,Side=FVector::RightVector;
        if (Survey->GetNumberField(TEXT("at"))>=4.) {
            Base=Pivots.FindChecked(TEXT("FLP.Trench"));
            Up=(Base+FVector(0.,0.,637814360.)).GetSafeNormal();
            Side=FVector::VectorPlaneProject(Sockets.FindChecked(TEXT("FLP.MST.Park")),Up).GetSafeNormal();
        }
        const FVector Ahead=FVector::CrossProduct(Side,Up);
        const FVector Look=FRotator(Pitch,Heading,0.).Vector();
        Eye=Installed(Base+Ahead*Here.X+Side*Here.Y+Up*(Here.Z+164.));
        Aim=Eye+Rail.RotateVector(Ahead*Look.X+Side*Look.Y+Up*Look.Z)*300.;
        FieldUp=Rail.RotateVector(Up);
        Fov=FMath::RadiansToDegrees(2.*FMath::Atan(FMath::Tan(FMath::DegreesToRadians(33.))*16./9.));
    }
    else if (bOnFoot) {
        const double Crouch=FMath::SmoothStep(.08,.68,Access->GetNumberField(TEXT("travel")));
        const double Facing=FMath::SmoothStep(.45,.89,-FMath::Cos(FMath::DegreesToRadians(Heading)));
        const double Lower=Feet.Z>3700?Facing*(1.-FMath::SmoothStep(298.,599.,Feet.X)):0.;
        Eye=Installed(Feet)+FVector(0,0,164.-101.*Crouch);
        const double Angle=FMath::Clamp(Pitch-46.*Lower*(1.-Crouch),-84.,87.);
        Aim=Eye+Rail.RotateVector(FRotator(Angle,Heading,0).Vector())*300.;
        Fov=94;
    }
    else if (View==1) {
        Eye=Installed(Pivots[TEXT("SLP")]+Sockets[TEXT("SLP.towerCam")]);
        Aim=Attitude.RotateVector(FVector(0,0,3800)-Centre);
        Fov=72;
    }
    else if (View==2) {
        Eye=Tripod;
        Aim=Framing;
        const double Span=5300.-1200.*Escape-2100.*Core-1300.*Upper;
        Fov=FMath::Clamp(FMath::RadiansToDegrees(2.*FMath::Atan(Span*1.15/FVector::Distance(Aim,Eye)))*Zoom,.05,55.);
    }
    else if (View==6) {
        // Fixed oblique framing for review against the M6 launch sequence.
        Eye=Installed(Cm(FVector(-45.22,-42.419,14.284)));
        Aim=Installed(Cm(FVector(-2.507,0.,2.775)));
        Aim=Eye+((Aim-Eye).Rotation()+FRotator(ServiceTilt,ServiceAzimuth,0)).Vector()*500.;
        Fov=FMath::Clamp(43.361*ServiceZoom,12.,100.);
    }
    else if (View>=3 && View<=5) {
        // Virtual fixed cameras in the local deck frame. Keep free orbit independent.
        static const FVector Eyes[]={{-8.1,2.9,41.24},{-11.31,4.2,33.8},{-9.35,6.28,3.68}};
        static const FVector Targets[]={{1.4,5.55,38.63},{-1.81,5.74,30.72},{-3.92,2.96,1.87}};
        static const double Lenses[]={60.,65.,59.};
        const int32 Slot=View-3;
        Eye=Installed(Cm(Eyes[Slot]));
        const FRotator PanHead=FRotator(ServiceTilt,ServiceAzimuth,0);
        const FRotator Initial=Rail.RotateVector(Cm(Targets[Slot]-Eyes[Slot])).Rotation();
        Aim=Eye+(Initial+PanHead).Vector()*500;
        Fov=FMath::Clamp(Lenses[Slot]*ServiceZoom,12.,100.);
    }
    const auto Shot=RescueScene && RescueScene->HasTypedField<EJson::Object>(TEXT("shot"))
        ?RescueScene->GetObjectField(TEXT("shot")):Json{};
    const bool WellView=Shot && Shot->GetStringField(TEXT("subject"))!=TEXT("boat");
    bFollowingRescue=Shot && View==0 && !bOnFoot && !bInCabin && !AtDesk() &&
        (WellView || State->GetNumberField(TEXT("role"))==SI_RECOVERY);
    if (bFollowingRescue) {
        Aim=Cm(SiteInv.RotateVector(Vec(Shot,TEXT("centre"))-Position));
        auto Ray=Cm(SiteInv.RotateVector(Vec(Shot,TEXT("direction")))).GetSafeNormal();
        const double Alt=FMath::RadiansToDegrees(FMath::Asin(FMath::Clamp(Ray.Dot(Radial),-1.,1.)));
        const double Angle=FMath::Clamp(Alt+Elevation+14.,-78.,82.)-Alt;
        Ray=Ray.RotateAngleAxis(Angle,Ray.Cross(Radial).GetSafeNormal()).RotateAngleAxis(Azimuth-194.,Radial);
        Fov=49.;
        Eye=Aim+Ray*(57.*Shot->GetNumberField(TEXT("width"))/FMath::Tan(FMath::DegreesToRadians(.5*Fov))*Zoom);
        const double Level=100.*State->GetNumberField(TEXT("altitude"))+Eye.Dot(Radial);
        Eye+=Radial*FMath::Max(0.,95.-Level);
        if (WellView) {
            const auto Well=State->GetObjectField(TEXT("recovery"))->GetObjectField(TEXT("well"));
            const auto* Ship=Meshes.FindRef(TEXT("REC.Ship")).Get();
            const auto* Gate=Meshes.FindRef(TEXT("REC.Gate")).Get();
            if (Ship && Gate) {
                const auto Origin=Gate->GetComponentLocation();
                const auto Basis=Ship->GetComponentQuat();
                auto Local=Basis.UnrotateVector(Eye-Origin);
                const bool Closing=Well->GetNumberField(TEXT("gate"))>0.;
                if (Local.X>=-38. || Closing) {
                    const double Side=Well->GetNumberField(TEXT("width"))*50.-68.;
                    Local.Y=FMath::Clamp(Local.Y,-Side,Side);
                    Local.Z=FMath::Clamp(Local.Z,92.,Well->GetNumberField(TEXT("height"))*100.-32.);
                    Local.X=FMath::Min(Local.X,Well->GetNumberField(TEXT("length"))*100.-206.);
                    if (Closing) Local.X=FMath::Max(46.,Local.X);
                    Eye=Origin+Basis.RotateVector(Local);
                }
            }
        }
    }
    FVector Horizon=(!bShowRig && !bOnFoot && View==0)?Radial:FieldUp;
    auto* Optics=CastChecked<USitaraOptics>(Camera->GetCameraComponent());
    Optics->Shift=FVector2D::ZeroVector;
    Optics->CloseLensCm=-1.f;
    if (WorkStep && !Study && !Globe && !Title) {
        const auto& Views=Yard->GetArrayField(TEXT("views"));
        if (!Views.IsValidIndex(WorkView)) {
            Feedback=TEXT("Rebuild the flight core for ground views.");
            return;
        }
        const auto Lens=Views[WorkView]->AsObject();
        Eye=Attitude.RotateVector(Cm(Vec(Lens,TEXT("eye")))-Centre);
        const auto Focus=Attitude.RotateVector(Cm(Vec(Lens,TEXT("aim")))-Centre);
        const auto Base=FRotationMatrix::MakeFromXZ(Focus-Eye,Attitude.GetUpVector()).ToQuat();
        const auto Direction=Base*FRotator(WorkPitch,WorkPan,0.).Quaternion();
        const double FocusDistance=FVector::Distance(Eye,Focus);
        Eye=FVector(SitaraGround::LensCoordinate(Eye.X),SitaraGround::LensCoordinate(Eye.Y),
                    SitaraGround::LensCoordinate(Eye.Z));
        Aim=Eye+Direction.GetForwardVector()*FocusDistance;
        Horizon=Direction.GetUpVector();
        int32 Width=0,HeightPx=0;
        GetWorld()->GetFirstPlayerController()->GetViewportSize(Width,HeightPx);
        const double Ratio=Width>0 && HeightPx>0?double(Width)/HeightPx:16./9.;
        const auto Fit=SitaraGround::Projection(Lens->GetNumberField(TEXT("vertical")),WorkZoom,Ratio);
        Fov=Fit.Horizontal;
        Optics->Shift=FVector2D(Fit.ShiftX,Fit.ShiftY);
    } else if (AtDesk()) {
        Aim=Attitude.RotateVector(FVector(0,0,Height)-Centre);
        const auto Optic=State->GetObjectField(TEXT("range"))->GetObjectField(TEXT("optical"));
        Eye=Installed(Cm(Vec(Optic,TEXT("pier"))));
        const double Span=HasCore?5300.:(HasUpper?2100.:780.);
        // Centre the stack above the caption strip, including on ultrawide screens.
        int32 Width=0,HeightPx=0;
        GetWorld()->GetFirstPlayerController()->GetViewportSize(Width,HeightPx);
        const double Wide=FMath::Max(1.,Width*9./(16.*FMath::Max(HeightPx,1)));
        if (!InRoom()) Aim.Z-=Span*.17;
        // A physical lens has finite magnification. At a desk the optical
        // inset occupies only 48.6 percent of the framebuffer width.
        const double Factor=InRoom()?1.48:2.85*Wide;
        const double Floor=Optic->GetNumberField(TEXT("width"))*.5/(InRoom()?1.:.486);
        const double Half=FMath::Max(Floor,Span*Factor/FVector::Distance(Aim,Eye));
        Fov=FMath::Min(55.,FMath::RadiansToDegrees(2.*FMath::Atan(Half)));
        Horizon=FVector::UpVector;
    }
    else if (FirstView()) {
        // M14 and U24 are reference holdouts in the survey.
        static constexpr int VisitLens[]={0,1,2,3,4,6,7};
        static_assert(UE_ARRAY_COUNT(VisitLens)==VisitCount);
        FirstLens(VisitLens[FirstView()-1],Pad,Eye,Aim,Horizon,Fov);
        // Pan in lens coordinates to retain the small measured camera roll.
        const auto BaseLens=FRotationMatrix::MakeFromXZ(Aim-Eye,Horizon).ToQuat();
        const auto VisitDirection=BaseLens*FRotator(ServiceTilt,ServiceAzimuth,0.).Quaternion();
        Aim=Eye+VisitDirection.GetForwardVector()*10000.;
        Horizon=VisitDirection.GetUpVector();
        Fov=2.*FMath::RadiansToDegrees(FMath::Atan(
            FMath::Tan(FMath::DegreesToRadians(.5*Fov))*ServiceZoom));
    }
    else if (bInCabin && !bShowRig) {
        Optics->CloseLensCm=1.8f;
        Cockpit(Eye,Aim,Horizon,Fov);
    }
    else if (FlightView()) {
        FlightCamera(Eye,Aim,Horizon,Fov);
        if (!FlightView()) Horizon=Radial;
    }
    const FVector Sun=Cm(SiteInv.RotateVector(Vec(State,TEXT("sun")))).GetSafeNormal();
    if (Preparing()) PreparationCamera(Pad,Rail,Eye,Aim,Horizon,Fov);
    if (bSurvey) SurveyCamera(SurveyIndex(ProbeFrame/40),Center,Sun,Pad,Eye,Aim,Horizon,Fov);
    if (Globe && !Study) MapCamera(SiteInv,Center,Eye,Aim,Horizon,Fov);
    if (Study) Study->View(*this,Eye,Aim,Horizon,Fov);
    if (Title) TitleCamera(SiteInv,Center,Eye,Aim,Horizon,Fov);
    // Authored horizontal lenses keep at least their 16:9 framing on
    // wide displays. Fitted lenses already account for the real viewport.
    if (!Title && !Globe && !Study && !WorkStep && !AtDesk() && !FlightView() && !Preparing()) {
        int W=0,H=0;
        GetWorld()->GetFirstPlayerController()->GetViewportSize(W,H);
        if (H>0 && W*9>H*16) Fov=2.*FMath::RadiansToDegrees(
            FMath::Atan(FMath::Tan(FMath::DegreesToRadians(Fov*.5))*(W*9./(H*16.))));
    }
    if (LiftSteel && Meshes.Contains(TEXT("LIFT"))) {
        const auto& Car=Meshes.FindChecked(TEXT("LIFT"));
        const FVector LocalEye=Car->GetComponentTransform().InverseTransformPosition(Eye)*.01;
        const double CarHeight=Feet.Z*.01;
        LiftSteel->SetVectorParameterValue(TEXT("LocalEye"),FLinearColor(LocalEye.Y,LocalEye.X,LocalEye.Z));
        LiftSteel->SetScalarParameterValue(TEXT("Landing"),1.-FMath::SmoothStep(.42,2.68,FMath::Min(CarHeight,37.53-CarHeight)));
    }
    Environment(Eye,Pad,Center,Sun);
    UpdatePlume(Eye,Pad,Attitude);
    UpdateEntryLight(Eye,Quat(State,TEXT("q")).UnrotateVector(-Vec(State,TEXT("relative"))));
    UpdateFabric(Eye-OffsetCM,Fov);
    UpdateWater(Eye-OffsetCM);
    if (Canopies && Canopies->IsVisible()) Canopies->SetWorldLocation(OffsetCM);
    if (SurfaceOrigin && Ocean && Ocean->IsVisible()) Ocean->AddWorldOffset(OffsetCM);
    const FVector Receiver=Eye;
    RoomCamera(Eye,Aim,Horizon,Fov);
    Camera->GetCameraComponent()->SetFieldOfView(static_cast<float>(Fov));
    FRotator LensRotation=FRotationMatrix::MakeFromXZ(Aim-Eye,Horizon).Rotator();
    if (Direct && View==2 && DirectorMet>0.) {
        const double Age=DirectorMet-FVector::Distance(Receiver,Pad)*.01/
            FMath::Max(1.,State->GetNumberField(TEXT("padSound")));
        const double A=Fov*.00086*FMath::SmoothStep(0.,.25,Age)*FMath::Exp(-.29*FMath::Max(0.,Age));
        const double WorldSeconds=State->GetNumberField(TEXT("world"));
        LensRotation.Pitch+=A*(FMath::Sin(26.4*WorldSeconds)+.41*FMath::Sin(46.7*WorldSeconds));
        LensRotation.Yaw+=A*.55*FMath::Sin(32.7*WorldSeconds+.68);
    }
    Camera->SetActorLocationAndRotation(Eye,LensRotation);
    UpdateAudio(Receiver,Pad);
}

bool ASitaraMode::CanVisit() const
{
    return State && !Replay && !AtYard() && !AtDesk() && !bOnFoot && !bInCabin &&
        !State->GetBoolField(TEXT("boarded")) && State->GetStringField(TEXT("phase"))==TEXT("pad");
}

void ASitaraMode::Input(float Seconds)
{
    auto* PC=GetWorld()->GetFirstPlayerController();
    if (!PC) return;
    if (SystemsInput(PC)) return;
    if (ReplayInput(PC,Seconds)) return;
    if (!Replay && FileInput(PC)) return;
    if (ReturnInput(PC)) return;
    if (GuideInput(PC)) return;
    if (RadioInput(PC)) return;
    if (MixInput(PC)) return;
    if (!Replay && !Study && !Globe && !AtYard() && !InField() && DeskInput(PC,Seconds)) return;
    if (PC->WasInputKeyJustPressed(EKeys::I) || PC->WasInputKeyJustPressed(EKeys::Gamepad_Special_Left)) {
        ToggleStudy();
        if (!Study) {
            if (Replay || bRadio || bGuide || bReturnDesk || AtYard()) SetReplayMouse(true);
            return;
        }
    }
    if (Study) {Study->Input(*this,PC,Seconds); return;}
    if (AtYard()) { YardInput(PC,Seconds); return; }
    if (!Globe && !InField() && PreparationInput(PC,Seconds)) return;
    if (!Globe && FieldInput(PC,Seconds)) return;
    if (MapInput(PC,Seconds)) return;
    if (CameraInput(PC)) return;
    const bool AdvanceSite=PC->WasInputKeyJustPressed(EKeys::F) ||
        PC->WasInputKeyJustPressed(EKeys::Gamepad_FaceButton_Top);
    const bool Accept=PC->WasInputKeyJustPressed(EKeys::Enter) ||
        (!bOnFoot && PC->WasInputKeyJustPressed(EKeys::Gamepad_FaceButton_Bottom));
    if ((AdvanceSite || (Accept && FirstView())) && CanVisit()) {
        bDirected=bShowRig=false;
        ServiceZoom=1.;
        ServiceAzimuth=ServiceTilt=0.;
        CutTo(FirstStationView+FirstView()%VisitCount);
        return;
    }
    if (PC->WasInputKeyJustPressed(EKeys::R)) bShowRig=!bShowRig;
    if (PC->WasInputKeyJustPressed(EKeys::Tab)) bShowHud=!bShowHud;
    if (PC->WasInputKeyJustPressed(EKeys::C) || PC->WasInputKeyJustPressed(EKeys::Gamepad_RightShoulder)) {
        bShowRig=false;
        CutTo((bOnFoot || bInCabin || View>=3)?0:(View+1)%3);
        bInCabin=false;
        bOnFoot=false;
    }
    if (!bOnFoot && !bInCabin && (PC->WasInputKeyJustPressed(EKeys::Y) ||
        PC->WasInputKeyJustPressed(EKeys::Gamepad_DPad_Left))) CycleFlight();
    if (!bOnFoot && !bInCabin && PC->WasInputKeyJustPressed(EKeys::G)
        && State->GetNumberField(TEXT("met"))<=60.) {
        bShowRig=false;
        View=View<3 || View>=6?3:View>=5?0:View+1;
        ServiceAzimuth=ServiceTilt=0;
        ServiceZoom=1;
    }
    if (!bOnFoot && !bInCabin && PC->WasInputKeyJustPressed(EKeys::J)
        && State->GetNumberField(TEXT("met"))<=60.) {
        bShowRig=false;
        View=View==6?0:6;
        ServiceAzimuth=ServiceTilt=0;
        ServiceZoom=1;
    }
    if ((PC->WasInputKeyJustPressed(EKeys::V) || PC->WasInputKeyJustPressed(EKeys::Gamepad_FaceButton_Right))
        && !State->GetBoolField(TEXT("boarded"))) {
        bOnFoot=!bOnFoot;
        bShowRig=false;
    }
    if (PC->WasInputKeyJustPressed(EKeys::SpaceBar) || PC->WasInputKeyJustPressed(EKeys::Gamepad_Special_Right))
        Issue(State->GetBoolField(TEXT("paused"))?SI_RESUME:SI_PAUSE);
    if (PC->WasInputKeyJustPressed(EKeys::H)) Issue(State->GetBoolField(TEXT("hold"))?SI_RELEASE:SI_HOLD);
    if (Accept) {
        if (!State->GetBoolField(TEXT("boarded"))) Issue(SI_BOARD);
        else if (!State->GetBoolField(TEXT("checked"))) Issue(SI_READY);
        else if (State->GetObjectField(TEXT("range"))->GetBoolField(TEXT("needsReply"))) Issue(SI_CHECK_CABIN);
        else Issue(SI_COUNT);
    }
    if (PC->WasInputKeyJustPressed(EKeys::One)) Issue(SI_RATE,1);
    if (PC->WasInputKeyJustPressed(EKeys::Two)) Issue(SI_RATE,10);
    if (PC->WasInputKeyJustPressed(EKeys::Three)) Issue(SI_RATE,1000);
    CabinInput(PC,Seconds);
    WalkInput(PC,Seconds);
    if ((bOnFoot || bInCabin) && !bShowRig) return;
    if (FlightView()) {
        if (PC->WasInputKeyJustPressed(EKeys::Home)) FlightZoom=1.;
        if (PC->WasInputKeyJustPressed(EKeys::MouseScrollUp) || PC->WasInputKeyJustPressed(EKeys::Equals))
            FlightZoom=FMath::Max(.52,FlightZoom*.9);
        if (PC->WasInputKeyJustPressed(EKeys::MouseScrollDown) || PC->WasInputKeyJustPressed(EKeys::Hyphen))
            FlightZoom=FMath::Min(1.5,FlightZoom/.9);
        return;
    }
    const bool Service=ServiceView()!=0 || FirstView()!=0;
    double& Yaw=Service?ServiceAzimuth:Azimuth;
    double& Tilt=Service?ServiceTilt:Elevation;
    double& Lens=Service?ServiceZoom:Zoom;
    if (Service && PC->WasInputKeyJustPressed(EKeys::Home)) {Yaw=Tilt=0; Lens=1;}
    if (PC->WasInputKeyJustPressed(EKeys::MouseScrollUp) ||
        (FirstView() && PC->WasInputKeyJustPressed(EKeys::Equals)))
        Lens=FMath::Max(FirstView()?.35:.22,Lens*.9);
    if (PC->WasInputKeyJustPressed(EKeys::MouseScrollDown) ||
        (FirstView() && PC->WasInputKeyJustPressed(EKeys::Hyphen)))
        Lens=FMath::Min(FirstView()?1.55:4.,Lens/.9);
    const float StickX=PC->GetInputAnalogKeyState(EKeys::Gamepad_RightX);
    const float StickY=PC->GetInputAnalogKeyState(EKeys::Gamepad_RightY);
    if (FMath::Abs(StickX)>.16) Yaw+=Seconds*62*StickX;
    if (FMath::Abs(StickY)>.16) Tilt+=Seconds*62*StickY;
    if (PC->IsInputKeyDown(EKeys::Left)) Yaw-=Seconds*42;
    if (PC->IsInputKeyDown(EKeys::Right)) Yaw+=Seconds*42;
    if (PC->IsInputKeyDown(EKeys::Up)) Tilt+=Seconds*42;
    if (PC->IsInputKeyDown(EKeys::Down)) Tilt-=Seconds*42;
    if (PC->IsInputKeyDown(EKeys::LeftMouseButton)) {
        float X=0,Y=0;
        PC->GetInputMouseDelta(X,Y);
        Yaw+=X*.25;
        Tilt-=Y*.25;
    }
    Tilt=FMath::Clamp(Tilt,Service?-58.:-79.,79.);
}

void ASitaraMode::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    CheckWrites(false);
    if (!Session || !State) return;
    if (Demo) {
        DemoFrame();
        // These unattended runs send all prescribed keys to the controller.
        // Opening a menu resets the viewport input mode. Keep unrelated OS
        // input out of this test library, including after each transition.
        if (auto* Viewport=GetWorld()->GetGameViewport()) Viewport->SetIgnoreInput(true);
        return;
    }
    if (bPreparationProof) { ExercisePreparation(); return; }
    if (bRoomProof) { ExerciseRoom(); return; }
    if (bCameraProof) { ExerciseCamera(); return; }
    if (bDescentProof) { ExerciseDescent(); return; }
    if (bGroundProof) { ExerciseGround(); return; }
    if (bEscapeProof) { ExerciseEscape(); return; }
    if (bTitleProof) { ExerciseTitle(); return; }
    if (Title && !TestLibrary.IsEmpty()) {
        UE_LOG(LogTemp,Error,TEXT("SITARA unexpected title in recording or replay test at frame %d"),ProbeFrame);
        FPlatformMisc::RequestExit(false);
        return;
    }
    if (Title) { TitleInput(DeltaSeconds); Present(); return; }
    if (bReplayProof) { ExerciseReplay(); return; }
    if (!TestLibrary.IsEmpty()) { ExerciseFiles(); return; }
    if (bMapProof) { ExerciseMap(); return; }
    if (bTrackProof) { ExerciseTrack(); return; }
    if (bSoundProof) { SoundProof(); return; }
    if (bLaunchProof) { LaunchProof(); return; }
    if (bProbe) { Probe(); return; }
    if (bSurvey) { Survey(); return; }
    if (bStudyProof) { ExerciseStudy(); DeltaSeconds=.05f; }
    if (bKeys) ExerciseControls();
    if (bDeskProof) {ExerciseDesk(); DeltaSeconds=.05f;}
    if (bWalkProof) { ExerciseRoute(); DeltaSeconds=.05f; }
    StepFlight(DeltaSeconds);
}

void ASitaraMode::StepFlight(float DeltaSeconds,int64 Limit,double* TimeSpent)
{
    const bool WasBrowsing=Files.IsValid() || Replay.IsValid();
    Input(DeltaSeconds);
    if (Replay && !Study) PlayReplay(DeltaSeconds);
    if (Files || Replay || WasBrowsing) { Present(); return; }
    const double Rate=State->GetNumberField(TEXT("rate"));
    if (Rate>0) Budget+=DeltaSeconds;
    if (Budget*Rate*20>=1 && si_tick(Session)<Limit) {
        const bool GroundWork=AtYard();
        const int64 Now=si_tick(Session);
        const int64 Steps=FMath::Min<int64>(1200,FMath::FloorToInt64(Budget*Rate*20));
        const double Begin=TimeSpent?FPlatformTime::Seconds():0.;
        const int64 End=si_advance(Session,FMath::Min(Limit,Now+Steps),SI_STOP_EVENT|SI_STOP_RATE);
        if (TimeSpent) *TimeSpent+=(FPlatformTime::Seconds()-Begin)*1000.;
        if (End>=Now) {
            Budget=FMath::Max(0.,Budget-(End-Now)/(Rate*20));
            Preserve();
        }
        else Feedback=TEXT("Recording time limit reached");
        Sync();
        if (GroundWork && !AtYard() && !Study) SetReplayMouse(false);
    }
    bCatchingUp=Budget>.35 && Rate>0;
    Present();
}

void ASitaraMode::ExerciseRoute()
{
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    const int Frame=ProbeFrame++;
    if (!PC || !Viewport || Frame>(bCabinProof?930:400)) {
        UE_LOG(LogTemp,Error,TEXT("SITARA route aborted"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    auto Hold=[Frame,PC,Viewport](const FKey& Key,int First,int Duration=2) {
        if (Frame!=First && Frame!=First+Duration) return;
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Key,
            Frame==First?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    };
    Hold(EKeys::V,5);
    Hold(EKeys::W,18,121);
    Hold(EKeys::T,142);
    Hold(EKeys::F,152);
    Hold(EKeys::Two,158);
    Hold(EKeys::One,213);
    Hold(EKeys::W,219,144);
    if (bCabinProof) {
        Hold(EKeys::O,374);
        Hold(EKeys::F,463);
        Hold(EKeys::Enter,470);
        Hold(EKeys::B,478);
        Hold(EKeys::O,485);
        Hold(EKeys::Q,540);
        Hold(EKeys::Enter,575);
        Hold(EKeys::Enter,585);
        Hold(EKeys::H,594);
        Hold(EKeys::C,614);
        Hold(EKeys::Z,635);
        Hold(EKeys::X,651);
        Hold(EKeys::Q,664);
        Hold(EKeys::H,680);
        Hold(EKeys::Z,724);
        Hold(EKeys::Z,741);
        Hold(EKeys::X,757);
        Hold(EKeys::Q,762);
        Hold(EKeys::Tab,770);
        if (Frame==692 || Frame==710 || Frame==775) {
            const int64 Ticks=Frame==692?1500:Frame==710?4200:175000;
            si_advance(Session,si_tick(Session)+Ticks,0);
            Sync();
        }
        Hold(EKeys::LeftShift,800,90);
        for (int I=0;I<6;++I) Hold(EKeys::X,803+15*I);
        Hold(EKeys::X,896);
        const int Samples[]={371,402,440,458,475,483,535,571,605,626,644,659,673,704,720,736,752,794,
                             812,827,842,857,872,887,905};
        for (int i=0;i<UE_ARRAY_COUNT(Samples);++i) {
            if (Frame==Samples[i]) CabinCapture(i);
        }
        if (Frame==920) {
            UE_LOG(LogTemp,Display,TEXT("SITARA cabin complete"));
            FPlatformMisc::RequestExit(false);
        }
        return;
    }
    Hold(EKeys::F,374);
    const int Frames[]={14,92,149,180,216,290,371,383};
    for (int i=0;i<UE_ARRAY_COUNT(Frames);++i) {
        if (Frame!=Frames[i]) continue;
        UE_LOG(LogTemp,Display,TEXT("SITARA route=%d eye=%s lift=%s snapshot=%s"),i,
            *Camera->GetActorLocation().ToString(),*Meshes[TEXT("LIFT")]->GetComponentLocation().ToString(),
            *Read(Session,SI_SNAPSHOT));
        const FString File=FPaths::ProjectSavedDir()/TEXT("Screenshots")/FString::Printf(TEXT("route-%02d.png"),i);
        IFileManager::Get().MakeDirectory(*FPaths::GetPath(File),true);
        FScreenshotRequest::RequestScreenshot(File,false,false);
    }
    if (Frame==393) {
        UE_LOG(LogTemp,Display,TEXT("SITARA route complete"));
        FPlatformMisc::RequestExit(false);
    }
}

void ASitaraMode::CabinCapture(int Index)
{
    if (Index>=18) {
        int Seen=0;
        for (const auto& Pair:Couches)
            if (Meshes.FindChecked(Pair.Key)->IsVisible()) ++Seen;
        const auto* Optics=CastChecked<USitaraOptics>(Camera->GetCameraComponent());
        UE_LOG(LogTemp,Display,TEXT("SITARA crew lens=%d parts=%d near=%.2f"),CrewLens,Seen,Optics->CloseLensCm);
    }
    UE_LOG(LogTemp,Display,TEXT("SITARA cabin=%d view=%d port=%d eye=%s inner=%s outer=%s painted=%lld snapshot=%s"),
        Index,bInCabin,Port,*Camera->GetActorLocation().ToString(),
        *Covers[TEXT("CM")]->GetRelativeLocation().ToString(),*Covers[TEXT("ES")]->GetRelativeLocation().ToString(),
        static_cast<long long>(LastPanelTick),*Read(Session,SI_SNAPSHOT));
    const FString File=FPaths::ProjectSavedDir()/TEXT("Screenshots")/FString::Printf(TEXT("cabin-%02d.png"),Index);
    IFileManager::Get().MakeDirectory(*FPaths::GetPath(File),true);
    FScreenshotRequest::RequestScreenshot(File,false,false);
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
                       EKeys::C,EKeys::SpaceBar,EKeys::C,EKeys::SpaceBar,EKeys::H,EKeys::C,
                       EKeys::G,EKeys::G,EKeys::G,EKeys::G,EKeys::J,EKeys::J,
                       EKeys::M,EKeys::M,EKeys::F7,EKeys::Left,EKeys::Right,EKeys::Up,
                       EKeys::Enter,EKeys::Right,EKeys::Up,EKeys::Enter,EKeys::Up,EKeys::Left,
                       EKeys::SpaceBar,EKeys::F7,EKeys::SpaceBar};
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
        if (Index>=17) UE_LOG(LogTemp,Display,TEXT("SITARA mix=%d mute=%d menu=%d row=%d caption=%d gain=%.2f quiet=%.0f mono=%.0f"),
            Index,bMuted,bMixOpen,MixRow,bCaptions,Levels[0],Levels[8],Levels[9]);
        if (Index==0 || Index==5 || Index==7 || Index==29) {
            const FString File=FPaths::ProjectSavedDir()/TEXT("Screenshots")/FString::Printf(TEXT("input-%02d.png"),Index);
            IFileManager::Get().MakeDirectory(*FPaths::GetPath(File),true);
            FScreenshotRequest::RequestScreenshot(File,false,false);
        }
    }
}

void ASitaraMode::Probe()
{
    static const int64 Ticks[]={0,90,400,550,700,930,1060,1200,1208,1300,3900,4030,7000,18000,70000,177000};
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
        View=Index==3?3:(Index==5 || Index==6)?4:Index==8?5:0;
        bShowHud=Index!=1 && Ticks[Index]!=1200;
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
        for (const TCHAR* Name:{TEXT("ARM.crossing"),TEXT("UMB.cryo"),TEXT("T0.west")}) {
            FString Id,Key;
            FString(Name).Split(TEXT("."),&Id,&Key);
            const FVector P=Meshes[Id]->GetComponentTransform().TransformPosition(Sockets[Name]);
            UE_LOG(LogTemp,Display,TEXT("SITARA item=%s at=%s"),Name,*P.ToString());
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

void ASitaraMode::Survey()
{
    const int Order=ProbeFrame/40;
    const int Index=SurveyIndex(Order);
    if (Index<0) {
        UE_LOG(LogTemp,Display,TEXT("SITARA survey complete"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    if (ProbeFrame%40==0) {
        bShowHud=false;
        if (Index==0) { Issue(SI_BOARD); Issue(SI_READY); Issue(SI_COUNT); }
        si_advance(Session,Order<11?0:177000,0);
        Sync();
        Present();
        UE_LOG(LogTemp,Display,TEXT("SITARA survey=%d tick=%lld fov=%.5f eye=%s direction=%s"),
            Index,static_cast<long long>(si_tick(Session)),Camera->GetCameraComponent()->FieldOfView,
            *Camera->GetActorLocation().ToString(),*Camera->GetActorForwardVector().ToString());
    }
    if (ProbeFrame%40==36) {
        const FString File=FPaths::ProjectSavedDir()/TEXT("Screenshots")/FString::Printf(TEXT("survey-%02d.png"),Index);
        IFileManager::Get().MakeDirectory(*FPaths::GetPath(File),true);
        FScreenshotRequest::RequestScreenshot(File,false,false);
    }
    ++ProbeFrame;
}

// Repeatable player input plus one accelerated jump using the same solver
// as normal play. This is only enabled by the desktop verification command.
void ASitaraMode::ExerciseStudy()
{
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (!PC || !Viewport || !PC->PlayerInput) {
        UE_LOG(LogTemp,Error,TEXT("SITARA missing inspector controls"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    const FKey Keys[]={EKeys::SpaceBar,EKeys::I,EKeys::D,EKeys::Two,EKeys::Three,EKeys::Z,
        EKeys::W,EKeys::F,EKeys::G,EKeys::BackSpace,EKeys::Home,EKeys::Four,EKeys::W,EKeys::One,
        EKeys::A,EKeys::A,EKeys::L,EKeys::Three,EKeys::Y,EKeys::K,EKeys::Home,EKeys::Five,EKeys::I,
        EKeys::I,EKeys::D,EKeys::SpaceBar,EKeys::Invalid,EKeys::Home,EKeys::I,
        EKeys::SpaceBar,EKeys::I,EKeys::Three,EKeys::W,EKeys::D,EKeys::D,EKeys::D,
        EKeys::Two,EKeys::Three,EKeys::K,EKeys::Five,EKeys::Home,EKeys::I};
    const int Frame=ProbeFrame++-20;
    if (Frame<0) return;
    const int Index=Frame/14,Step=Frame%14;
    if (Index>=UE_ARRAY_COUNT(Keys)) {
        UE_LOG(LogTemp,Display,TEXT("SITARA inspection complete"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    if ((Step==0 || Step==3) && Keys[Index].IsValid()) {
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Keys[Index],
            Step==0 ? IE_Pressed : IE_Released,FPlatformTime::Cycles64()));
    }
    if (Index==26 && Step==0) {
        Issue(SI_BOARD);
        Issue(SI_READY);
        Issue(SI_COUNT);
        si_advance(Session,si_tick(Session)+4030,0);
        Sync();
    }
    if (Step==10) {
        const int Pick=Study?Study->Pick(Camera->GetActorLocation(),Camera->GetActorForwardVector()):-1;
        UE_LOG(LogTemp,Display,TEXT("SITARA inspection=%d mode=%d id=%s shown=%d layer=%d caps=%d area=%.8f plane=%.6f spread=%.4f gap=%.6f ms=%.3f pick=%s eye=(%s) HS.1=(%s) CM=(%s) ARM=(%s) snapshot=%s"),
            Index,Study?Study->Pose.Mode:0,Study?*Study->Parts[Study->Pose.Index].Id:TEXT("none"),
            Study?Study->Shown.Num():0,Study?int(Study->Pose.bFilter):0,Study?Study->Caps:0,
            Study?Study->Area:0.,Study?Study->Plane:0.,Study?Study->Pose.Spread:0.,
            Study?Study->Gap:0.,Study?Study->LastMs:0.,Pick>0?*Study->Parts[Pick].Id:TEXT("none"),
            *Camera->GetActorLocation().ToString(),
            *Meshes[TEXT("HS.1")]->GetComponentLocation().ToString(),
            *Meshes[TEXT("CM")]->GetComponentLocation().ToString(),
            *Meshes[TEXT("ARM")]->GetComponentLocation().ToString(),
            *Read(Session,SI_SNAPSHOT));
        const FString File=FPaths::ProjectSavedDir()/TEXT("Screenshots")/FString::Printf(TEXT("inspect-%02d.png"),Index);
        IFileManager::Get().MakeDirectory(*FPaths::GetPath(File),true);
        FScreenshotRequest::RequestScreenshot(File,false,false);
    }
}
