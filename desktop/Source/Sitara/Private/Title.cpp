#include "SitaraMode.h"
#include "SitaraCamera.h"
#include "PhaseStart.h"
#include "CheckpointLibrary.h"
#include "FlightEvents.h"
#include "Study.h"
#include "Camera/CameraTypes.h"
#include "Camera/PlayerCameraManager.h"
#include "CanvasItem.h"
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
#include "Styling/CoreStyle.h"
#include "UnrealClient.h"
#include "sitara/api.h"

ASitaraCamera::ASitaraCamera(const FObjectInitializer& Init)
    : Super(Init.SetDefaultSubobjectClass<USitaraOptics>(TEXT("CameraComponent"))) {}

void USitaraOptics::GetCameraView(float DeltaSeconds,FMinimalViewInfo& Result) {
    Super::GetCameraView(DeltaSeconds,Result);
    Result.OffCenterProjectionOffset=Shift;
    if (CloseLensCm>0.f) Result.PerspectiveNearClipPlane=CloseLensCm;
}

namespace {
enum class EChoice { Begin, Inspect, Resume, Info, Motion, Walk, Phases, Prepare, Start, Back, Points, Restore, None };
struct FOption {
    EChoice Id;
    float X,Y,W,H;
    FString Label;
};
struct FPage {
    float S,W,H,X,Y;
    TArray<FOption,TInlineAllocator<9>> Buttons;
    FPage(int Width,int Height,bool Resume,bool Moving,bool About,bool Phases,bool Preparing,bool Loading,
          bool History,const TArray<SitaraCheckpoints::FPoint>& Saved) {
        S=FMath::Max(.1f,FMath::Min(Width/1190.f,Height/720.f));
        W=Width/S;H=Height/S;
        X=W*.085f;Y=H*.49f;
        if (Phases || Loading || History) {
            if (!Loading && History) {
                for(int I=0;I<Saved.Num();++I)
                    Buttons.Add({EChoice::Restore,X,Y-132+I*55.f,339,50,Saved[I].Label()});
            }
            else if (!Loading) {
                const int First=Preparing?SI_START_ASSEMBLY:SI_START_ORBIT;
                const int Last=Preparing?SI_START_LOADING:SI_START_ESCAPE;
                for(int Id=First;Id<=Last;++Id) {
                    si_start_info Card{};
                    if (si_describe_start(Id,&Card)!=SI_OK) break;
                    Buttons.Add({EChoice::Start,X,Y-140+(Id-First)*45.f,339,41,UTF8_TO_TCHAR(Card.name)});
                }
            }
            Buttons.Add({EChoice::Back,X,Y+234,161,45,Loading?TEXT("Cancel"):TEXT("Back")});
            return;
        }
        if (About) {
            Buttons.Add({EChoice::Info,X,Y+165,184,51,TEXT("Back to mission")});
            return;
        }
        Buttons.Add({EChoice::Begin,X,Y+91,190,51,TEXT("Begin mission")});
        Buttons.Add({EChoice::Inspect,X+204,Y+91,183,51,TEXT("Explore vehicle")});
        if (Resume) Buttons.Add({EChoice::Resume,X,Y+156,190,45,TEXT("Resume")});
        Buttons.Add({EChoice::Phases,X+(Resume?204.f:0.f),Y+156,183,45,TEXT("Choose phase")});
        Buttons.Add({EChoice::Prepare,X+(Resume?408.f:204.f),Y+156,183,45,TEXT("Prepare launch")});
        Buttons.Add({EChoice::Info,W-223,H-76,172,46,TEXT("About this flight")});
        Buttons.Add({EChoice::Motion,46,H-76,163,46,Moving?TEXT("Stop motion"):TEXT("Start motion")});
        if (!Saved.IsEmpty()) Buttons.Add({EChoice::Points,W-223,35,172,46,TEXT("Checkpoints")});
    }
    int Index(EChoice Id) const {
        return Buttons.IndexOfByPredicate([Id](const FOption& B){return B.Id==Id;});
    }
    int Hit(float MX,float MY) const {
        return Buttons.IndexOfByPredicate([this,MX,MY](const FOption& B){
            return MX/S>=B.X && MX/S<B.X+B.W && MY/S>=B.Y && MY/S<B.Y+B.H;
        });
    }
};
}

struct FSitaraTitle {
    bool Suspended=false,Resume=false,About=false,ShowHud=true,Rig=false;
    bool Phases=false,Preparing=false,History=false;
    TArray<SitaraCheckpoints::FPoint> Saved;
    TUniquePtr<FPhaseStart> Loading;
    EChoice Confirm=EChoice::None;
    double Elapsed=0.,Reveal=0.;
    FVector2D Pointer=FVector2D(-1,-1);
    int Choice=0;
    FString Error;
};

bool ASitaraMode::StartingPhase() const {
    return Title && Title->Loading.IsValid();
}

void ASitaraMode::ReportStart(FJsonObject& Out) const {
    Out.SetBoolField(TEXT("title"),Title.IsValid());
    Out.SetNumberField(TEXT("choice"),Title?Title->Choice:-1);
    Out.SetBoolField(TEXT("preparing"),Title && Title->Preparing);
    Out.SetBoolField(TEXT("confirm"),Title && Title->Confirm!=EChoice::None);
    Out.SetStringField(TEXT("titleError"),Title?Title->Error:FString());
    if (Title && Title->History && Title->Saved.IsValidIndex(Title->Choice)) {
        const auto& Row=Title->Saved[Title->Choice];
        Out.SetStringField(TEXT("checkpoint"),Row.Label());
        Out.SetNumberField(TEXT("rangeTick"),Row.Tick);
    }
}

