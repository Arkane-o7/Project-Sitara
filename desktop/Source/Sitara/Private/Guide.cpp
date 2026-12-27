#include "SitaraMode.h"
#include "Dom/JsonObject.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "GuidePanel.h"
#include "sitara/api.h"
#include "sitara/circuits.hpp"

namespace SitaraGuide {
struct FTarget {
    const TCHAR* Key;
    const TCHAR* Label;
    const TCHAR* Detail;
};
constexpr FTarget Targets[]={
    {TEXT("drift"),TEXT("Drift"),TEXT("Coast with the jets off. Rotation continues.")},
    {TEXT("hold"),TEXT("Hold"),TEXT("Hold this direction against the stars.")},
    {TEXT("track"),TEXT("Prograde"),TEXT("Face forward along the local horizon.")},
    {TEXT("sun"),TEXT("Sun"),TEXT("Turn the solar panels toward the Sun.")},
    {TEXT("window"),TEXT("Window"),TEXT("Aim the right window at the ground below.")},
    {TEXT("retro"),TEXT("Retrograde"),TEXT("Face aft along the horizon. No burn.")}
};
static int CurrentTarget(const TSharedPtr<FJsonObject>& Steering) {
    const FString Key=Steering->GetStringField(TEXT("mode"));
    for (int I=0;I<UE_ARRAY_COUNT(Targets);++I) if (Key==Targets[I].Key) return I;
    return 0;
}
static double Remaining(const TSharedPtr<FJsonObject>& Data) {
    for (const auto& P:Data->GetArrayField(TEXT("parts"))) {
        const auto Part=P->AsObject();
        if (Part->GetStringField(TEXT("id"))==TEXT("SM") && Part->GetBoolField(TEXT("attached")))
            return Part->GetNumberField(TEXT("propellant"));
    }
    return 0;
}
static FString Coordinates(const TSharedPtr<FJsonObject>& Reading) {
    const double Lat=Reading->GetNumberField(TEXT("latitude")),Lon=Reading->GetNumberField(TEXT("longitude"));
    return FString::Printf(TEXT("%.2f %s    %.2f %s"),FMath::Abs(Lat),Lat<0?TEXT("S"):TEXT("N"),
        FMath::Abs(Lon),Lon<0?TEXT("W"):TEXT("E"));
}
}

