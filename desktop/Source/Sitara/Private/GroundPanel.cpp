#include "GroundPanel.h"
#include "SitaraMode.h"
#include "DeskReadings.h"
#include "Camera/PlayerCameraManager.h"
#include "Engine/World.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "sitara/api.h"

namespace SitaraGround {
static int Clicked(APlayerController* PC) {
    if (!PC->WasInputKeyJustPressed(EKeys::LeftMouseButton)) return -1;
    int32 Width=0,Height=0;
    float X=0,Y=0;
    PC->GetViewportSize(Width,Height);
    if (Width<=0 || Height<=0 || !PC->GetMousePosition(X,Y)) return -1;
    const FGrid Grid(Width,Height);
    for (int I=0;I<UE_ARRAY_COUNT(Targets);++I)
        if (Targets[I].Contains(Grid,X,Y)) return I;
    return -1;
}
}

void ASitaraMode::ResetWorkView(int32 Index) {
    WorkView=Index;
    WorkPan=WorkPitch=0.;
    WorkZoom=1.;
    bWorkPan=false;
    bResetReceiver=true;
    if (auto* PC=GetWorld()->GetFirstPlayerController(); PC && PC->PlayerCameraManager)
        PC->PlayerCameraManager->SetGameCameraCutThisFrame();
}

void ASitaraMode::YardInput(APlayerController* PC,float Seconds) {
    using namespace SitaraGround;
    const auto Hit=[PC](const FKey& K){return PC->WasInputKeyJustPressed(K);};
    if (Hit(EKeys::Tab)) {
        bShowHud=!bShowHud;
        if (!Replay) SetReplayMouse(bShowHud);
        return;
    }
    const int Mouse=bShowHud && !Replay?Clicked(PC):-1;
    if (Mouse==SitaraGround::View || Hit(EKeys::C) || Hit(EKeys::Gamepad_RightShoulder)) {
        ResetWorkView((WorkView+1)%3);
        return;
    }
    if (Hit(EKeys::Home)) ResetWorkView(WorkView);
    if (Hit(EKeys::MouseScrollUp) || Hit(EKeys::Equals)) WorkZoom=FMath::Max(.52,WorkZoom*.9);
    if (Hit(EKeys::MouseScrollDown) || Hit(EKeys::Hyphen)) WorkZoom=FMath::Min(2.85,WorkZoom/.9);
    const auto Axis=[&](const FKey& Negative,const FKey& Positive,const FKey& Stick) {
        const float Drift=PC->GetInputAnalogKeyState(Stick);
        const int Key=int(PC->IsInputKeyDown(Positive))-int(PC->IsInputKeyDown(Negative));
        return Seconds*(42.*Key+(FMath::Abs(Drift)>.16?62.*Drift:0.));
    };
    WorkPan+=Axis(EKeys::Left,EKeys::Right,EKeys::Gamepad_RightX);
    WorkPitch+=Axis(EKeys::Down,EKeys::Up,EKeys::Gamepad_RightY);
    if (Hit(EKeys::LeftMouseButton)) bWorkPan=Mouse<0 && !Replay;
    if (!PC->IsInputKeyDown(EKeys::LeftMouseButton)) bWorkPan=false;
    if (bWorkPan) {
        float PanX=0,PanY=0;
        PC->GetInputMouseDelta(PanX,PanY);
        WorkPan+=PanX*.25;
        WorkPitch-=PanY*.25;
    }
    WorkPitch=FMath::Clamp(WorkPitch,-78.,63.);
    if (Replay) return;
    const auto Y=State->GetObjectField(TEXT("yard"));
    const auto Panel=Y->GetObjectField(TEXT("panel"));
    const auto& Choices=Panel->GetArrayField(TEXT("options"));
    if (Mouse==Inspect) {ToggleStudy();return;}
    if (Mouse==SitaraGround::Report) {OpenFlightReport();return;}
    if (Mouse==SitaraGround::Pause || Hit(EKeys::SpaceBar) || Hit(EKeys::Gamepad_Special_Right)) {
        Issue(State->GetBoolField(TEXT("paused"))?SI_RESUME:SI_PAUSE);
        return;
    }
    const double Requested=State->GetNumberField(TEXT("requested"));
    const int Change=int(Hit(EKeys::Gamepad_DPad_Up))-int(Hit(EKeys::Gamepad_DPad_Down));
    int Rate=Change?Pace(Requested,Change):0;
    if (Mouse==Real || Hit(EKeys::One)) Rate=1;
    if (Mouse==Fast || Hit(EKeys::Two)) Rate=10;
    if (Mouse==Coast || Hit(EKeys::Three)) Rate=1000;
    if (Rate) {
        if (Rate!=Requested) Issue(SI_RATE,Rate);
        return;
    }
    int Row=Mouse>=0 && Mouse<=Full && Mouse<Choices.Num()?Mouse:-1;
    if (Hit(EKeys::Enter) || Hit(EKeys::Gamepad_FaceButton_Bottom)) Row=Primary;
    if (Hit(EKeys::H)) {
        if (!Y->GetBoolField(TEXT("running"))) {Feedback=TEXT("Start work before holding.");return;}
        Row=Primary;
    }
    if (Hit(EKeys::D) || Hit(EKeys::Gamepad_FaceButton_Left)) Row=Delegate;
    const int Delta=int(Hit(EKeys::Gamepad_DPad_Right))-int(Hit(EKeys::Gamepad_DPad_Left));
    if (Delta) Row=Drive(Y->GetNumberField(TEXT("feed")),Delta);
    if (Hit(EKeys::Four)) Row=Quarter;
    if (Hit(EKeys::Five)) Row=Half;
    if (Hit(EKeys::Six)) Row=Full;
    if (Row<0) return;
    if (!Choices.IsValidIndex(Row)) {Feedback=TEXT("Manual control unavailable for this step.");return;}
    const auto Order=Choices[Row]->AsObject();
    if (Order->GetBoolField(TEXT("enabled"))) {
        Issue(uint32(Order->GetNumberField(TEXT("action"))),Order->GetNumberField(TEXT("value")));
    } else if (State->GetBoolField(TEXT("paused"))) Feedback=TEXT("Resume time first.");
    else if (Row==Delegate) Feedback=TEXT("Resume work before delegating.");
    else if (Row>=Quarter) Feedback=TEXT("Already at this setting.");
    else Feedback=Panel->GetStringField(TEXT("note"));
}

