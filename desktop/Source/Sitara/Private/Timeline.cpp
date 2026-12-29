#include "SitaraMode.h"
#include "Study.h"
#include "FlightEvents.h"
#include "Dom/JsonObject.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"
#include "HAL/FileManager.h"
#include "InputCoreTypes.h"
#include "InputKeyEventArgs.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonSerializer.h"
#include "UnrealClient.h"
#include "sitara/api.h"

namespace {
struct FMarker {
    int64 Tick;
    FString Name;
};
constexpr double PlaybackRates[]={.01,.25,1.,10.,100.};
using SitaraEvents::Moment;
struct FStrip {
    double X,Y,Width,Scale;
    FStrip(int W,int H) {
        Scale=FMath::Min(W/1180.,H/660.);
        X=26*Scale;
        Y=H-96*Scale;
        Width=W-2*X;
    }
};
}

struct FSitaraReplay {
    si_session* Original=nullptr;
    int64 End=0;
    bool Playing=false,Dragging=false;
    int Rate=2,Prompt=0;
    double Debt=0;
    TArray<FMarker> Events;
    FString Message;
    TSharedPtr<FSitaraMap> OldGlobe;
    bool Rig=false,OnFoot=false,Seat=false,Hud=true,Directed=false;
    int Camera=0,Port=0,CrewLens=0;
    int32 WorkStep=0,WorkView=0;
    double WorkPan=0,WorkPitch=0,WorkZoom=1;
    double Pan=0,Nod=0,Heading=0,Pitch=0,Azimuth=0,Elevation=0,Zoom=1;
    double FlightZoom=1,ServiceAzimuth=0,ServiceTilt=0,ServiceZoom=1;
    ~FSitaraReplay() { si_close(Original); }
    void Markers() {
        TArray<TSharedPtr<FJsonValue>> List;
        if (!SitaraEvents::ReadAll(Original,List)) return;
        for (auto& Value:List) {
            const auto Entry=Value->AsObject();
            const auto Name=Entry->GetStringField(TEXT("kind"));
            if (Name==TEXT("rate-requested") || Name==TEXT("paused") || Name==TEXT("resumed")) continue;
            const auto Time=FCString::Atoi64(*Entry->GetStringField(TEXT("tick")));
            if (!Events.IsEmpty() && Events.Last().Tick==Time) {
                if (Events.Last().Name.Len()+Name.Len()<32) Events.Last().Name+=TEXT(" / ")+Name;
            } else Events.Add(FMarker{Time,Name});
        }
        for (auto& Event:Events) Event.Name=Event.Name.Replace(TEXT("-"),TEXT(" ")).ToUpper();
    }
    int64 Adjacent(int64 Tick,bool Next) const {
        int64 Last=0;
        for (const auto& Marker:Events) {
            if (Next && Marker.Tick>Tick) return Marker.Tick;
            if (!Next && Marker.Tick>=Tick) return Last;
            Last=Marker.Tick;
        }
        return Next?End:Last;
    }
};

double ASitaraMode::ObserverRate() const {
    if (Files || Title) return 0;
    return Replay?(Replay->Playing && !Study?PlaybackRates[Replay->Rate]:0.):State->GetNumberField(TEXT("rate"));
}

void ASitaraMode::SetReplayMouse(bool Enable) {
    auto* PC=GetWorld()->GetFirstPlayerController();
    PC->bShowMouseCursor=Enable;
    if (Enable) PC->SetInputMode(FInputModeGameAndUI().SetHideCursorDuringCapture(false));
    else PC->SetInputMode(FInputModeGameOnly());
}

void ASitaraMode::OpenReplay() {
    if (Replay || !Session) return;
    auto* CursorSession=si_replay_open(Session,si_tick(Session));
    if (!CursorSession) {Feedback=TEXT("Could not open this recording.");return;}
    if (Study) ToggleStudy();
    Files.Reset();
    bMixOpen=false;
    Replay=MakeShared<FSitaraReplay>();
    auto& R=*Replay;
    R.Original=Session;
    R.End=si_tick(Session);
    R.Markers();
    R.Directed=bDirected;
    R.Rig=bShowRig;R.OnFoot=bOnFoot;R.Seat=bInCabin;R.Hud=bShowHud;R.Camera=View;R.Port=Port;R.CrewLens=CrewLens;
    R.Pan=Pan;R.Nod=Nod;R.Heading=Heading;R.Pitch=Pitch;
    R.Azimuth=Azimuth;R.Elevation=Elevation;R.Zoom=Zoom;
    R.FlightZoom=FlightZoom;R.ServiceAzimuth=ServiceAzimuth;R.ServiceTilt=ServiceTilt;R.ServiceZoom=ServiceZoom;
    R.WorkStep=WorkStep;R.WorkView=WorkView;
    R.WorkPan=WorkPan;R.WorkPitch=WorkPitch;R.WorkZoom=WorkZoom;
    R.OldGlobe=MoveTemp(Globe);
    bShowHud=bResetReceiver=true;
    bShowRig=false;
    Session=CursorSession;
    Sync();
    SetReplayMouse(true);
}