bool ASitaraMode::GuideInput(APlayerController* PC) {
    using namespace SitaraGuide;
    if (!State || Title || Files || Replay || Study || Globe || bMixOpen || bOnFoot || bRadio || bSystems || AtDesk())
        return false;
    const auto Hit=[PC](FKey Key){return PC->WasInputKeyJustPressed(Key);};
    const bool Toggle=Hit(EKeys::G)||Hit(EKeys::Gamepad_RightTrigger);
    if (!bGuide && !Toggle) return false;
    const auto A=State->GetObjectField(TEXT("steering"));
    const bool Active=A->GetBoolField(TEXT("active"));
    const int Current=CurrentTarget(A);
    const auto Look=[&](bool Window) {
        bDirected=bShowRig=false;
        bInCabin=Window;
        bResetReceiver=true;
        Pan=Nod=0;
        View=0;
        Port=Window?1:0;
    };
    if (!bGuide) {
        if (!Active || int(State->GetNumberField(TEXT("role")))!=SI_PILOT) return false;
        bGuide=bShowHud=true;
        GuideRow=Current;
        Look(true);
        Feedback.Empty();
        SetReplayMouse(true);
        return true;
    }
    if (Hit(EKeys::M)) { bMuted=!bMuted;return true; }
    if (Hit(EKeys::F4)||Hit(EKeys::Gamepad_Special_Left)) {
        bGuide=false;
        bSystems=true;
        bBreakerGuard=false;
        Feedback.Empty();
        return true;
    }
    const bool Paused=State->GetBoolField(TEXT("paused"));
    const auto H=State->GetObjectField(TEXT("habitat"));
    const bool Power=H->GetBoolField(TEXT("powered"));
    const bool Fuel=Remaining(State)>0;
    const bool Armed=int(H->GetNumberField(TEXT("switches")))&sitara::ScienceDevice;
    const int DX=int(Hit(EKeys::Right)||Hit(EKeys::Gamepad_DPad_Right))-int(Hit(EKeys::Left)||Hit(EKeys::Gamepad_DPad_Left));
    const int DY=int(Hit(EKeys::Down)||Hit(EKeys::Gamepad_DPad_Down))-int(Hit(EKeys::Up)||Hit(EKeys::Gamepad_DPad_Up));
    int Row=Navigate(GuideRow,DX,DY);
    bool Exit=Toggle||Hit(EKeys::Escape)||Hit(EKeys::Gamepad_FaceButton_Right);
    bool Freeze=Hit(EKeys::SpaceBar)||Hit(EKeys::Gamepad_Special_Right);
    bool Change=Hit(EKeys::Z)||Hit(EKeys::Gamepad_FaceButton_Top);
    bool Science=Hit(EKeys::E)||Hit(EKeys::Gamepad_FaceButton_Left);
    bool Confirm=Hit(EKeys::Enter)||Hit(EKeys::Gamepad_FaceButton_Bottom);
    bool Select=Hit(EKeys::R)||Hit(EKeys::Gamepad_RightThumbstick);
    bool Reduce=Hit(EKeys::Q)||Hit(EKeys::Gamepad_LeftShoulder);
    bool Increase=Hit(EKeys::W)||Hit(EKeys::Gamepad_RightShoulder);
    int Speed=Hit(EKeys::One)?1:Hit(EKeys::Two)?10:Hit(EKeys::Three)?1000:0;
    if (Hit(EKeys::Gamepad_LeftTrigger)) {
        const double Requested=State->GetNumberField(TEXT("requested"));
        Speed=Requested<10?10:Requested<1000?1000:1;
    }
    if (Hit(EKeys::LeftMouseButton)) {
        int32 Width=0,Height=0;
        float X=0,Y=0;
        PC->GetViewportSize(Width,Height);
        if (Width && Height && PC->GetMousePosition(X,Y)) {
            const FGrid Grid(Width,Height);
            const auto In=[&](FButtonRect Area){return Area.Contains(Grid,X,Y);};
            Exit|=In(SitaraGuide::Flight);
            Change|=In(SitaraGuide::Camera);
            Science|=In(Experiment);
            Select|=In(Axis);
            Reduce|=In(Minus);
            Increase|=In(Plus);
            Freeze|=In(SitaraGuide::Pause);
            if (In(Normal)) Speed=1;
            if (In(Fast)) Speed=10;
            if (In(Coast)) Speed=1000;
            for (int I=0;I<6;++I) if (In(Tile(I))) { Row=I; Confirm=true; }
        }
    }
    if (Exit) {
        bGuide=false;
        SetReplayMouse(false);
        Feedback.Empty();
        return true;
    }
    if (Change) { Look(!bInCabin);return true; }
    if (Freeze) { Issue(Paused?SI_RESUME:SI_PAUSE);return true; }
    if (Speed) { Issue(SI_RATE,Speed);return true; }
    if (GuideRow!=Row || Select) Feedback.Empty();
    GuideRow=Row;
    if (Select) GuideAxis=GuideAxis%3+1;
    if (!Science && !Confirm && !Increase && !Reduce) return true;
    if (!Active) Feedback=TEXT("Orbital control ended. Open F6 for the report.");
    else if (Paused) Feedback=TEXT("Resume to use the controls.");
    else if (Science) Issue(SI_CIRCUIT,(Armed?-1:1)*int(sitara::ScienceDevice));
    else if (Confirm && CommandAllowed(Current,Row,Power,Fuel,Paused)) Issue(SI_POINTING,Row);
    else if (!Power) Feedback=TEXT("Restore main power in F4.");
    else if (!Fuel) Feedback=TEXT("Service tank empty. Jets unavailable.");
    else if (Confirm) Feedback=TEXT("Target already selected.");
    else if (Current!=1) Feedback=TEXT("Select Hold before trimming.");
    else if (Increase!=Reduce) Issue(SI_TRIM,Increase?GuideAxis:-GuideAxis);
    return true;
}