void ASitaraMode::OpenTitle(bool Suspended) {
    if (Study) ToggleStudy();
    Title=MakeShared<FSitaraTitle>();
    auto& T=*Title;
    T.Suspended=Suspended;
    T.Rig=bShowRig;
    T.ShowHud=bShowHud;
    bShowRig=false;
    bShowHud=true;
    bMixOpen=false;
    TArray<FString> Names;
    IFileManager::Get().FindFiles(Names,*(FlightFolder()/TEXT("*.sitara")),true,false);
    T.Resume=Suspended||!Names.IsEmpty();
    CheckWrites(true);
    T.Saved=SitaraCheckpoints::List(FlightFolder());
    if (T.Saved.Num()>6) T.Saved.SetNum(6);
    if (Suspended) T.Choice=2;
    auto* PC=GetWorld()->GetFirstPlayerController();
    PC->bShowMouseCursor=true;
    PC->SetInputMode(FInputModeGameAndUI().SetHideCursorDuringCapture(false));
    if (PC->PlayerCameraManager) PC->PlayerCameraManager->SetGameCameraCutThisFrame();
    bResetReceiver=true;
}

void ASitaraMode::ShowCheckpoints() {
    auto& T=*Title;
    T.History=true;
    T.Choice=0;
    T.Confirm=EChoice::None;
    T.Error.Reset();
}

void ASitaraMode::CloseTitle() {
    auto* PC=GetWorld()->GetFirstPlayerController();
    SetReplayMouse(bRadio || bGuide || bReturnDesk || AtYard());
    if (PC->PlayerCameraManager) PC->PlayerCameraManager->SetGameCameraCutThisFrame();
    CastChecked<USitaraOptics>(Camera->GetCameraComponent())->Shift=FVector2D::ZeroVector;
    Title.Reset();
    bResetReceiver=true;
}

