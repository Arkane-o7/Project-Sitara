#include "SitaraMode.h"
#include "SitaraCamera.h"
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
}

namespace {
enum class EChoice { Begin, Inspect, Resume, Info, Motion, Walk, None };
struct FOption {
    EChoice Id;
    float X,Y,W,H;
    const TCHAR* Label;
};
struct FPage {
    float S,W,H,X,Y;
    TArray<FOption,TInlineAllocator<6>> Buttons;
    FPage(int Width,int Height,bool Resume,bool Moving,bool About) {
        S=FMath::Max(.1f,FMath::Min(Width/1190.f,Height/720.f));
        W=Width/S;H=Height/S;
        X=W*.085f;Y=H*.49f;
        if (About) {
            Buttons.Add({EChoice::Info,X,Y+165,184,51,TEXT("Back to mission")});
            return;
        }
        Buttons.Add({EChoice::Begin,X,Y+91,190,51,TEXT("Begin mission")});
        Buttons.Add({EChoice::Inspect,X+204,Y+91,183,51,TEXT("Explore vehicle")});
        if (Resume) Buttons.Add({EChoice::Resume,X,Y+156,190,45,TEXT("Resume")});
        Buttons.Add({EChoice::Info,W-223,H-76,172,46,TEXT("About this flight")});
        Buttons.Add({EChoice::Motion,46,H-76,163,46,Moving?TEXT("Stop motion"):TEXT("Start motion")});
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
    EChoice Confirm=EChoice::None;
    double Elapsed=0.,Reveal=0.;
    FVector2D Pointer=FVector2D(-1,-1);
    int Choice=0;
    FString Error;
};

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
    if (Suspended) T.Choice=2;
    auto* PC=GetWorld()->GetFirstPlayerController();
    PC->bShowMouseCursor=true;
    PC->SetInputMode(FInputModeGameAndUI().SetHideCursorDuringCapture(false));
    if (PC->PlayerCameraManager) PC->PlayerCameraManager->SetGameCameraCutThisFrame();
    bResetReceiver=true;
}

void ASitaraMode::CloseTitle() {
    auto* PC=GetWorld()->GetFirstPlayerController();
    PC->bShowMouseCursor=false;
    PC->SetInputMode(FInputModeGameOnly());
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
    FPage Page(W,H,T.Resume,!bSteady,T.About);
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
    const bool Back=Press(EKeys::Escape)||Press(EKeys::BackSpace)||Press(EKeys::Gamepad_FaceButton_Right);
    if (Back) {
        if (T.About) {T.About=false;T.Choice=T.Suspended?2:0;}
        T.Error.Reset();T.Confirm=EChoice::None;
        return;
    }
    if (Press(EKeys::Left)||Press(EKeys::Up)||Press(EKeys::Gamepad_DPad_Left)||Press(EKeys::Gamepad_DPad_Up))
        Next=(Next+Page.Buttons.Num()-1)%Page.Buttons.Num();
    if (Press(EKeys::Right)||Press(EKeys::Down)||Press(EKeys::Tab)||Press(EKeys::Gamepad_DPad_Right)||Press(EKeys::Gamepad_DPad_Down))
        Next=(Next+1)%Page.Buttons.Num();
    if (T.Choice!=Next) {
        T.Choice=Next;
        T.Confirm=EChoice::None;
        T.Error.Reset();
    }
    EChoice Action=EChoice::None;
    if (Click||Press(EKeys::Enter)||Press(EKeys::Gamepad_FaceButton_Bottom)) Action=Page.Buttons[Next].Id;
    else if (Press(EKeys::SpaceBar)||Press(EKeys::Gamepad_Special_Right)) Action=EChoice::Motion;
    else if (Press(EKeys::F1)) Action=EChoice::Info;
    else if (!T.About) {
        if (Press(EKeys::I)||Press(EKeys::Gamepad_Special_Left)) Action=EChoice::Inspect;
        if (Press(EKeys::V)) Action=EChoice::Walk;
        if (T.Resume && Press(EKeys::R)) Action=EChoice::Resume;
    }
    if (Action==EChoice::None) return;
    if (Action==EChoice::Motion) {bSteady=!bSteady;return;}
    if (Action==EChoice::Info) {
        T.About=!T.About;T.Choice=0;T.Confirm=EChoice::None;T.Error.Reset();
        return;
    }
    if (Action==EChoice::Resume) {
        if (T.Suspended) {bShowHud=T.ShowHud;bShowRig=T.Rig;}
        else if (!OpenLatest(T.Error)) return;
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
    FPage Page(Canvas->SizeX,Canvas->SizeY,T.Resume,!Mode.bSteady,T.About);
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
    if (T.About) {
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
        const float Info=Y+(T.Resume?225:176);
        if (!T.Error.IsEmpty()) Text(X,Info,T.Error,Gold,15,0,true);
        else if (T.Suspended) Text(X,Info,TEXT("Current flight suspended"),Mist,15);
        else if (T.Resume) Text(X,Info,TEXT("R    Resume your most recent recording"),Mist,15);
        Text(240,H-53,TEXT("Arrows   Choose       Enter   Select       V   Walk the pad"),Mist,14);
    }
    for (int I=0;I<Page.Buttons.Num();++I) {
        const auto& B=Page.Buttons[I];
        const bool Selected=T.Choice==I;
        const bool Begin=B.Id==EChoice::Begin;
        const bool Foot=B.Id==EChoice::Motion || (B.Id==EChoice::Info && !T.About);
        const bool Toggle=B.Id==EChoice::Motion;
        if (Selected) Box(B.X,B.Y,B.W,B.H,Gold);
        else if (Begin || B.Id==EChoice::Resume) Box(B.X,B.Y,B.W,B.H,FLinearColor(.018,.041,.068));
        const auto Tint=Selected?Ink:Paper;
        const float Mid=B.Y+B.H*.5;
        Text(B.X+B.W*.5+(Begin?-17:Toggle?10:0),Mid,B.Label,Tint,Foot?15:17,0,true,true);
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
        EKeys::Invalid,EKeys::Enter};
    constexpr int Frames=21;
    const int I=ProbeFrame/Frames,K=ProbeFrame%Frames;
    if (I>=UE_ARRAY_COUNT(Keys)) {
        UE_LOG(LogTemp,Display,TEXT("SITARA title complete"));
        FPlatformMisc::RequestExit(false);return;
    }
    if (!K && (I==27||I==29||I==31)) {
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
    Present();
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
            Out->SetNumberField(TEXT("elapsed"),Title->Elapsed);
            Out->SetNumberField(TEXT("choice"),Title->Choice);
            Out->SetStringField(TEXT("error"),Title->Error);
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