void ASitaraMode::CloseReplay() {
    if (!Replay) return;
    if (Study) ToggleStudy();
    auto& R=*Replay;
    si_close(Session);
    Session=R.Original;
    R.Original=nullptr;
    bDirected=R.Directed;
    bShowRig=R.Rig;bOnFoot=R.OnFoot;bInCabin=R.Seat;bShowHud=R.Hud;View=R.Camera;Port=R.Port;CrewLens=R.CrewLens;
    Pan=R.Pan;Nod=R.Nod;Heading=R.Heading;Pitch=R.Pitch;
    Azimuth=R.Azimuth;Elevation=R.Elevation;Zoom=R.Zoom;
    FlightZoom=R.FlightZoom;ServiceAzimuth=R.ServiceAzimuth;ServiceTilt=R.ServiceTilt;ServiceZoom=R.ServiceZoom;
    Globe=MoveTemp(R.OldGlobe);
    // A replay can cross the entire assembly and boarding boundary.
    // Reinstall the parked optics before the next Present() resets a new job.
    WorkStep=R.WorkStep;
    ResetWorkView(R.WorkView);
    WorkPan=R.WorkPan;WorkPitch=R.WorkPitch;WorkZoom=R.WorkZoom;
    bMixOpen=false;
    LastPanelTick=-1;
    EndNotice=0;
    bResetReceiver=true;
    Sync();
    Replay.Reset();
    SetReplayMouse(bRadio || bGuide || bReturnDesk || (bShowHud && AtYard()));
}

void ASitaraMode::SeekReplay(int64 Target,bool bJump) {
    auto& R=*Replay;
    if (bJump) {
        R.Playing=false;
        R.Debt=0;
        R.Message.Reset();
        bResetReceiver=true;
        EndNotice=0;
        LastPanelTick=-1;
    }
    if (si_seek(Session,FMath::Clamp<int64>(Target,0,R.End))!=SI_OK) {
        R.Playing=false;
        R.Message=TEXT("Replay unavailable here. F8 returns to the original flight.");
        return;
    }
    Sync();
    if (!State->GetBoolField(TEXT("boarded"))) {bInCabin=false;CrewLens=Port=0;}
    else bOnFoot=false;
    if (si_tick(Session)==R.End) R.Playing=false;
}

void ASitaraMode::PlayReplay(double Seconds) {
    auto& R=*Replay;
    if (!R.Playing) return;
    R.Debt+=Seconds*20.*PlaybackRates[R.Rate];
    const int64 Steps=FMath::Min<int64>(1200,FMath::FloorToInt64(R.Debt));
    if (Steps>0) {
        R.Debt-=Steps;
        SeekReplay(si_tick(Session)+Steps,false);
    }
}

uint32 ASitaraMode::NextBranchId() const {
    TArray<FString> Names;
    IFileManager::Get().FindFiles(Names,*(FlightFolder()/TEXT("*.sitara")),true,false);
    uint32 Branch=uint32(State->GetNumberField(TEXT("branch")));
    for (const auto& Name:Names) {
        TArray<FString> Fields;
        Name.ParseIntoArray(Fields,TEXT("__"));
        if (Fields.Num()==6 && Fields[3].IsNumeric())
            Branch=FMath::Max(Branch,uint32(FCString::Atoi64(*Fields[3])));
    }
    return Branch+1;
}