void ASitaraMode::TitleInput(double Seconds) {
    auto& T=*Title;
    T.Reveal+=Seconds;
    if (!bSteady) T.Elapsed+=Seconds;
    auto* PC=GetWorld()->GetFirstPlayerController();
    const auto Press=[PC](const FKey& K){return PC->WasInputKeyJustPressed(K);};
    int W=0,H=0;
    PC->GetViewportSize(W,H);
    if (!W||!H) return;
    FPage Page(W,H,T.Resume,!bSteady,T.About,T.Phases,T.Preparing,T.Loading.IsValid(),T.History,T.Saved);
    int Next=T.Choice;
    // GetMousePosition can report the OS pointer even on an offscreen
    // viewport with input disabled. Automated controller runs have no mouse.
    auto* Viewport=GetWorld()->GetGameViewport();
    const bool PointerEnabled=!Demo && !bTitleProof && Viewport && !Viewport->IgnoreInput();
    const bool Click=PointerEnabled && Press(EKeys::LeftMouseButton);
    float MX,MY;
    if (PointerEnabled && PC->GetMousePosition(MX,MY)) {
        const FVector2D Position(MX,MY);
        // The cursor's initial position does not change keyboard focus.
        const bool Moved=T.Pointer.X>=0 && T.Pointer!=Position;
        T.Pointer=Position;
        if (Click || Moved) {
            const int Hit=Page.Hit(MX,MY);
            if (Hit!=INDEX_NONE) Next=Hit;
            else if (Click) return;
        }
    } else if (Click) return;
    const bool Accept=Click||Press(EKeys::Enter)||Press(EKeys::Gamepad_FaceButton_Bottom);
    const bool Back=Press(EKeys::Escape)||Press(EKeys::BackSpace)||Press(EKeys::Gamepad_FaceButton_Right);
    if (T.Loading) {
        if (Back || Click) {
            T.Loading.Reset();
            T.Error=TEXT("Loading cancelled. Your flight is unchanged.");
            return;
        }
        if (!T.Loading->Done()) return;
        si_session* Ready=T.Loading->Take(T.Error);
        T.Loading.Reset();
        if (!Ready) return;
        ReplaceFlight(Ready);
        CloseTitle();
        return;
    }
    if (Back || (Accept && Page.Buttons[Next].Id==EChoice::Back)) {
        if (T.History) { T.History=false;T.Choice=T.Suspended?2:0; }
        if (T.Phases) { T.Phases=false; T.Preparing=false; T.Choice=T.Suspended?2:0; }
        if (T.About) {T.About=false;T.Choice=T.Suspended?2:0;}
        T.Error.Reset();T.Confirm=EChoice::None;
        return;
    }
    if (Press(EKeys::Left)||Press(EKeys::Up)||Press(EKeys::Gamepad_DPad_Left)||Press(EKeys::Gamepad_DPad_Up))
        Next=(Next+Page.Buttons.Num()-1)%Page.Buttons.Num();
    if (Press(EKeys::Right)||Press(EKeys::Down)||Press(EKeys::Tab)||Press(EKeys::Gamepad_DPad_Right)||Press(EKeys::Gamepad_DPad_Down))
        Next=(Next+1)%Page.Buttons.Num();
    if (T.Phases || T.History) {
        const FKey Keys[]={EKeys::One,EKeys::Two,EKeys::Three,EKeys::Four,EKeys::Five,EKeys::Six,EKeys::Seven,EKeys::Eight};
        static_assert(UE_ARRAY_COUNT(Keys)==SI_START_ESCAPE);
        for (int I=0;I<SI_START_ESCAPE && I<Page.Buttons.Num()-1;++I) if (Press(Keys[I])) Next=I;
    }
    if (T.Choice!=Next) {
        T.Choice=Next;
        T.Confirm=EChoice::None;
        T.Error.Reset();
    }
    if (T.History) {
        if (!Accept || !T.Saved.IsValidIndex(Next)) return;
        if (T.Suspended && T.Confirm!=EChoice::Restore) {
            T.Confirm=EChoice::Restore;
            T.Error=TEXT("Select again to replace the current flight. Esc cancels.");
            return;
        }
        si_loader* Job=nullptr;
        if (!T.Saved[Next].Prepare(Job,T.Error)) return;
        T.Loading=MakeUnique<FPhaseStart>(Job,0);
        T.Confirm=EChoice::None;
        T.Error.Reset();
        return;
    }
    if (T.Phases) {
        if (!Accept || Page.Buttons[Next].Id!=EChoice::Start) return;
        if (T.Suspended && T.Confirm!=EChoice::Start) {
            T.Confirm=EChoice::Start;
            T.Error=TEXT("Choose again to replace the suspended flight. Esc cancels.");
            return;
        }
        si_loader* Job=nullptr;
        const int Source=Next+(T.Preparing?SI_START_ASSEMBLY:SI_START_ORBIT);
        const int Code=si_prepare_start(Source,&Job);
        if (Code!=SI_OK) { T.Error=UTF8_TO_TCHAR(si_message(Code));return; }
        T.Loading=MakeUnique<FPhaseStart>(Job,Source);
        T.Confirm=EChoice::None;
        T.Error.Reset();
        return;
    }
    EChoice Action=EChoice::None;
    if (Accept) Action=Page.Buttons[Next].Id;
    else if (Press(EKeys::SpaceBar)||Press(EKeys::Gamepad_Special_Right)) Action=EChoice::Motion;
    else if (Press(EKeys::F1)) Action=EChoice::Info;
    else if (!T.About) {
        if (Press(EKeys::I)||Press(EKeys::Gamepad_Special_Left)) Action=EChoice::Inspect;
        if (Press(EKeys::V)) Action=EChoice::Walk;
        if (Press(EKeys::P)) Action=EChoice::Phases;
        if (Press(EKeys::A)) Action=EChoice::Prepare;
        if (Press(EKeys::J)) Action=EChoice::Points;
        if (T.Resume && Press(EKeys::R)) Action=EChoice::Resume;
    }
    if (Action==EChoice::None) return;
    if (Action==EChoice::Motion) {bSteady=!bSteady;return;}
    if (Action==EChoice::Info) {
        T.About=!T.About;T.Choice=0;T.Confirm=EChoice::None;T.Error.Reset();
        return;
    }
    if (Action==EChoice::Points) {ShowCheckpoints();return;}
    if (Action==EChoice::Phases || Action==EChoice::Prepare) {
        T.Preparing=Action==EChoice::Prepare;
        T.Phases=true;T.Choice=0;T.Confirm=EChoice::None;T.Error.Reset();
        return;
    }
    if (Action==EChoice::Resume) {
        if (T.Suspended) {bShowHud=T.ShowHud;bShowRig=T.Rig;}
        else {
            si_loader* Job=nullptr;
            if (!PrepareLatest(Job,T.Error)) return;
            T.Loading=MakeUnique<FPhaseStart>(Job,0);
            return;
        }
        CloseTitle();
        return;
    }
    if (T.Suspended && Action!=EChoice::Inspect) {
        if (T.Confirm!=Action) {
            T.Confirm=Action;
            T.Error=Action==EChoice::Walk?TEXT("V again replaces the suspended flight. Esc cancels."):
                TEXT("Select again to replace the suspended flight. Esc cancels.");
            return;
        }
        if (!FreshMission(T.Error)) return;
    }
    CloseTitle();
    if (Action==EChoice::Inspect) {
        Globe.Reset();
        ToggleStudy();
    }
    if (Action==EChoice::Walk) bOnFoot=true;
}

void ASitaraMode::TitleCamera(const FQuat& SiteInv,const FVector& Center,FVector& Eye,FVector& Aim,FVector& Horizon,double& Fov) {
    // Orbit the opening camera, keeping the frozen epoch, cloud displacement
    // and solar vector of this session. Apply the same optics in cameras.ts.
    const double Lon=FMath::DegreesToRadians(94.)+FMath::Sin(Title->Elapsed*.018)*.12+State->GetNumberField(TEXT("rotation"));
    const double Lat=FMath::DegreesToRadians(14.);
    const FVector Axis(FMath::Cos(Lat)*FMath::Cos(Lon),FMath::Cos(Lat)*FMath::Sin(Lon),FMath::Sin(Lat));
    const FVector East(-FMath::Sin(Lon),FMath::Cos(Lon),0.);
    const FVector North=Axis.Cross(East);
    const auto Local=[&](const FVector& Inertial) {
        const auto Point=SiteInv.RotateVector(Inertial);
        return FVector(Point.Y,Point.X,Point.Z);
    };
    int W=0,H=0;
    GetWorld()->GetFirstPlayerController()->GetViewportSize(W,H);
    const double Aspect=W&&H?double(W)/H:16./9.;
    const double Focal=.5/FMath::Tan(FMath::DegreesToRadians(18.));
    const double Distance=FMath::Sqrt(1.+FMath::Square(Focal/FMath::Min(.354*Aspect,.684)));
    Eye=Center+Local(Axis)*(Distance*State->GetNumberField(TEXT("radius"))*100.);
    Aim=Center;
    Horizon=Local(North*FMath::Cos(.22)-East*FMath::Sin(.22));
    Fov=2.*FMath::RadiansToDegrees(FMath::Atan(.5*Aspect/Focal));
    CastChecked<USitaraOptics>(Camera->GetCameraComponent())->Shift=FVector2D(-.554,.06);
}

