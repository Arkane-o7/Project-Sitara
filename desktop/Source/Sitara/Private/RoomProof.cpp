#include "LaunchRoom.h"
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
        {TEXT("release"),EKeys::H,1639},
        {TEXT("rising"),EKeys::L,2094},
        {TEXT("track"),EKeys::L,2350},
        {TEXT("limit"),EKeys::Invalid,3900},
        {TEXT("beyond"),EKeys::Invalid,5300},
        {TEXT("orbit"),EKeys::L,12500},
        {TEXT("out"),EKeys::L,15239},
        {TEXT("expired"),EKeys::Invalid,16639},
        {TEXT("systems-out"),EKeys::C,16649},
        {TEXT("reacquire"),EKeys::Invalid,-1},
        {TEXT("close"),EKeys::B,-2},
        {TEXT("back-seat"),EKeys::K,-2},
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
    const int32 Lift=Sample.Key==EKeys::Right?6:3;
    if (Sample.Key.IsValid() && (K==2 || K==Lift)) {
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Sample.Key,
            K==2?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    }
    Input(.05);
    if (I==4 && K==3 && InRoom()) Room->Focus(7);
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
        Out->SetBoolField(TEXT("inSeat"),bInCabin);
        Out->SetStringField(TEXT("room"),RoomLabel());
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