void ASitaraMode::ForkReplay() {
    auto& R=*Replay;
    const int Action=R.Prompt;
    R.Prompt=0;
    const uint32 Branch=NextBranchId();
    auto* Child=si_branch(Session,si_tick(Session),Branch);
    if (!Child) {R.Message=TEXT("Could not create a branch. The original is intact.");return;}
    if (Action==2 && si_send(Child,si_tick(Child),uint32(State->GetNumberField(TEXT("sequence")))+1,
            SI_INSTRUCTOR,SI_UPPER,SI_CUTOFF,550)!=SI_OK) {
        si_close(Child);
        R.Message=TEXT("Early cutoff unavailable here. Choose a tick before T+550 s.");
        return;
    }
    if (!WriteRecording(R.Message,R.Original)) {
        si_close(Child);
        return;
    }
    CloseReplay();
    ReplaceFlight(Child);
    UE_LOG(LogTemp,Display,TEXT("SITARA preserved parent and opened branch %u"),Branch);
}

bool ASitaraMode::ReplayInput(APlayerController* PC,float Seconds) {
    const auto Press=[PC](FKey Key){return PC->WasInputKeyJustPressed(Key);};
    if (Press(EKeys::F8)) {
        if (Replay) CloseReplay(); else OpenReplay();
        return true;
    }
    if (!Replay || bMixOpen) return false;
    auto& R=*Replay;
    const int64 Now=si_tick(Session);
    if (Press(EKeys::Gamepad_LeftThumbstick) || Press(EKeys::U)) {CloseReplay();return true;}
    if (R.Prompt) {
        if (Press(EKeys::Escape)||Press(EKeys::BackSpace)||Press(EKeys::Gamepad_FaceButton_Right)) R.Prompt=0;
        else if (Press(EKeys::Enter)||Press(EKeys::Gamepad_FaceButton_Bottom)) ForkReplay();
        return true;
    }
    if (Study) return false;
    if (Press(EKeys::I)||Press(EKeys::Gamepad_Special_Left)) {
        R.Playing=false;
        R.Dragging=false;
        return false;
    }
    if (Press(EKeys::Escape)&&!Globe) {CloseReplay();return true;}
    if (Press(EKeys::Enter)||Press(EKeys::N)||(!Globe&&Press(EKeys::Gamepad_FaceButton_Bottom))) {
        R.Playing=false;
        bShowHud=true;
        R.Prompt=Press(EKeys::N)?2:1;
        R.Message.Reset();
        return true;
    }
    if (Press(EKeys::SpaceBar)||Press(EKeys::Gamepad_Special_Right)) {
        if (Now==R.End) SeekReplay(0,true);
        R.Playing=R.End>0 && !R.Playing;
        R.Debt=0;
        return true;
    }
    const FKey SpeedKeys[]={EKeys::One,EKeys::Two,EKeys::Three,EKeys::Four,EKeys::Five};
    for (int I=0;I<UE_ARRAY_COUNT(SpeedKeys);++I) if (Press(SpeedKeys[I])) {
        R.Rate=I;
        return true;
    }
    if (Press(EKeys::Home) || Press(EKeys::End)) {
        SeekReplay(Press(EKeys::Home)?0:R.End,true);
        return true;
    }
    const bool Previous=Press(EKeys::PageUp)||(!Globe&&Press(EKeys::Gamepad_DPad_Left));
    const bool Next=Press(EKeys::PageDown)||(!Globe&&Press(EKeys::Gamepad_DPad_Right));
    if (Previous || Next) {
        SeekReplay(R.Adjacent(Now,Next),true);
        return true;
    }
    const bool Coarse=PC->IsInputKeyDown(EKeys::LeftShift)||PC->IsInputKeyDown(EKeys::RightShift);
    const int Ticks=int(Press(EKeys::Period))-int(Press(EKeys::Comma));
    const int SecondsStep=int(Press(EKeys::RightBracket))-int(Press(EKeys::LeftBracket));
    if (Ticks || SecondsStep) {
        SeekReplay(Now+Ticks+SecondsStep*(Coarse?200:20),true);
        return true;
    }
    if (!PC->IsInputKeyDown(EKeys::LeftMouseButton)) R.Dragging=false;
    else if (bShowHud && (R.Dragging||Press(EKeys::LeftMouseButton))) {
        float MouseX,MouseY;
        int W,H;
        PC->GetViewportSize(W,H);
        const FStrip Strip(W,H);
        if (W>0 && H>0 && PC->GetMousePosition(MouseX,MouseY) &&
            (R.Dragging || FMath::Abs(MouseY-Strip.Y)<14*Strip.Scale)) {
            R.Dragging=true;
            const auto Fraction=FMath::Clamp((MouseX-Strip.X)/Strip.Width,0.,1.);
            SeekReplay(FMath::RoundToInt64(Fraction*R.End),true);
            return true;
        }
    }
    // Film with the normal camera controls. Issue() and the core both refuse
    // live commands on this handle, including input sent by other panels.
    return false;
}