void ASitaraHUD::DrawGuide(ASitaraMode& Mode) {
    using namespace SitaraGuide;
    const auto& S=Mode.State;
    const auto A=S->GetObjectField(TEXT("steering"));
    const auto H=S->GetObjectField(TEXT("habitat"));
    const FGrid G(Canvas->SizeX,Canvas->SizeY);
    const auto Paper=FLinearColor(.87,.92,.94), Dim=FLinearColor(.43,.56,.68);
    const auto Gold=FLinearColor(1,.48,.14), Mint=FLinearColor(.21,.82,.66);
    const auto Rail=FLinearColor(.045,.085,.123), Ink=FLinearColor(.004,.011,.021,.95);
    const auto Bar=[&](float X,float Y,float W,float Height,FLinearColor Tint) {
        DrawRect(Tint,G.X+X*G.K,G.Y+Y*G.K,W*G.K,Height*G.K);
    };
    const auto Label=[&](int X,int Y,int Max,const FString& Value,FLinearColor Tint,float Size=1.f,bool Center=false) {
        const auto Font=GEngine->GetMediumFont();
        float Scale=G.K*Size,W=0,Height=0;
        GetTextSize(Value,W,Height,Font,Scale);
        if (W>Max*G.K) {Scale*=Max*G.K/W;W=Max*G.K;}
        DrawText(Value,Tint,G.X+X*G.K+(Center?(Max*G.K-W)*.5:0.),G.Y+Y*G.K,Font,Scale);
    };
    const auto Key=[&](FButtonRect B,const FString& Name,bool On=false,bool Enabled=true) {
        Bar(B.X,B.Y,B.W,B.H,On?Mint:Rail);
        Label(B.X+5,B.Y+12,B.W-10,Name,On?Ink:(Enabled?Paper:Dim),1.12,true);
    };
    const auto N=[&](const TCHAR* Name){return A->GetNumberField(Name);};
    const bool Active=A->GetBoolField(TEXT("active"));
    const bool Power=Active && H->GetBoolField(TEXT("powered"));
    const bool Armed=int(H->GetNumberField(TEXT("switches")))&sitara::ScienceDevice;
    const bool Paused=S->GetBoolField(TEXT("paused"));
    const bool Window=Mode.bInCabin && Mode.Port==1;
    const double Fuel=Remaining(S);
    const int Current=CurrentTarget(A);
    const bool Trim=Current==1 && Power && Fuel>0 && !Paused;
    Bar(0,0,350,624,Ink);
    Bar(0,0,82,3,Gold);
    Label(17,19,194,TEXT("Attitude"),Paper,1.94);
    Key(SitaraGuide::Flight,TEXT("G    Close"));
    if (Power) {
        const bool Locked=A->GetBoolField(TEXT("locked"));
        const FString Status=Current==0?TEXT("Jets idle"):Locked?TEXT("Tracking"):TEXT("Turning");
        Label(17,69,316,Status+TEXT("     /     ")+Targets[Current].Label,Locked?Mint:Paper,1.27);
        if (Current) Label(17,100,316,FString::Printf(TEXT("Error  %.2f deg     %.3f deg/s"),
            N(TEXT("errorDeg")),N(TEXT("errorRate"))),Dim,1.1);
        else Label(17,100,316,TEXT("No reference selected"),Dim,1.1);
    } else {
        Label(17,73,316,Active?TEXT("Main bus offline"):TEXT("Orbital control ended"),Gold,1.35);
        Label(17,101,316,Active?TEXT("Restore power in F4 Systems."):TEXT("Open F6 for the report."),Paper);
    }
    for (int I=0;I<6;++I) {
        const auto B=Tile(I);
        const bool Selected=I==Mode.GuideRow;
        const bool On=I==Current && Power;
        Key(B,Targets[I].Label,On,CommandAllowed(Current,I,Power,Fuel>0,Paused));
        if (Selected) Bar(B.X,B.Y+B.H-4,B.W,4,Gold);
    }
    Label(17,289,316,Targets[Mode.GuideRow].Detail,Paper,1.03);
    Label(17,315,316,TEXT("Arrows   Select       Enter   Command"),Gold);
    Key(Minus,TEXT("Q    -5 deg"),false,Trim);
    Key(Axis,FString::Printf(TEXT("R    Axis %s"),Mode.GuideAxis==1?TEXT("X"):Mode.GuideAxis==2?TEXT("Y"):TEXT("Z")));
    Key(Plus,TEXT("W    +5 deg"),false,Trim);
    Label(17,405,316,Trim?TEXT("Trim rotates the hold target."):TEXT("Select Hold for fine adjustments."),Dim);
    Bar(17,436,316,1,Rail);
    if (Power) {
        Label(17,445,316,FString::Printf(TEXT("Service fuel    %.2f kg     /     %.3f kg used by jets"),
            Fuel,N(TEXT("spentKg"))),Fuel>0?Paper:Gold,1.05);
        Label(17,468,316,FString::Printf(TEXT("%.0f jets firing       Solar input   %.0f W"),
            N(TEXT("jets")),H->GetNumberField(TEXT("supplyW"))),Dim);
    }
    const FString Alarm=Mode.SystemAlert();
    const FString Hint=!Mode.Feedback.IsEmpty()?Mode.Feedback:!Alarm.IsEmpty()?Alarm+TEXT("    /    F4 systems"):FString();
    Label(17,493,316,Hint,Gold,1.06);
    const double Rate=S->GetNumberField(TEXT("rate"));
    Label(17,529,316,FString::Printf(TEXT("T+%.1f s       %s"),S->GetNumberField(TEXT("met")),
        Paused?TEXT("Paused"):*FString::Printf(TEXT("%gx"),Rate)),Paused?Gold:Paper,1.15);
    Key(SitaraGuide::Pause,Paused?TEXT("Resume"):TEXT("Pause"));
    Key(Normal,TEXT("1x"),Rate==1 && !Paused);
    Key(Fast,TEXT("10x"),Rate==10 && !Paused);
    Key(Coast,TEXT("1000x"),Rate==1000 && !Paused);

    const bool Quiet=Mode.bMuted || Mode.Levels[0]==0.;
    if (Quiet || !Mode.SoundCaption.IsEmpty()) {
        const FString Audio=Quiet?FString(TEXT("Muted     "))+Mode.SoundCaption:Mode.SoundCaption;
        Bar(370,580,414,44,Ink);
        Label(381,593,392,Audio,Paper,1.05,true);
    }
    Bar(804,0,348,342,Ink);
    Bar(804,0,82,3,Mint);
    Label(822,19,312,TEXT("Right window"),Paper,1.58);
    Key(Experiment,Armed?TEXT("E    Experiment on    /    Switch off"):TEXT("E    Power experiment"),Armed && Power,!Paused);
    Key(SitaraGuide::Camera,Window?TEXT("Z    Watch from outside"):TEXT("Z    Return to right window"));
    if (!Power) {Label(822,86,312,TEXT("Sight unavailable"),Gold,1.2);return;}
    const auto Sight=A->GetObjectField(TEXT("sight"));
    const bool Hit=Sight->GetBoolField(TEXT("hit"));
    const bool Steady=Sight->GetBoolField(TEXT("steady"));
    const bool Day=Sight->GetBoolField(TEXT("daylight"));
    const bool Done=A->HasTypedField<EJson::Object>(TEXT("fix"));
    const double Held=N(TEXT("exposure")),Required=N(TEXT("observationHold"));
    const bool Fed=H->GetNumberField(TEXT("drawnW"))+1.e-6>=H->GetNumberField(TEXT("demandW"));
    Label(822,57,312,Hit?Coordinates(Sight):TEXT("No Earth intercept"),Hit?Paper:Gold,1.35);
    Label(822,91,312,FString::Printf(TEXT("Off nadir   %.2f deg      %.3f deg/s"),
        Sight->GetNumberField(TEXT("angleDeg")),Sight->GetNumberField(TEXT("rate"))),Steady?Mint:Paper,1.07);
    if (Hit) Label(822,118,312,FString::Printf(TEXT("Sun   %+.2f deg      Range   %.1f km"),
        Sight->GetNumberField(TEXT("sunDeg")),Sight->GetNumberField(TEXT("distance"))/1000),Day?Mint:Dim,1.07);
    Bar(822,156,312,5,Rail);
    Bar(822,156,312*FMath::Clamp(Held/Required,0.,1.),5,Done?Mint:Gold);
    const TCHAR* Step=Done?TEXT("Recorded"):!Armed?TEXT("Power needed"):!Fed?TEXT("Load shortfall"):
        !Steady?TEXT("Aim with Window"):!Day?TEXT("Awaiting daylight"):TEXT("Observing");
    Label(822,177,312,FString::Printf(TEXT("%s      %.2f / %.0f s"),Step,Held,Required),Done?Mint:Paper,1.16);
    Bar(804,458,348,166,Ink);
    if (Done) {
        const auto Fix=A->GetObjectField(TEXT("fix"));
        const double Time=(FCString::Atoi64(*A->GetStringField(TEXT("observed")))-
            FCString::Atoi64(*S->GetStringField(TEXT("releaseTick"))))*.05;
        Label(822,475,312,FString::Printf(TEXT("Earth fix     T+%.2f s"),Time),Mint,1.24);
        Label(822,510,312,Coordinates(Fix),Paper,1.46);
        Label(822,549,312,FString::Printf(TEXT("Solar elevation    %.2f deg"),Fix->GetNumberField(TEXT("sunDeg"))),Paper,1.09);
        Label(822,585,312,TEXT("Geometric position only. Clouds possible."),Dim);
    } else {
        Label(822,475,312,TEXT("Earth observation"),Gold,1.29);
        Label(822,509,312,FString::Printf(TEXT("Within %.1f deg of nadir at most %.2f deg/s."),
            N(TEXT("angleLimit")),N(TEXT("rateLimit"))),Paper);
        Label(822,536,312,FString::Printf(TEXT("Ground Sun elevation at least %.0f deg."),N(TEXT("sunLimit"))),Paper);
        Label(822,563,312,FString::Printf(TEXT("Keep power on for %.0f continuous seconds."),Required),Paper);
        Label(822,590,312,TEXT("The clock slows when a reading starts."),Dim);
    }
    if (Window) {
        const auto Tint=Steady && Day?Mint:Paper;
        for (int D:{-1,1}) {
            const float Start=D<0?-23.f:8.f;
            Bar(576+Start,310,15,4,Ink);
            Bar(574,312+Start,4,15,Ink);
            Bar(576+Start,311,15,2,Tint);
            Bar(575,312+Start,2,15,Tint);
        }
    }
}