void ASitaraHUD::DrawYard(ASitaraMode& Mode) {
    using namespace SitaraGround;
    const auto S=Mode.State,Yard=S->GetObjectField(TEXT("yard"));
    const auto Panel=Yard->GetObjectField(TEXT("panel"));
    const auto& Choices=Panel->GetArrayField(TEXT("options"));
    const auto& Values=Panel->GetArrayField(TEXT("meters"));
    const FGrid G(Canvas->SizeX,Canvas->SizeY);
    const auto Paper=FLinearColor(.87,.92,.94),Dim=FLinearColor(.50,.63,.73);
    const auto Orange=FLinearColor(1,.45,.13),Mint=FLinearColor(.30,.86,.72);
    const auto Rail=FLinearColor(.033,.068,.10,.94),Ink=FLinearColor(.004,.011,.021,.93);
    const auto Box=[&](float X,float Y,float W,float H,FLinearColor Tint) {
        DrawRect(Tint,G.X+X*G.K,G.Y+Y*G.K,W*G.K,H*G.K);
    };
    const auto Label=[&](int X,int Y,int Max,const FString& Value,FLinearColor Tint,float Size=1.f,int Align=0) {
        const auto Font=GEngine->GetMediumFont();
        float Scale=G.K*Size,W=0,Height=0;
        GetTextSize(Value,W,Height,Font,Scale);
        if (W>Max*G.K) {Scale*=Max*G.K/W;W=Max*G.K;}
        DrawText(Value,Tint,G.X+X*G.K+(Max*G.K-W)*Align*.5,G.Y+Y*G.K,Font,Scale);
    };
    const auto Key=[&](int Row,const FString& Text,bool Active=false,bool Enabled=true) {
        const auto& B=Targets[Row];
        Box(B.X,B.Y,B.W,B.H,Active?Mint:Rail);
        Label(B.X+7,B.Y+13,B.W-14,Text,Active?Ink:Enabled?Paper:Dim,1.06f,1);
    };
    const bool Paused=S->GetBoolField(TEXT("paused"));
    const bool Held=Yard->GetBoolField(TEXT("stopped"));
    const bool Automatic=Yard->GetBoolField(TEXT("automatic"));
    const bool Manual=Choices.Num()==5;
    const int Requested=int(S->GetNumberField(TEXT("requested")));
    const double Seconds=.05*double(FCString::Atoi64(*S->GetStringField(TEXT("tick")))-
                                     FCString::Atoi64(*Yard->GetStringField(TEXT("began"))));
    const FString Status=Paused?TEXT("PAUSED"):Held?(Yard->GetNumberField(TEXT("speed"))>0?
        TEXT("BRAKING"):TEXT("HELD")):Automatic?TEXT("DELEGATED"):Yard->GetBoolField(TEXT("running"))?
        TEXT("RUNNING"):Yard->GetBoolField(TEXT("approved"))?TEXT("CHECKED"):TEXT("REVIEW");
    Box(0,0,318,48,Ink);
    Label(16,13,284,TEXT("SITARA     /     GROUND OPERATIONS"),Paper,1.06f);
    Box(444,0,264,62,Ink);
    Label(444,6,264,SitaraReturn::Duration(Seconds),Paper,1.45f,1);
    const auto Clock=FString::Printf(TEXT("Preparation     /     %g×"),S->GetNumberField(TEXT("rate")));
    Label(444,34,264,Mode.bCatchingUp?FString(TEXT("Clock catching up")):Clock,Mint,1.f,1);
    Key(SitaraGround::Pause,Paused?TEXT("Resume"):TEXT("Pause"),Paused);
    Key(Real,TEXT("1×"),Requested==1);
    Key(Fast,TEXT("10×"),Requested==10);
    Key(Coast,TEXT("1000×"),Requested==1000);
    Box(0,160,199,320,Ink);
    Box(0,160,2,320,Mint);
    Label(16,448,167,Yard->GetStringField(TEXT("basis")),Orange);
    Label(16,176,167,int(S->GetNumberField(TEXT("role")))==SI_ENGINEER?
        TEXT("VEHICLE ENGINEER"):TEXT("INSTRUMENTS"),Mint);
    for (int I=0;I<Values.Num();++I) {
        const auto Meter=Values[I]->AsObject();
        Label(16,211+I*60,167,Meter->GetStringField(TEXT("label")),Dim,1.03f);
        Label(16,232+I*60,167,SitaraReturn::Reading(Meter),Paper,1.38f);
    }
    Box(795,245,357,Manual?315:257,Ink);
    Box(795,245,2,Manual?315:257,Panel->GetBoolField(TEXT("caution"))?Orange:Mint);
    Label(812,262,188,FString::Printf(TEXT("%s    /    %02d of 17"),
        *Panel->GetStringField(TEXT("title")).ToUpper(),int(Yard->GetNumberField(TEXT("step")))),Mint);
    Label(1006,262,130,Status,Orange,1.f,2);
    Label(812,288,324,Yard->GetStringField(TEXT("title")),Paper,1.45f);
    const double Fraction=Yard->GetNumberField(TEXT("fraction"));
    Box(812,326,266,4,Rail);
    Box(812,326,266*Fraction,4,Mint);
    Label(1080,317,56,FString::Printf(TEXT("%d%%"),static_cast<int32>(FMath::FloorToInt(100.*Fraction))),Dim,1.f,2);
    FString Hint=Panel->GetStringField(TEXT("note"));
    for (int I=0;I<3 && !Hint.IsEmpty();++I) {
        int End=Hint.Len();
        if (End>38 && I!=2) {
            End=38;
            while (End>0 && Hint[End]!=' ') --End;
            if (!End) End=38;
        }
        Label(812,341+20*I,324,Hint.Left(End),Paper,1.03f);
        Hint=Hint.Mid(End).TrimStart();
    }
    for (int I=0;I<Choices.Num() && I<=Full;++I) {
        const auto O=Choices[I]->AsObject();
        const bool Enabled=O->GetBoolField(TEXT("enabled"));
        const bool Selected=I==Primary?Enabled:I>=Quarter && Drive(Yard->GetNumberField(TEXT("feed")),0)==I;
        const FString Prefix=I==Primary?TEXT("Enter   "):I==Delegate?TEXT("D   "):TEXT("");
        Key(I,Prefix+O->GetStringField(TEXT("label")),Selected,Enabled);
    }
    if (Manual) Label(812,487,79,Yard->GetNumberField(TEXT("segment"))==3?TEXT("Pump"):
        Yard->GetNumberField(TEXT("segment"))==1?TEXT("Hoist"):TEXT("Drive"),Dim);
    Label(812,Manual?531:474,324,Manual?TEXT("1–3   Time       4–6   Equipment       H   Hold"):
        TEXT("1–3   Time        H   Hold       Space   Pause"),Dim);
    Key(Inspect,TEXT("I    Inspect"));
    Key(SitaraGround::Report,TEXT("F6    Events"));
    const auto& Views=Yard->GetArrayField(TEXT("views"));
    if (Views.IsValidIndex(Mode.WorkView)) {
        const auto LabelText=Views[Mode.WorkView]->AsObject()->GetStringField(TEXT("label"));
        Key(SitaraGround::View,TEXT("C    ")+LabelText);
    }
    Box(608,578,544,46,Ink);
    Label(625,591,510,TEXT("U   Flight      F5   Save      F8   Replay      F7   Sound      Tab   Hide"),Paper,1.02f,1);
    if (!Mode.Feedback.IsEmpty() || !Mode.SoundCaption.IsEmpty()) {
        Box(212,523,564,38,Ink);
        Label(222,534,544,Mode.Feedback.IsEmpty()?Mode.SoundCaption:Mode.Feedback,Paper,1.f,1);
    }
}