void ASitaraHUD::DrawReplay(ASitaraMode& Mode) {
    const auto& R=*Mode.Replay;
    const auto& F=Mode.State;
    const FStrip Strip(Canvas->SizeX,Canvas->SizeY);
    const float S=Strip.Scale,W=Canvas->SizeX/S,H=Canvas->SizeY/S;
    const FLinearColor Ink(.003,.01,.02,.978),Paper(.91,.96,1),Dim(.41,.57,.69),Ice(.16,.85,.88),Orange(1,.4,.12);
    auto Box=[&](float X,float Y,float Width,float Height,FLinearColor Colour) {
        DrawRect(Colour,X*S,Y*S,Width*S,Height*S);
    };
    auto Text=[&](float X,float Y,const FString& Value,FLinearColor Colour,float Size=1.f) {
        DrawText(Value,Colour,X*S,Y*S,GEngine->GetMediumFont(),Size*S);
    };
    const int64 Tick=FCString::Atoi64(*F->GetStringField(TEXT("tick")));
    const auto Along=[&](int64 T){return float(26.+T*(W-52.)/FMath::Max<int64>(1,R.End));};
    FString Last=TEXT("START"),Next=TEXT("END");
    for (auto& Mark:R.Events) {
        if (Mark.Tick>Tick) {Next=Mark.Name;break;}
        Last=Mark.Name;
    }
    if (!Mode.Globe) {
        Box(18,18,334,146,Ink);
        Box(18,18,77,3,Ice);
        Text(35,33,TEXT("R E P L A Y     /     ")+F->GetStringField(TEXT("phase")).ToUpper(),Ice,1.1);
        Text(35,62,FString::Printf(TEXT("T%+.2f s      Branch %d"),F->GetNumberField(TEXT("met")),
            int(F->GetNumberField(TEXT("branch")))),Paper,1.12);
        double Height=0,Speed=0,Range=0,RangeRate=0;
        if (!Mode.DetachedReadings(Height,Speed,Range,RangeRate)) {
            Height=F->GetNumberField(TEXT("altitude"));
            Speed=F->GetNumberField(TEXT("speed"));
        }
        Text(35,91,FString::Printf(TEXT("%.3f km      %.1f m/s"),Height*.001,Speed),Paper,1.09);
        Text(35,121,Mode.FlightView()?Mode.FlightLabel():Mode.bInCabin?TEXT("RECONSTRUCTED CABIN"):
            TEXT("Height on sphere   /   Inertial speed"),Dim);
    }
    if (!Mode.SoundCaption.IsEmpty() && !Mode.Globe) {
        float Width,Height;
        GetTextSize(Mode.SoundCaption,Width,Height,GEngine->GetMediumFont(),S);
        const float X=(W-Width/S)*.5f;
        Box(X-10,H-184,Width/S+20,30,Ink);
        Text(X,H-178,Mode.SoundCaption,Paper);
    }
    Box(0,H-146,W,146,FLinearColor(.003,.01,.02));
    Text(26,H-133,R.Playing?TEXT("PLAYING"):TEXT("REPLAY"),Ice,1.06);
    Text(120,H-133,FString::Printf(TEXT("%.2fx"),PlaybackRates[R.Rate]),Orange);
    Text(207,H-133,Moment(Tick)+TEXT("   /   ")+Moment(R.End),Paper,1.08);
    Text(510,H-133,Last,Paper);
    Text(872,H-133,TEXT("Next    ")+Next,Dim,.95);
    Box(26,H-98,W-52,4,FLinearColor(.06,.12,.18));
    Box(26,H-98,Along(Tick)-26,4,Ice);
    for (auto& Mark:R.Events) Box(Along(Mark.Tick),H-102,1.6,12,Dim);
    Box(Along(Tick)-3,H-106,6,20,Orange);
    if (R.Prompt) {
        Text(26,H-75,R.Prompt==2?TEXT("Start a branch with an instructor cutoff at T+550 s?"):
            TEXT("Resume flying from this point on a new branch?"),Orange,1.15);
        Text(26,H-41,TEXT("Enter   Save original and branch        Backspace   Cancel"),Paper,1.08);
    } else {
        const auto Guide=TEXT("Space   Play / pause       PgUp / PgDn   Event       , .   Tick       [ ]   Second       1 - 5   Speed       Home / End   Limits");
        Text(26,H-75,R.Message.IsEmpty()?FString(Guide):R.Message,R.Message.IsEmpty()?Paper:Orange,1.04);
        Text(26,H-42,TEXT("C   Camera      Y   Lens      X   Seat      I   Inspect      L   Map      Enter   Branch      N   Cutoff branch      F8   Back to flight"),Dim);
    }
}