void ASitaraHUD::DrawTitle(ASitaraMode& Mode) {
    const auto& T=*Mode.Title;
    FPage Page(Canvas->SizeX,Canvas->SizeY,T.Resume,!Mode.bSteady,T.About,T.Phases,T.Preparing,T.Loading.IsValid(),T.History,T.Saved);
    const float S=Page.S,W=Page.W,H=Page.H,X=Page.X,Y=Page.Y;
    const auto Paper=FLinearColor(.92,.949,.97),Mist=FLinearColor(.57,.705,.8),
        Gold=FLinearColor(1.,.394,.12),Ink=FLinearColor(.004,.009,.016);
    auto Box=[&](float L,float Top,float Width,float Height,FLinearColor C) {
        DrawRect(C,L*S,Top*S,Width*S,Height*S);
    };
    auto Line=[&](float L,float Top,float R,float B,float Weight,FLinearColor C){
        DrawLine(L*S,Top*S,R*S,B*S,C,Weight*S);
    };
    auto Text=[&](float L,float Top,const FString& Content,FLinearColor C,float Size,
                  int Spacing=0,bool Bold=false,bool Center=false){
        auto Font=FCoreStyle::GetDefaultFontStyle(Bold?TEXT("Bold"):TEXT("Regular"),FMath::RoundToFloat(Size*.75f*S));
        FCanvasTextItem Item(FVector2D(FMath::RoundToFloat(L*S),FMath::RoundToFloat(Top*S)),
            FText::FromString(Content),GEngine->GetMediumFont(),C);
        Item.SlateFontInfo=Font;
        Item.HorizSpacingAdjust=Spacing*.001f*Size*S;
        Item.bCentreX=Center;
        Item.bCentreY=true;
        Canvas->DrawItem(Item);
    };
    // A low gradient, leaving the photographed night lights at full intensity.
    for (int K=0;K<104;++K) {
        const float At=K/104.f;
        Box(W*At*.56,0,W*.56/104+.01,H,FLinearColor(.004,.01,.02,.75*(1.-At)*(1.-At)));
    }
    // Keep the footer legible when the sunlit limb passes underneath.
    for (int K=0;K<74;++K) {
        const float At=K/74.f;
        Box(0,H-150+K*150.f/74,W,150.f/74+.01,FLinearColor(.002,.006,.012,.86*FMath::SmoothStep(0.f,.82f,At)));
    }
    const float Left=65,Top=57;
    auto Point=[&](float T0){
        const float A=20*FMath::Cos(T0),B=7.65*FMath::Sin(T0);
        return FVector2D(Left+.72*A+.694*B,Top-.694*A+.72*B);
    };
    for (int K=0;K<60;K++) {
        auto A=Point(K*UE_TWO_PI/60),B=Point((K+1)*UE_TWO_PI/60);
        Line(A.X,A.Y,B.X,B.Y,1.8,Gold);
    }
    for (int I=-14;I<=14;++I) {
        const float Half=.45+12*FMath::Pow(1.-FMath::Abs(I/14.f),3);
        Box(Left-Half,Top+I-.5,Half*2,1.03,Paper);
    }
    for (int I=-3;I<=3;I++) {
        float Half=FMath::Sqrt(11.f-I*I);
        Box(Left+13-Half,Top-13+I,Half*2,1,Paper);
    }
    Text(101,58,TEXT("INDIA    /    HUMAN SPACEFLIGHT"),Mist,12,145,true);
    if (T.Loading || T.Phases || T.History) {
        const auto Cool=FLinearColor(.29,.86,.74);
        const float CardX=X+384;
        Box(X-31,Y-246,1032,543,FLinearColor(.003,.01,.019,.94));
        Box(X-31,Y-246,96,3,Gold);
        if (T.Loading) {
            si_start_info Card{};
            const bool Named=si_describe_start(T.Loading->Source,&Card)==SI_OK;
            Text(X,Y-188,Named?FString(UTF8_TO_TCHAR(Card.name)):FString(TEXT("Your recording")),Paper,35);
            Text(X,Y-80,TEXT("Simulating the flight from the first command"),Mist,21);
            const float Progress=T.Loading->Fraction();
            Text(X,Y-12,FString::Printf(TEXT("%d%%"),FMath::FloorToInt(100*Progress)),Cool,32);
            Box(X,Y+30,917,5,FLinearColor(.033,.069,.10));
            Box(X,Y+30,917*Progress,5,Cool);
            Text(X,Y+85,TEXT("You can cancel without changing your current flight or recordings."),Mist,17);
        } else if (T.History) {
            Text(X,Y-192,TEXT("Automatic checkpoints"),Paper,34);
            Text(CardX,Y-191,TEXT("GAGANYAAN     /     LOCAL RECORDINGS"),Mist,13,120,true);
            Line(X+359,Y-137,X+359,Y+211,1,FLinearColor(.072,.107,.14));
            if(T.Saved.IsValidIndex(T.Choice)) {
                const auto& SavedFlight=T.Saved[T.Choice];
                Text(CardX,Y-107,SavedFlight.Before.IsEmpty()?TEXT("CONTINUE FLIGHT"):TEXT("BEFORE TRANSITION"),
                    SavedFlight.Before.IsEmpty()?Cool:Gold,14,90,true);
                Text(CardX,Y-57,SavedFlight.Time(),Paper,32);
                Text(CardX,Y-15,TEXT("Range time   /   ")+SavedFlight.Phase,Mist,18);
                Text(CardX,Y+42,SavedFlight.When,Paper,19);
                Text(CardX,Y+77,FString::Printf(TEXT("Run %u      /      Branch %u"),SavedFlight.Run,SavedFlight.Branch),Mist,17);
                Text(CardX,Y+148,TEXT("Manual recordings stay in the flight menu."),Cool,17);
            } else Text(CardX,Y-80,T.Saved.IsEmpty()?TEXT("No checkpoints for this model yet."):
                            TEXT("Return to the opening screen"),Mist,20);
            if (!T.Error.IsEmpty()) Text(CardX,Y+252,T.Error,Gold,16,0,true);
            else Text(CardX,Y+252,TEXT("Arrows    Choose      Enter    Load      Esc    Back"),Mist,16);
        } else {
            Text(X,Y-192,T.Preparing?TEXT("Prepare launch"):TEXT("Choose a phase"),Paper,36);
            Text(CardX,Y-191,TEXT("GAGANYAAN     /     CREWED REHEARSAL"),Mist,13,127,true);
            Line(X+359,Y-137,X+359,Y+211,1,FLinearColor(.072,.107,.14));
            si_start_info Card{};
            const int Source=T.Choice+(T.Preparing?SI_START_ASSEMBLY:SI_START_ORBIT);
            if (T.Choice<Page.Buttons.Num()-1 && si_describe_start(Source,&Card)==SI_OK) {
                const FString Role=Card.role==SI_ENGINEER?TEXT("VEHICLE ENGINEER"):
                    Card.role==SI_RECOVERY?TEXT("RECOVERY TEAM"):TEXT("FLIGHT CREW");
                const FString Track=T.Preparing?TEXT("GROUND OPERATIONS"):Source==SI_START_ESCAPE?
                    TEXT("PAD EXERCISE"):Card.practice?TEXT("EARLY EXERCISE"):TEXT("NOMINAL");
                Text(CardX,Y-110,Track+TEXT("      /      ")+Role,Card.practice?Gold:Cool,14,90,true);
                Text(CardX,Y-57,UTF8_TO_TCHAR(Card.name),Paper,30);
                Text(CardX,Y-5,T.Preparing?FString(TEXT("Before countdown")):FString(Card.mission_ticks<0?TEXT("T"):TEXT("T+"))+SitaraEvents::Moment(Card.mission_ticks),Mist,19);
                Text(CardX,Y+46,UTF8_TO_TCHAR(Card.prior),Paper,19);
                Text(CardX,Y+79,UTF8_TO_TCHAR(Card.condition),Paper,19);
                Text(CardX,Y+142,UTF8_TO_TCHAR(Card.next),Cool,18);
            } else Text(CardX,Y-77,TEXT("Return to the opening screen"),Mist,22);
            if (!T.Error.IsEmpty()) Text(CardX,Y+252,T.Error,Gold,16,0,true);
            else Text(CardX,Y+252,T.Preparing?TEXT("1 to 3    Choose      Enter    Start      Esc    Back"):TEXT("1 to 8    Choose      Enter    Start      Esc    Back"),Mist,16);
        }
    } else if (T.About) {
        Box(X-31,Y-217,615,459,FLinearColor(.003,.01,.019,.95));
        Text(X,Y-171,TEXT("Gaganyaan"),Paper,40);
        Text(X,Y-121,TEXT("An independent, three-person rehearsal at Sriharikota."),Paper,18);
        Text(X,Y-91,TEXT("Hardware, flight and environmental conditions are reconstructed."),Mist,16);
        Text(X,Y-43,TEXT("V     Walk the pad                 I     Inspect the stack"),Paper,17);
        Text(X,Y-11,TEXT("Enter     Board, confirm readiness and start the countdown"),Paper,17);
        Text(X,Y+21,TEXT("H     Hold            Space     Pause            U     Flight menu"),Paper,17);
        Text(X,Y+76,TEXT("Earth imagery by NASA Earth Observatory, Reto Stöckli,"),Mist,15);
        Text(X,Y+98,TEXT("Robert Simmon and the Black Marble team."),Mist,15);
        Text(X,Y+120,TEXT("Contains modified Copernicus Sentinel data 2026."),Mist,15);
    } else {
        Text(X,Y-131,TEXT("01"),Gold,12,80,true);
        Text(X+34,Y-131,TEXT("GAGANYAAN"),Mist,12,125,true);
        Line(X+142,Y-131,X+170,Y-131,1,Mist);
        Text(X+184,Y-131,TEXT("CREWED REHEARSAL"),Mist,12,125,true);
        FLinearColor Mark=Paper;
        Mark.A=Mode.bSteady?1.:FMath::SmoothStep(.12,.88,T.Reveal);
        Text(X-5,Y-63,Mode.ProductName,Mark,98,147);
        Text(X,Y+34,TEXT("From Sriharikota to low Earth orbit."),Paper,21);
        const float Info=Y+225;
        if (!T.Error.IsEmpty()) Text(X,Info,T.Error,Gold,15,0,true);
        else if (T.Suspended) Text(X,Info,TEXT("Current flight suspended"),Mist,15);
        else if (T.Resume) Text(X,Info,TEXT("R    Resume your most recent recording"),Mist,15);
        Text(240,H-53,TEXT("Arrows   Choose     Enter   Select     V   Walk     P   Phases     A   Prepare launch"),Mist,14);
    }
    for (int I=0;I<Page.Buttons.Num();++I) {
        const auto& B=Page.Buttons[I];
        const bool Selected=T.Loading || T.Choice==I;
        const bool Begin=B.Id==EChoice::Begin;
        const bool Foot=B.Id==EChoice::Motion || (B.Id==EChoice::Info && !T.About);
        const bool Toggle=B.Id==EChoice::Motion;
        if (Selected) Box(B.X,B.Y,B.W,B.H,Gold);
        else if (Begin || B.Id==EChoice::Resume || B.Id==EChoice::Phases || B.Id==EChoice::Prepare ||
                 B.Id==EChoice::Start || B.Id==EChoice::Back || B.Id==EChoice::Points || B.Id==EChoice::Restore) Box(B.X,B.Y,B.W,B.H,FLinearColor(.018,.041,.068));
        const auto Tint=Selected?Ink:Paper;
        const float Mid=B.Y+B.H*.5;
        if (B.Id==EChoice::Start || B.Id==EChoice::Restore) {
            Text(B.X+18,Mid,FString::Printf(TEXT("%02d"),I+1),Selected?Tint:Mist,14);
            if (B.Id==EChoice::Restore) {
                Text(B.X+57,Mid-9,B.Label,Tint,16,0,Selected);
                Text(B.X+57,Mid+10,T.Saved[I].Time(),Selected?Tint:Mist,14);
            } else Text(B.X+61,Mid,B.Label,Tint,18,0,Selected);
        } else Text(B.X+B.W*.5+(Begin?-17:Toggle?10:0),Mid,B.Label,Tint,Foot?15:17,0,true,true);
        if (Begin) {
            const float R=B.X+B.W-23;
            Line(R-17,Mid,R,Mid,2,Tint);
            Line(R-7,Mid-7,R,Mid,2,Tint);
            Line(R-7,Mid+7,R,Mid,2,Tint);
        }
        if (Toggle) {
            if (!Mode.bSteady) {
                Box(B.X+14,Mid-6,3,12,Tint);
                Box(B.X+20,Mid-6,3,12,Tint);
            } else {
                Line(B.X+14,Mid-6,B.X+21,Mid,2,Tint);
                Line(B.X+14,Mid+6,B.X+21,Mid,2,Tint);
            }
        }
    }
}

