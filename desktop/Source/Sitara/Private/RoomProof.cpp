#include "LaunchRoom.h"
#include "RecoveryWatch.h"
#include "SitaraMode.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Dom/JsonObject.h"
#include "Components/SceneCaptureComponent2D.h"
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

void ASitaraMode::ExerciseRoom() {
    struct Step {const TCHAR* Name;FKey Key;int64 Stop;};
    static const Step Steps[]={
        {TEXT("desk"),EKeys::K,12},
        {TEXT("gallery"),EKeys::B,20},
        {TEXT("poll"),EKeys::P,75},
        {TEXT("clear"),EKeys::Tab,75},
        {TEXT("reference"),EKeys::Invalid,75},
        {TEXT("aisle"),EKeys::L,75},
        {TEXT("director"),EKeys::L,75},
        {TEXT("look"),EKeys::Right,75},
        {TEXT("zoom"),EKeys::Equals,75},
        {TEXT("reset"),EKeys::Home,75},
        {TEXT("vehicle"),EKeys::L,75},
        {TEXT("wall"),EKeys::L,75},
        {TEXT("front"),EKeys::L,75},
        {TEXT("back"),EKeys::J,75},
        {TEXT("hud"),EKeys::Tab,75},
        {TEXT("chart"),EKeys::B,80},
        {TEXT("crew"),EKeys::K,90},
        {TEXT("board"),EKeys::Enter,96},
        {TEXT("ready"),EKeys::Enter,100},
        {TEXT("seat"),EKeys::X,110},
        {TEXT("return"),EKeys::K,112},
        {TEXT("belts"),EKeys::B,122},
        {TEXT("go"),EKeys::P,177},
        {TEXT("count"),EKeys::Enter,592},
        {TEXT("engineer"),EKeys::E,637},
        {TEXT("veto"),EKeys::N,645},
        {TEXT("systems"),EKeys::C,646},
        {TEXT("case"),EKeys::N,647},
        {TEXT("request"),EKeys::K,648},
        {TEXT("reply"),EKeys::Enter,650},
        {TEXT("responded"),EKeys::K,651},
        {TEXT("incoming"),EKeys::C,654},
        {TEXT("oxygen"),EKeys::Z,656},
        {TEXT("lock"),EKeys::F,658},
        {TEXT("accepted"),EKeys::R,660},
        {TEXT("gallery-return"),EKeys::B,661},
        {TEXT("vehicle-return"),EKeys::E,662},
        {TEXT("sample"),EKeys::Invalid,664},
        {TEXT("review"),EKeys::R,667},
        {TEXT("take"),EKeys::D,697},
        {TEXT("repoll"),EKeys::P,751},
        {TEXT("pause"),EKeys::SpaceBar,751},
        {TEXT("resume"),EKeys::SpaceBar,754},
        {TEXT("held"),EKeys::K,760},
        {TEXT("station"),EKeys::K,765},
        {TEXT("launch"),EKeys::B,808},
        {TEXT("wx-station"),EKeys::W,810},
        {TEXT("wx-alert"),EKeys::I,814},
        {TEXT("wx-cell"),EKeys::Invalid,825},
        {TEXT("wx-plot"),EKeys::B,3810},
        {TEXT("wx-trend"),EKeys::Z,3811},
        {TEXT("wx-lock"),EKeys::F,3812},
        {TEXT("wx-chair"),EKeys::B,3814},
        {TEXT("wx-lens"),EKeys::E,3815},
        {TEXT("wx-gust"),EKeys::W,3818},
        {TEXT("wx-board"),EKeys::K,3820},
        {TEXT("wx-tower"),EKeys::X,4000},
        {TEXT("wx-cloud"),EKeys::Invalid,6810},
        {TEXT("wx-camera"),EKeys::K,6811},
        {TEXT("wx-veil"),EKeys::W,6812},
        {TEXT("wx-screen"),EKeys::B,6813},
        {TEXT("wx-outside"),EKeys::K,6814},
        {TEXT("wx-pass"),EKeys::Invalid,9810},
        {TEXT("wx-seat"),EKeys::X,9815},
        {TEXT("wx-dir"),EKeys::K,9817},
        {TEXT("wx-vote"),EKeys::W,13610},
        {TEXT("wx-early"),EKeys::R,13612},
        {TEXT("wx-check"),EKeys::Invalid,14045},
        {TEXT("wx-review"),EKeys::R,14048},
        {TEXT("wx-back"),EKeys::D,14100},
        {TEXT("wx-votes"),EKeys::P,14160},
        {TEXT("wx-gallery"),EKeys::B,14200},
        {TEXT("release"),EKeys::H,15039},
        {TEXT("rising"),EKeys::L,15494},
        {TEXT("track"),EKeys::L,15750},
        {TEXT("limit"),EKeys::Invalid,17300},
        {TEXT("beyond"),EKeys::Invalid,18700},
        {TEXT("orbit"),EKeys::L,25900},
        {TEXT("out"),EKeys::L,28639},
        {TEXT("expired"),EKeys::Invalid,30039},
        {TEXT("systems-out"),EKeys::C,30049},
        {TEXT("reacquire"),EKeys::Invalid,-1},
        {TEXT("close"),EKeys::B,-2},
        {TEXT("back-seat"),EKeys::K,-2},
        {TEXT("reset-track"),EKeys::Enter,6},
        {TEXT("flight-ready"),EKeys::Enter,24},
        {TEXT("track-dir"),EKeys::K,30},
        {TEXT("track-standby"),EKeys::G,40},
        {TEXT("track-bias"),EKeys::I,60},
        {TEXT("track-back"),EKeys::D,70},
        {TEXT("track-poll"),EKeys::P,130},
        {TEXT("track-count"),EKeys::Enter,201},
        {TEXT("track-initial"),EKeys::G,1440},
        {TEXT("track-compare"),EKeys::Invalid,3525},
        {TEXT("track-trace"),EKeys::Z,3560},
        {TEXT("track-lock"),EKeys::F,3680},
        {TEXT("track-earlier"),EKeys::Left,3740},
        {TEXT("track-flag"),EKeys::N,3786},
        {TEXT("track-report"),EKeys::D,3810},
        {TEXT("track-ack"),EKeys::R,3850},
        {TEXT("track-pair"),EKeys::G,4150},
        {TEXT("track-stage"),EKeys::Q,4330},
        {TEXT("track-orbit"),EKeys::V,4340},
        {TEXT("track-gallery"),EKeys::B,4350},
        {TEXT("track-seat"),EKeys::G,4410},
        {TEXT("track-vehicle"),EKeys::E,4415},
        {TEXT("track-operator"),EKeys::G,4460},
        {TEXT("track-desk"),EKeys::B,4480},
        {TEXT("track-next"),EKeys::Q,4510},
        {TEXT("track-main"),EKeys::A,4550},
        {TEXT("track-lost"),EKeys::Invalid,16100},
        {TEXT("track-crew"),EKeys::K,16105},
        {TEXT("reset-radio"),EKeys::K,0},
        {TEXT("radio-crew"),EKeys::K,0},
        {TEXT("radio-board"),EKeys::Enter,0},
        {TEXT("radio-ready"),EKeys::Enter,0},
        {TEXT("radio-start"),EKeys::Enter,0},
        {TEXT("radio-coast"),EKeys::Three,178000},
        {TEXT("radio-panel"),EKeys::T,178000},
        {TEXT("radio-route"),EKeys::Left,178000},
        {TEXT("radio-chair"),EKeys::B,178000},
        {TEXT("radio-call"),EKeys::Enter,178000},
        {TEXT("radio-cancel"),EKeys::Enter,178000},
        {TEXT("radio-auto"),EKeys::Q,178000},
        {TEXT("radio-shar"),EKeys::Q,178000},
        {TEXT("radio-kou"),EKeys::Q,178000},
        {TEXT("radio-queue"),EKeys::Enter,178000},
        {TEXT("radio-pause"),EKeys::SpaceBar,178000},
        {TEXT("radio-blocked"),EKeys::Enter,178000},
        {TEXT("radio-resume"),EKeys::SpaceBar,178000},
        {TEXT("radio-full"),EKeys::B,178000},
        {TEXT("radio-return"),EKeys::B,178000},
        {TEXT("radio-rise"),EKeys::Invalid,195522},
        {TEXT("radio-old"),EKeys::Invalid,195534},
        {TEXT("radio-new"),EKeys::Invalid,195535},
        {TEXT("radio-settled"),EKeys::Invalid,195535},
        {TEXT("radio-answer"),EKeys::K,205880},
        {TEXT("radio-send"),EKeys::Enter,205880},
        {TEXT("radio-loss"),EKeys::Invalid,205882},
        {TEXT("radio-stored"),EKeys::B,205882},
        {TEXT("radio-dir"),EKeys::D,205882},
        {TEXT("radio-back"),EKeys::T,205882},
        {TEXT("radio-retry"),EKeys::Invalid,239624},
        {TEXT("radio-received"),EKeys::Invalid,239625},
        {TEXT("radio-reply"),EKeys::B,239625},
        {TEXT("radio-choice"),EKeys::Right,239625},
        {TEXT("radio-fresh"),EKeys::B,239630},
        {TEXT("radio-summary"),EKeys::B,239630},
        {TEXT("radio-exit"),EKeys::Escape,239630},
        {TEXT("sea-start"),EKeys::Invalid,5106283},
        {TEXT("sea-desk"),EKeys::N,5106283},
        {TEXT("sea-option"),EKeys::Up,5106283},
        {TEXT("sea-team"),EKeys::Enter,5106283},
        {TEXT("sea-seat"),EKeys::B,5106283},
        {TEXT("sea-estimate"),EKeys::A,5106283},
        {TEXT("sea-flash"),EKeys::Invalid,5106342},
        {TEXT("sea-transit"),EKeys::Invalid,5106350},
        {TEXT("sea-radio"),EKeys::Invalid,5106351},
        {TEXT("sea-fixed-view"),EKeys::A,5106351},
        {TEXT("sea-director"),EKeys::D,5106351},
        {TEXT("sea-return"),EKeys::Y,5106762},
        {TEXT("sea-pause"),EKeys::SpaceBar,5106762},
        {TEXT("sea-blocked"),EKeys::Enter,5106762},
        {TEXT("sea-resume"),EKeys::SpaceBar,5106762},
        {TEXT("sea-fixed-choice"),EKeys::Q,5106762},
        {TEXT("sea-follow-choice"),EKeys::Q,5106762},
        {TEXT("sea-launch"),EKeys::Enter,5106762},
        {TEXT("sea-helm"),EKeys::B,5106762},
        {TEXT("sea-back"),EKeys::B,5106762},
        {TEXT("sea-approach"),EKeys::A,5110348},
        {TEXT("sea-swimmer"),EKeys::Enter,5110348},
        {TEXT("sea-buoy"),EKeys::A,5111001},
        {TEXT("sea-tow"),EKeys::Enter,5111001},
        {TEXT("sea-stern"),EKeys::Invalid,5136220},
        {TEXT("sea-transfer"),EKeys::Enter,5136220},
        {TEXT("sea-ready"),EKeys::Invalid,5136435},
        {TEXT("sea-haul"),EKeys::Enter,5136435},
        {TEXT("sea-aligned"),EKeys::Invalid,5139417},
        {TEXT("sea-ease"),EKeys::Q,5139417},
        {TEXT("sea-latch-choice"),EKeys::Q,5139417},
        {TEXT("sea-latch"),EKeys::Enter,5139417},
        {TEXT("sea-gate"),EKeys::Enter,5139417},
        {TEXT("sea-closed"),EKeys::Invalid,5139777},
        {TEXT("sea-pump"),EKeys::Enter,5139777},
        {TEXT("sea-dry"),EKeys::Invalid,5144522},
        {TEXT("sea-balance"),EKeys::Enter,5144522},
        {TEXT("sea-pressure"),EKeys::Invalid,5144618},
        {TEXT("sea-open"),EKeys::Enter,5144618},
        {TEXT("sea-hatch"),EKeys::Invalid,5144658},
        {TEXT("sea-centre"),EKeys::Q,5144658},
        {TEXT("sea-first"),EKeys::Enter,5144658},
        {TEXT("sea-one"),EKeys::Invalid,5145158},
        {TEXT("sea-right"),EKeys::Q,5145158},
        {TEXT("sea-left"),EKeys::Q,5145158},
        {TEXT("sea-second"),EKeys::Enter,5145158},
        {TEXT("sea-two"),EKeys::Invalid,5145658},
        {TEXT("sea-next"),EKeys::Q,5145658},
        {TEXT("sea-final"),EKeys::Q,5145658},
        {TEXT("sea-third"),EKeys::Enter,5145658},
        {TEXT("sea-received"),EKeys::Invalid,5146158},
        {TEXT("sea-archive"),EKeys::A,5146158},
        {TEXT("sea-log"),EKeys::B,5146158},
    };
    constexpr int32 Frames=16;
    const int32 I=ProbeFrame/Frames,K=ProbeFrame%Frames;
    if (I>=UE_ARRAY_COUNT(Steps)) {
        UE_LOG(LogTemp,Display,TEXT("SITARA room complete"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    const auto& Sample=Steps[I];
    const auto Fail=[&](){
        UE_LOG(LogTemp,Error,TEXT("SITARA room failed at %s"),Sample.Name);
        FPlatformMisc::RequestExit(false);
    };
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (!PC || !PC->PlayerInput || !Viewport || TestLibrary.IsEmpty() || !Session) {Fail();return;}
    if (K==0 && (FCString::Strcmp(Sample.Name,TEXT("reset-track"))==0 ||
                 FCString::Strcmp(Sample.Name,TEXT("reset-radio"))==0)) {
        FString Failure;
        if (!FreshMission(Failure)) {Fail();return;}
    }
    if (K==0 && FCString::Strcmp(Sample.Name,TEXT("sea-start"))==0) {
        // Use the same program as Choose phase. Only the offscreen test
        // runs it synchronously. No initial vessel or observation injection.
        si_loader* Job=nullptr;
        if (si_prepare_start(SI_START_WATER,&Job)!=SI_OK) {Fail();return;}
        const int Code=si_load_work(Job,si_load_target(Job));
        si_session* Ready=Code==SI_OK?si_load_take(Job):nullptr;
        si_load_close(Job);
        if (!Ready) {Fail();return;}
        ReplaceFlight(Ready);
    }
    const int32 Lift=Sample.Key==EKeys::Right?6:3;
    if (Sample.Key.IsValid() && (K==2 || K==Lift)) {
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Sample.Key,
            K==2?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    }
    Input(.05);
    if (I==4 && K==3 && InRoom()) Room->Focus(11);
    if (I==5 && K==1 && InRoom()) Room->Focus(0);
    if (K==8) {
        // Integrate the whole interval. For reacquisition, stop at the first
        // sampled *fresh* reception rather than assuming a time or a pass.
        const auto Advance=[&](int64 End) {
            while (si_tick(Session)<End) {
                const int64 Before=si_tick(Session);
                if (si_advance(Session,FMath::Min<int64>(End,Before+1200),SI_STOP_RATE|SI_STOP_EVENT)<=Before)
                    return false;
            }
            Sync();
            return true;
        };
        if (Sample.Stop>=0 && !Advance(Sample.Stop)) {Fail();return;}
        if (Sample.Stop==-1) {
            while (!State->GetObjectField(TEXT("range"))->GetBoolField(TEXT("fresh"))) {
                if (si_tick(Session)>450000 || !Advance(si_tick(Session)+600)) {Fail();return;}
            }
        }
    }
    Present();
    if (K==Frames-3) {
        auto Out=MakeShared<FJsonObject>();
        Out->SetStringField(TEXT("label"),Sample.Name);
        Out->SetObjectField(TEXT("state"),State);
        Out->SetBoolField(TEXT("hud"),bShowHud);
        Out->SetNumberField(TEXT("channel"),Channel);
        Out->SetBoolField(TEXT("frozen"),FrozenPlot.IsValid());
        Out->SetNumberField(TEXT("cursor"),Cursor);
        Out->SetBoolField(TEXT("orbitPage"),bTrackOrbit);
        Out->SetBoolField(TEXT("inSeat"),bInCabin);
        Out->SetStringField(TEXT("room"),RoomLabel());
        Out->SetBoolField(TEXT("radio"),bRadio);
        Out->SetBoolField(TEXT("returnDesk"),bReturnDesk);
        Out->SetNumberField(TEXT("route"),RadioRoute);
        Out->SetNumberField(TEXT("fov"),Camera->GetCameraComponent()->FieldOfView);
        if (InRoom()) {
            const auto V=Camera->GetActorForwardVector();
            const auto P=Camera->GetActorLocation()-Room->Stage->GetActorLocation();
            const auto Vec=[](FVector X)->TArray<TSharedPtr<FJsonValue>>{
                return {MakeShared<FJsonValueNumber>(X.X),MakeShared<FJsonValueNumber>(X.Y),MakeShared<FJsonValueNumber>(X.Z)};
            };
            Out->SetArrayField(TEXT("direction"),Vec(V));
            Out->SetArrayField(TEXT("eye"),Vec(P));
            Out->SetNumberField(TEXT("atlas"),Room->Updates);
            Out->SetStringField(TEXT("trackTick"),Room->TrackTick);
            Out->SetNumberField(TEXT("deviation"),Room->Deviation);
            Out->SetStringField(TEXT("netStage"),Room->NetStage);
            Out->SetNumberField(TEXT("receiver"),Room->Receiver);
            Out->SetStringField(TEXT("netTick"),Room->NetTick);
            Out->SetStringField(TEXT("replyTick"),Room->ReplyTick);
            Out->SetNumberField(TEXT("replyPa"),Room->ReplyPa);
            Out->SetStringField(TEXT("netAge"),Room->NetAge);
            Out->SetStringField(TEXT("replyAge"),Room->ReplyAge);
            if (int(State->GetNumberField(TEXT("role")))==SI_RECOVERY) {
                const auto Order=SitaraControl::FRecoveryWatch(State).Selected(RecoveryOrder);
                Out->SetStringField(TEXT("orderName"),RecoveryOrder);
                Out->SetBoolField(TEXT("orderReady"),Order && Order->GetBoolField(TEXT("enabled")));
                Out->SetStringField(TEXT("fixSource"),Room->FixSource);
                Out->SetStringField(TEXT("fixEpoch"),Room->FixEpoch);
                Out->SetNumberField(TEXT("searchRadius"),Room->SearchRadius);
                Out->SetStringField(TEXT("approachTick"),Room->ApproachTick);
                Out->SetNumberField(TEXT("seaLevel"),Room->SeaLevel);
                Out->SetNumberField(TEXT("onShip"),Room->OnShip);
                Out->SetBoolField(TEXT("plotHeld"),Room->bPlotHeld);
                Out->SetNumberField(TEXT("step"),Room->PlotStep);
                Out->SetNumberField(TEXT("boatToFix"),Room->BoatToFix);
            }
            Out->SetNumberField(TEXT("feed"),Room->Captures);
            Out->SetNumberField(TEXT("lens"),Room->Lens->FOVAngle);
            Out->SetStringField(TEXT("sample"),Room->Packet);
            Out->SetStringField(TEXT("met"),Room->Mission);
            Out->SetStringField(TEXT("utc"),Room->UTC);
            Out->SetBoolField(TEXT("fresh"),Room->bFresh);
            Out->SetBoolField(TEXT("optical"),Room->Optical->IsVisible());
            Out->SetBoolField(TEXT("lost"),Room->NoView->IsVisible());
        }
        FString Data;
        auto Writer=TJsonWriterFactory<TCHAR,TCondensedJsonPrintPolicy<TCHAR>>::Create(&Data);
        const auto File=FPaths::ProjectSavedDir()/FString::Printf(TEXT("Screenshots/room-%02d"),I);
        if (!FJsonSerializer::Serialize(Out,Writer) ||
            !FFileHelper::SaveStringToFile(Data,*(File+TEXT(".json")),FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM)) {
            Fail();return;
        }
        FScreenshotRequest::RequestScreenshot(File+TEXT(".png"),false,false);
        UE_LOG(LogTemp,Display,TEXT("SITARA room=%d %s tick=%lld"),I,Sample.Name,static_cast<long long>(si_tick(Session)));
    }
    ++ProbeFrame;
}