void ASitaraMode::ExerciseReplay() {
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (!PC || !Viewport || !PC->PlayerInput) { FPlatformMisc::RequestExit(false);return; }
    const FKey Keys[]={
        EKeys::Invalid,EKeys::F8,EKeys::Home,EKeys::PageDown,EKeys::PageDown,EKeys::PageDown,
        EKeys::PageDown,EKeys::PageDown,EKeys::X,EKeys::Z,EKeys::C,EKeys::PageDown,
        EKeys::PageDown,EKeys::PageDown,EKeys::Y,EKeys::PageDown,EKeys::Comma,
        EKeys::Period,EKeys::RightBracket,EKeys::LeftBracket,EKeys::I,EKeys::Three,EKeys::I,
        EKeys::SpaceBar,EKeys::SpaceBar,EKeys::L,EKeys::End,EKeys::L,EKeys::F8,
        EKeys::U,EKeys::Enter,EKeys::Home,EKeys::Enter,EKeys::BackSpace,EKeys::PageDown,EKeys::N,
        EKeys::Enter,EKeys::Invalid,EKeys::F5,EKeys::Enter,EKeys::F9,EKeys::Down,EKeys::Enter,
        EKeys::F8,EKeys::PageUp,EKeys::F8,
        EKeys::F8,EKeys::F7,EKeys::Escape,EKeys::F8};
    static_assert(UE_ARRAY_COUNT(Keys)==50);
    constexpr int Frames=16;
    const int I=ProbeFrame/Frames,K=ProbeFrame%Frames;
    if (I>=UE_ARRAY_COUNT(Keys)) {
        UE_LOG(LogTemp,Display,TEXT("SITARA replay complete"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    if (!K && (I==0 || I==37)) {
        if (!I) {Issue(SI_BOARD);Issue(SI_READY);Issue(SI_COUNT);}
        si_advance(Session,178000,0);
        Sync();
    }
    auto Press=[&](FKey Key,int Start) {
        if (!Key.IsValid() || (K!=Start && K!=Start+1)) return;
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Key,
            K==Start?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    };
    Press(Keys[I],2);
    if (I==29) {Press(EKeys::Up,5);Press(EKeys::Up,8);Press(EKeys::Up,11);}
    if (I==44) Press(EKeys::PageUp,7);
    Input(.05f);
    if (Replay && !Study) PlayReplay(.05);
    Present();
    if (K==Frames-3) {
        auto Out=MakeShared<FJsonObject>();
        Out->SetObjectField(TEXT("state"),State);
        Out->SetNumberField(TEXT("camera"),View);
        Out->SetBoolField(TEXT("seat"),bInCabin);
        Out->SetNumberField(TEXT("window"),Port);
        Out->SetNumberField(TEXT("crewLens"),bInCabin?CrewLens:0);
        Out->SetNumberField(TEXT("inspect"),Study?Study->Pose.Mode:0);
        Out->SetBoolField(TEXT("map"),Globe.IsValid());
        Out->SetBoolField(TEXT("menu"),Files.IsValid());
        Out->SetBoolField(TEXT("mix"),bMixOpen);
        Out->SetBoolField(TEXT("cursor"),Replay.IsValid());
        Out->SetBoolField(TEXT("playing"),Replay&&Replay->Playing);
        Out->SetNumberField(TEXT("prompt"),Replay?Replay->Prompt:0);
        Out->SetStringField(TEXT("status"),Replay?Replay->Message:Feedback);
        FString Data;
        auto Writer=TJsonWriterFactory<TCHAR,TCondensedJsonPrintPolicy<TCHAR>>::Create(&Data);
        FJsonSerializer::Serialize(Out,Writer);
        const auto File=FPaths::ProjectSavedDir()/FString::Printf(TEXT("Screenshots/replay-%02d"),I);
        FFileHelper::SaveStringToFile(Data,*(File+TEXT(".json")),FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
        FScreenshotRequest::RequestScreenshot(File+TEXT(".png"),false,false);
        UE_LOG(LogTemp,Display,TEXT("SITARA replay=%d %lld"),I,static_cast<long long>(si_tick(Session)));
    }
    ++ProbeFrame;
}