void ASitaraMode::ExerciseTitle() {
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (!PC || !Viewport || !PC->PlayerInput) {FPlatformMisc::RequestExit(false);return;}
    const FKey Keys[]={
        EKeys::Invalid,EKeys::Invalid,EKeys::SpaceBar,EKeys::Invalid,
        EKeys::F1,EKeys::Escape,EKeys::Gamepad_DPad_Right,EKeys::Gamepad_FaceButton_Bottom,
        EKeys::Three,EKeys::I,EKeys::U,EKeys::Home,EKeys::Left,EKeys::Left,
        EKeys::Enter,EKeys::Escape,EKeys::R,EKeys::Enter,EKeys::Enter,EKeys::Enter,
        EKeys::H,EKeys::SpaceBar,EKeys::F5,EKeys::Enter,EKeys::U,EKeys::Home,
        EKeys::Enter,EKeys::Invalid,EKeys::R,EKeys::Invalid,EKeys::V,
        EKeys::Invalid,EKeys::Enter,
        EKeys::U,EKeys::Home,EKeys::P,EKeys::Down,EKeys::Enter,EKeys::Enter,
        EKeys::Escape,EKeys::Escape,EKeys::R,
        EKeys::Invalid,EKeys::P,EKeys::One,EKeys::Enter,
        EKeys::Invalid,EKeys::P,EKeys::Two,EKeys::Enter,
        EKeys::Invalid,EKeys::P,EKeys::Three,EKeys::Enter,
        EKeys::Invalid,EKeys::P,EKeys::Four,EKeys::Gamepad_FaceButton_Bottom,
        EKeys::Invalid,EKeys::P,EKeys::Five,EKeys::Enter,
        EKeys::Invalid,EKeys::P,EKeys::Six,EKeys::Enter,
        EKeys::Invalid,EKeys::P,EKeys::Seven,EKeys::Enter,
        EKeys::Invalid,EKeys::Enter,EKeys::Enter,EKeys::Enter,EKeys::Enter,EKeys::Invalid,
        EKeys::Invalid,EKeys::J,EKeys::Gamepad_DPad_Down,EKeys::Gamepad_FaceButton_Bottom,
        EKeys::U,EKeys::J,EKeys::Enter,EKeys::Enter,EKeys::F9,EKeys::Enter,
        EKeys::Invalid,EKeys::J,EKeys::Enter,EKeys::Down,EKeys::Enter};
    static_assert(UE_ARRAY_COUNT(Keys)==91);
    constexpr int Frames=21;
    const int I=ProbeFrame/Frames,K=ProbeFrame%Frames;
    if (I>=UE_ARRAY_COUNT(Keys)) {
        UE_LOG(LogTemp,Display,TEXT("SITARA title complete"));
        FPlatformMisc::RequestExit(false);return;
    }
    if (!K && I==86) {
        // Only the throwaway test library receives fault fixtures. Leave
        // both for the independent post-run audit of partial writes.
        if (TestLibrary.IsEmpty()) {FPlatformMisc::RequestExit(false);return;}
        CheckWrites(true);
        const auto Folder=FlightFolder()/TEXT("Checkpoints")/UTF8_TO_TCHAR(si_checksum());
        const auto Bad=Folder/FString::Printf(TEXT("%019lld__live__ascent__1210__2__1__%s"),
            static_cast<long long>(FDateTime::UtcNow().GetTicks()),
            *FGuid::NewGuid().ToString(EGuidFormats::Digits));
        for(const auto* Extension:{TEXT(".pending"),TEXT(".sitara")})
            if (!FFileHelper::SaveStringToFile(TEXT("SITARA-1 partial"),*(Bad+Extension),
                    FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM)) {
                FPlatformMisc::RequestExit(false);return;
            }
    }
    if (!K && (I==27||I==29||I==31||(I>=42&&I<=70&&(I-42)%4==0)||I==76||I==86)) {
        FString Error;
        if (!FreshMission(Error)) {FPlatformMisc::RequestExit(false);return;}
        OpenTitle(false);
    }
    if (Keys[I].IsValid() && (K==2||K==3)) {
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Keys[I],
            K==2?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    }
    if (Title) TitleInput(I==1||I==3?.95:.06);
    else Input(.05);
    if (I==19 && K==9) {si_advance(Session,400,0);Sync();}
    if (I==20 && K==9) {si_advance(Session,1000,0);Sync();}
    if ((I==74 || I==75) && K==9) {
        si_advance(Session,I==74?1199:1210,SI_STOP_RATE);
        Preserve();
        Sync();
    }
    Present();
    // Let the loader finish before measuring the live flight. I=38
    // deliberately interrupts a day-three load by pressing Escape.
    if (K==9 && Title && Title->Loading && I!=38) return;
    if (K==Frames-3) {
        auto Out=MakeShared<FJsonObject>();
        Out->SetObjectField(TEXT("state"),State);
        Out->SetStringField(TEXT("product"),ProductName);
        Out->SetBoolField(TEXT("title"),Title.IsValid());
        Out->SetBoolField(TEXT("steady"),bSteady);
        Out->SetBoolField(TEXT("walk"),bOnFoot);
        Out->SetBoolField(TEXT("menu"),Files.IsValid());
        Out->SetNumberField(TEXT("inspect"),Study?Study->Pose.Mode:0);
        if (Title) {
            Out->SetBoolField(TEXT("suspended"),Title->Suspended);
            Out->SetBoolField(TEXT("resume"),Title->Resume);
            Out->SetBoolField(TEXT("about"),Title->About);
            Out->SetBoolField(TEXT("phases"),Title->Phases);
            Out->SetBoolField(TEXT("preparing"),Title->Preparing);
            Out->SetBoolField(TEXT("library"),Title->History);
            Out->SetNumberField(TEXT("records"),Title->Saved.Num());
            Out->SetBoolField(TEXT("loading"),Title->Loading.IsValid());
            Out->SetNumberField(TEXT("elapsed"),Title->Elapsed);
            Out->SetNumberField(TEXT("choice"),Title->Choice);
            Out->SetStringField(TEXT("error"),Title->Error);
        }
        if (I>=42 && !Title) {
            TArray<TSharedPtr<FJsonValue>> Events;
            if (!SitaraEvents::ReadAll(Session,Events)) { FPlatformMisc::RequestExit(false);return; }
            Out->SetArrayField(TEXT("events"),Events);
        }
        FString Data;
        auto Writer=TJsonWriterFactory<TCHAR,TCondensedJsonPrintPolicy<TCHAR>>::Create(&Data);
        FJsonSerializer::Serialize(Out,Writer);
        const auto File=FPaths::ProjectSavedDir()/FString::Printf(TEXT("Screenshots/title-%02d"),I);
        FFileHelper::SaveStringToFile(Data,*(File+TEXT(".json")),FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
        FScreenshotRequest::RequestScreenshot(File+TEXT(".png"),false,false);
        UE_LOG(LogTemp,Display,TEXT("SITARA title=%d tick=%lld home=%d"),I,static_cast<long long>(si_tick(Session)),int(Title.IsValid()));
    }
    ++ProbeFrame;
}

// Start through the player's phase picker. The two Return presses are
// separate inputs, so the first must leave the loaded hold unchanged.
void ASitaraMode::ExerciseEscape() {
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (!PC || !Viewport || !PC->PlayerInput || TestLibrary.IsEmpty()) {
        FPlatformMisc::RequestExit(false);
        return;
    }
    struct FPoint { int64 Tick; FKey Input=EKeys::Invalid; };
    const FPoint Plan[]={
        {0},{0,EKeys::P},{0,EKeys::Eight},{1060,EKeys::Enter},{1060,EKeys::N},{1060,EKeys::Enter},
        {1060,EKeys::Enter},{1060,EKeys::Three},{1065,EKeys::N},{1071},{1081},{1104},
        {1143},{1300},{1460},{1469},{1502},{1570,EKeys::N},
        {1675,EKeys::N},{1716},{2060},{4798},{4894,EKeys::N},{4895},
        {5374},{14503},{15152},{83510},{83725},{86963},
        {87323},{92068},{92174},{92214},{92714},{93214},
        {93714},{93714,EKeys::F6},{93714,EKeys::F6},
        {93714,EKeys::Gamepad_FaceButton_Top},{93714,EKeys::F8},
        {93714,EKeys::Enter},{93714,EKeys::F6},{93714,EKeys::Gamepad_FaceButton_Bottom}
    };
    static_assert(UE_ARRAY_COUNT(Plan)==44);
    // Begin a normal count without the offshore exercise wind. Cancel a
    // first retry, branch, launch, then recover the original failed flight.
    const FPoint Inland[]={
        {0},{0,EKeys::Enter},{0,EKeys::Enter},{0,EKeys::Enter},{0,EKeys::Enter},
        {1060},{1060,EKeys::H},{1060,EKeys::N},{1060,EKeys::Enter},{1060,EKeys::Enter},
        {1060,EKeys::N},{4796},{4801},{4801,EKeys::F6},{4801,EKeys::R},
        {4801,EKeys::BackSpace},{4801,EKeys::Gamepad_FaceButton_Top},{1060,EKeys::Enter},
        {1060,EKeys::H},{1200},{1200,EKeys::F9},{4801,EKeys::Enter}
    };
    static_assert(UE_ARRAY_COUNT(Inland)==22);
    constexpr int Frames=21;
    const int I=ProbeFrame/Frames,K=ProbeFrame%Frames;
    if (I>=(bInlandProof?UE_ARRAY_COUNT(Inland):UE_ARRAY_COUNT(Plan))) {
        UE_LOG(LogTemp,Display,TEXT("SITARA %s complete"),bInlandProof?TEXT("inland"):TEXT("escape"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    const auto& Step=bInlandProof?Inland[I]:Plan[I];
    if (Step.Input.IsValid() && (K==2 || K==3)) {
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Step.Input,
            K==2?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    }
    if (Title) TitleInput(.065);
    else Input(.05);
    if (K==9 && Title && Title->Loading) return;
    if (I>=(bInlandProof?5:8) && K==9) {
        // Same player commands as the headless recovery. No state injection.
        if (si_tick(Session)<Step.Tick) si_advance(Session,Step.Tick,0);
        Sync();
        struct FOrder { int64 At; uint32 Action; double Value; };
        constexpr FOrder Commands[]={
            {4895,SI_ROLE,SI_RECOVERY},{5374,SI_RECOVER,1},{14503,SI_RECOVER,5},{15152,SI_RECOVER,6},
            {83510,SI_WELL,1},{83725,SI_WELL,2},{86963,SI_WELL,4},{86963,SI_WELL,5},{87323,SI_WELL,6},
            {92068,SI_EXIT,1},{92174,SI_EXIT,2},{92214,SI_EXIT,4},{92714,SI_EXIT,3},{93214,SI_EXIT,5}
        };
        for (const auto& C:Commands) if (!bInlandProof && C.At==Step.Tick && !Issue(C.Action,C.Value)) {
            UE_LOG(LogTemp,Error,TEXT("SITARA escape recovery command rejected at %lld"),static_cast<long long>(Step.Tick));
            FPlatformMisc::RequestExit(false);
            return;
        }
    }
    Present();
    if (K==Frames-3) {
        auto Out=MakeShared<FJsonObject>();
        Out->SetObjectField(TEXT("state"),State);
        Out->SetBoolField(TEXT("title"),Title.IsValid());
        Out->SetNumberField(TEXT("choice"),Title?Title->Choice:-1);
        Out->SetNumberField(TEXT("confirm"),ReturnConfirm);
        Out->SetBoolField(TEXT("instruments"),bReturnDesk);
        ReportPanels(*Out,true);
        Out->SetBoolField(TEXT("replay"),Replay.IsValid());
        Out->SetBoolField(TEXT("menu"),Files.IsValid());
        Out->SetNumberField(TEXT("report"),ReportPage());
        TArray<TSharedPtr<FJsonValue>> Events;
        if (!SitaraEvents::ReadAll(Session,Events)) { FPlatformMisc::RequestExit(false); return; }
        Out->SetArrayField(TEXT("events"),Events);
        FString Data;
        auto Writer=TJsonWriterFactory<TCHAR,TCondensedJsonPrintPolicy<TCHAR>>::Create(&Data);
        FJsonSerializer::Serialize(Out,Writer);
        const auto File=FPaths::ProjectSavedDir()/FString::Printf(TEXT("Screenshots/%s-%02d"),bInlandProof?TEXT("inland"):TEXT("escape"),I);
        FFileHelper::SaveStringToFile(Data,*(File+TEXT(".json")),FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
        FScreenshotRequest::RequestScreenshot(File+TEXT(".png"),false,false);
        UE_LOG(LogTemp,Display,TEXT("SITARA escape=%d tick=%lld desk=%d"),I,static_cast<long long>(si_tick(Session)),int(bReturnDesk));
    }
    ++ProbeFrame;
}
