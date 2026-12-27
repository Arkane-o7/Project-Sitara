#include "ReturnPanel.h"
#include "SitaraMode.h"
#include "Dom/JsonObject.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "sitara/api.h"

namespace SitaraReturn {
using FEntry=TSharedPtr<FJsonObject>;
static FString Duration(double Seconds) {
    const int Total=FMath::Max(0,FMath::FloorToInt(Seconds));
    return FString::Printf(TEXT("%02d:%02d:%02d"),Total/3600,(Total/60)%60,Total%60);
}
static FString Reading(const FEntry& Meter) {
    if (Meter->HasTypedField<EJson::Null>(TEXT("value"))) return TEXT("—");
    const double Raw=Meter->GetNumberField(TEXT("value"));
    const FString Unit=Meter->GetStringField(TEXT("unit"));
    const int Digits=int(Meter->GetNumberField(TEXT("decimals")));
    if (Unit==TEXT("clock")) return Duration(Raw);
    const double Value=Display(Raw,Digits);
    if (Unit==TEXT("lat")||Unit==TEXT("lon")) {
        const TCHAR* Sign=Unit==TEXT("lat")?(Value<0?TEXT("S"):TEXT("N")):(Value<0?TEXT("W"):TEXT("E"));
        return FString::Printf(TEXT("%.3f° %s"),FMath::Abs(Value),Sign);
    }
    const FString Number=Digits==0?FString::Printf(TEXT("%.0f"),Value):
        Digits==1?FString::Printf(TEXT("%.1f"),Value):
        Digits==2?FString::Printf(TEXT("%.2f"),Value):FString::Printf(TEXT("%.3f"),Value);
    return Number+TEXT(" ")+Unit;
}
static double Tuned(const FEntry& Option,int Dial,double Current) {
    return Dial==int(Option->GetNumberField(TEXT("action")))?Current:
        Adjust(Option->GetNumberField(TEXT("value")),0,Option->GetNumberField(TEXT("min")),
               Option->GetNumberField(TEXT("max")),Option->GetNumberField(TEXT("step")));
}
}

bool ASitaraMode::ReturnInput(APlayerController* PC) {
    using namespace SitaraReturn;
    if (!State || Title || Files || Replay || Study || Globe || bMixOpen || bOnFoot || bRadio || bSystems ||
        bGuide || AtDesk()) return false;
    const auto Hit=[PC](FKey Key){return PC->WasInputKeyJustPressed(Key);};
    const bool Toggle=Hit(EKeys::N)||Hit(EKeys::Gamepad_RightThumbstick);
    if (!bReturnDesk && !Toggle) return false;
    if (!State->HasTypedField<EJson::Object>(TEXT("returnDesk"))) {
        if (bReturnDesk) {bReturnDesk=false;SetReplayMouse(false);}
        return false;
    }
    if (!bReturnDesk) {
        bReturnDesk=bShowHud=true;
        bShowRig=false;
        ReturnRow=0;
        ReturnDial=ReturnConfirm=-1;
        Feedback.Empty();
        SetReplayMouse(true);
        return true;
    }
    const auto Panel=State->GetObjectField(TEXT("returnDesk"));
    const auto& Choices=Panel->GetArrayField(TEXT("options"));
    const bool Paused=State->GetBoolField(TEXT("paused"));
    const int Vertical=int(Hit(EKeys::Down)||Hit(EKeys::Gamepad_DPad_Down))-int(Hit(EKeys::Up)||Hit(EKeys::Gamepad_DPad_Up));
    int Horizontal=int(Hit(EKeys::Right)||Hit(EKeys::Gamepad_DPad_Right))-int(Hit(EKeys::Left)||Hit(EKeys::Gamepad_DPad_Left));
    int Selected=Move(ReturnRow,Choices.Num(),Vertical);
    bool Use=Hit(EKeys::Enter)||Hit(EKeys::Gamepad_FaceButton_Bottom);
    bool Leave=Toggle||Hit(EKeys::Escape)||Hit(EKeys::Gamepad_FaceButton_Right);
    bool Freeze=Hit(EKeys::SpaceBar)||Hit(EKeys::Gamepad_Special_Right);
    int Speed=Hit(EKeys::One)?1:Hit(EKeys::Two)?10:Hit(EKeys::Three)?1000:0;
    if (Hit(EKeys::Gamepad_RightShoulder)) {
        const double Request=State->GetNumberField(TEXT("requested"));
        Speed=Request<10?10:Request<1000?1000:1;
    }
    if (Hit(EKeys::LeftMouseButton)) {
        int32 Width=0,Height=0;
        float X=0,Y=0;
        PC->GetViewportSize(Width,Height);
        if (Width && Height && PC->GetMousePosition(X,Y)) {
            const FGrid Grid(Width,Height);
            const auto In=[&](FButtonRect Area){return Area.Contains(Grid,X,Y);};
            if (Choices.IsEmpty() && In(FlightReport)) {OpenFlightReport();return true;}
            if (Choices.IsEmpty() && In(FlightReplay)) {OpenReplay();return true;}
            Leave|=In(Back);
            Freeze|=In(SitaraReturn::Pause);
            if (In(Real)) Speed=1;
            if (In(Fast)) Speed=10;
            if (In(Coast)) Speed=1000;
            if (In(Minus)) Horizontal=-1;
            if (In(Plus)) Horizontal=1;
            for (int I=0;I<Choices.Num();++I) if (In(Row(I))) {
                Selected=I;
                Use=I==ReturnRow || Choices[I]->AsObject()->GetNumberField(TEXT("step"))==0;
            }
        }
    }
    if (Leave) {
        bReturnDesk=false;
        SetReplayMouse(false);
        Feedback.Empty();
        return true;
    }
    if (Hit(EKeys::M)) {bMuted=!bMuted;return true;}
    if (Choices.IsEmpty()) {
        if (Use) OpenFlightReport();
        else if (Hit(EKeys::Gamepad_FaceButton_Top)) OpenReplay();
        return true;
    }
    if (Vertical || Selected!=ReturnRow || Speed || Freeze) {
        ReturnConfirm=ReturnDial=-1;
        Feedback.Empty();
    }
    ReturnRow=Selected;
    if (Freeze) {Issue(Paused?SI_RESUME:SI_PAUSE);return true;}
    if (Speed) {Issue(SI_RATE,Speed);return true;}
    const auto Option=Choices[Selected]->AsObject();
    const int Action=int(Option->GetNumberField(TEXT("action")));
    const double Step=Option->GetNumberField(TEXT("step"));
    double Value=Option->GetNumberField(TEXT("value"));
    if (ReturnConfirm!=Action || ConfirmValue!=Value || !Option->GetBoolField(TEXT("enabled"))) ReturnConfirm=-1;
    if (ReturnDial!=Action) ReturnDial=-1;
    if (Step>0) {
        Value=Tuned(Option,ReturnDial,ReturnValue);
        if (Horizontal) {
            ReturnValue=Adjust(Value,Horizontal,Option->GetNumberField(TEXT("min")),Option->GetNumberField(TEXT("max")),Step);
            ReturnDial=Action;
            Feedback.Empty();
            return true;
        }
    }
    if (!Use) return true;
    if (!Option->GetBoolField(TEXT("enabled"))) {
        Feedback=Paused?TEXT("Resume to use the controls."):TEXT("Waiting for conditions. Check the guidance.");
        return true;
    }
    if (Option->GetBoolField(TEXT("confirm")) && ReturnConfirm!=Action) {
        ReturnConfirm=Action;
        ConfirmValue=Value;
        Feedback.Empty();
        return true;
    }
    ReturnConfirm=ReturnDial=-1;
    if (Issue(Action,Value)) {
        if (Action==SI_ROLE) {
            bDirected=bInCabin=false;
            View=0;
            bResetReceiver=true;
        }
        if (Step==0) ReturnRow=0;
    }
    return true;
}

void ASitaraHUD::DrawReturn(ASitaraMode& Mode) {
    using namespace SitaraReturn;
    const auto S=Mode.State;
    const auto Panel=S->GetObjectField(TEXT("returnDesk"));
    const FGrid G(Canvas->SizeX,Canvas->SizeY);
    const auto Paper=FLinearColor(.87,.92,.94), Dim=FLinearColor(.46,.59,.69);
    const auto Orange=FLinearColor(1,.48,.14), Mint=FLinearColor(.21,.82,.66);
    const auto Rail=FLinearColor(.041,.075,.113), Ink=FLinearColor(.004,.011,.021,.96);
    const auto Bar=[&](float X,float Y,float W,float Height,FLinearColor Tint) {
        DrawRect(Tint,G.X+X*G.K,G.Y+Y*G.K,W*G.K,Height*G.K);
    };
    const auto Label=[&](int X,int Y,int Max,const FString& Value,FLinearColor Tint,float Size=1.f,int Align=0) {
        const auto Font=GEngine->GetMediumFont();
        float Scale=G.K*Size,W=0,Height=0;
        GetTextSize(Value,W,Height,Font,Scale);
        if (W>Max*G.K) {Scale*=Max*G.K/W;W=Max*G.K;}
        DrawText(Value,Tint,G.X+X*G.K+(Max*G.K-W)*Align*.5,G.Y+Y*G.K,Font,Scale);
    };
    const auto Key=[&](FButtonRect B,const FString& Text,bool Active=false,bool Enabled=true) {
        Bar(B.X,B.Y,B.W,B.H,Active?Mint:Rail);
        Label(B.X+7,B.Y+12,B.W-14,Text,Active?Ink:Enabled?Paper:Dim,1.07,1);
    };
    const bool Ship=int(S->GetNumberField(TEXT("role")))==SI_RECOVERY;
    const bool Paused=S->GetBoolField(TEXT("paused"));
    const int Requested=int(S->GetNumberField(TEXT("requested")));
    const auto& Choices=Panel->GetArrayField(TEXT("options"));
    const bool Final=Choices.IsEmpty();
    const auto& Values=Panel->GetArrayField(TEXT("meters"));
    if (Final) {
        // A full-height sidebar hid the nearest seat in both transfer views.
        // Leave the middle of the camera clear from rail to rail.
        const auto Receipt=S->GetObjectField(TEXT("recovery"))->GetObjectField(TEXT("egress"));
        const int Flags=int(Receipt->GetNumberField(TEXT("received")));
        const int Count=(Flags&1)+((Flags>>1)&1)+((Flags>>2)&1);
        Bar(0,0,1152,77,Ink);
        Bar(0,0,96,3,Orange);
        Label(20,15,302,Panel->GetStringField(TEXT("title")),Paper,1.53);
        Label(20,44,285,FString::Printf(TEXT("%d of 3 crew received"),Count),Mint,1.08);
        Label(330,28,290,TEXT("T+")+Duration(S->GetNumberField(TEXT("met"))),Paper,1.24,2);
        Key(FlightReport,TEXT("F6    Flight report"),true);
        Key(FlightReplay,TEXT("F8    Replay"));
        Key(Back,TEXT("N    Close"));
        Bar(0,477,1152,147,Ink);
        for (int I=0;I<Values.Num();++I) {
            const auto Meter=Values[I]->AsObject();
            const int X=20+186*I;
            if (I) Bar(X-10,495,1,57,Rail);
            Label(X,495,163,Meter->GetStringField(TEXT("label")),Dim,1.05);
            Label(X,520,163,Reading(Meter),Paper,1.47);
        }
        Bar(20,568,1112,1,Rail);
        Label(20,584,815,Panel->GetStringField(TEXT("note")),Paper,1.08);
        Label(848,584,284,TEXT("REHEARSAL"),Dim,1.,2);
        return;
    }
    Bar(0,0,356,624,Ink);
    Bar(0,0,90,3,Orange);
    const auto Met=S->GetNumberField(TEXT("met"));
    const bool Director=int(S->GetNumberField(TEXT("role")))==SI_DIRECTOR;
    Label(18,20,196,Ship?TEXT("RECOVERY TEAM"):
        Director?TEXT("FLIGHT DIRECTOR"):TEXT("FLIGHT CREW"),Mint,1.02);
    Label(220,20,118,FString(Met<0.?TEXT("T-"):TEXT("T+"))+Duration(FMath::Abs(Met)),Paper,1.,2);
    Label(18,56,319,Panel->GetStringField(TEXT("title")),Paper,1.91);
    for (int I=0;I<Values.Num();++I) {
        const auto Meter=Values[I]->AsObject();
        const int Y=113+43*I;
        Bar(18,Y-7,320,1,Rail);
        Label(18,Y+4,146,Meter->GetStringField(TEXT("label")),Dim,1.04);
        Label(171,Y,166,Reading(Meter),Paper,1.34,2);
    }
    TArray<FString> Words;
    Panel->GetStringField(TEXT("note")).ParseIntoArrayWS(Words);
    int Y=390;
    FString Phrase;
    const auto Hint=[&]() {
        Label(18,Y,320,Phrase,Panel->GetBoolField(TEXT("caution"))?Orange:Paper,1.06);
        Y+=23;
    };
    for (auto& Word:Words) {
        const FString Line=Phrase.IsEmpty()?Word:Phrase+TEXT(" ")+Word;
        float Width=0,Height=0;
        GetTextSize(Line,Width,Height,GEngine->GetMediumFont(),G.K*1.06);
        if (Width>320*G.K && !Phrase.IsEmpty()) {Hint();Phrase=Word;} else Phrase=Line;
    }
    if (!Phrase.IsEmpty()) Hint();
    Label(18,513,197,Paused?TEXT("Paused"):FString::Printf(TEXT("Clock    %.2fx"),S->GetNumberField(TEXT("rate"))),Mint,1.09);
    Label(219,513,118,TEXT("REHEARSAL"),Dim,1.,2);
    Key(SitaraReturn::Pause,Paused?TEXT("Resume"):TEXT("Pause"));
    Key(Real,TEXT("1x"),Requested==1);
    Key(Fast,TEXT("10x"),Requested==10);
    Key(Coast,TEXT("1000x"),Requested==1000);
    Bar(804,0,348,624,Ink);
    Label(822,27,171,TEXT("ACTIONS"),Dim,1.13);
    Key(Back,TEXT("N    Close"));
    const int Selected=Move(Mode.ReturnRow,Choices.Num(),0);
    for (int I=0;I<Choices.Num();++I) {
        const auto Option=Choices[I]->AsObject();
        const bool Enabled=Option->GetBoolField(TEXT("enabled"));
        const int Action=int(Option->GetNumberField(TEXT("action")));
        const bool Here=Selected==I;
        const auto B=Row(I);
        const bool Confirm=Here && Mode.ReturnConfirm==Action && Mode.ConfirmValue==Option->GetNumberField(TEXT("value"));
        const FString Name=(Confirm?FString(TEXT("Confirm   ")):FString())+Option->GetStringField(TEXT("label"));
        Bar(B.X,B.Y,B.W,B.H,Confirm?Orange:Here&&Enabled?Mint:Rail);
        if (Here&&!Enabled) Bar(B.X,B.Y,4,B.H,Orange);
        const bool Dial=Option->GetNumberField(TEXT("step"))>0;
        Label(B.X+12,B.Y+11,Enabled?B.W-24:B.W-84,Name,Here&&Enabled?Ink:Enabled?Paper:Dim,1.15);
        if (!Enabled) Label(B.X+226,B.Y+13,73,Paused?TEXT("PAUSED"):TEXT("WAIT"),Dim,.91,2);
        if (Here && Dial) {
            const auto Value=Tuned(Option,Mode.ReturnDial,Mode.ReturnValue);
            Key(Minus,TEXT("−"));
            Key(Plus,TEXT("+"));
            Label(882,495,192,Action==SI_BOAT_SPEED?FString::Printf(TEXT("%.1f m/s"),Value):
                  FString::Printf(TEXT("%.0f°"),Value),Paper,1.22,1);
        }
    }
    Label(822,548,312,Mode.Feedback.IsEmpty()?TEXT("Up / Down    Select     Enter    Apply"):Mode.Feedback,
          Mode.Feedback.IsEmpty()?Paper:Orange,1.04);
    Label(822,583,312,TEXT("Left / Right    Adjust       Space    Pause"),Dim,.99);
    if (Mode.bCaptions && !Mode.SoundCaption.IsEmpty()) {
        Bar(370,574,420,50,Ink);
        Label(380,589,400,Mode.SoundCaption,Paper,1.,1);
    }
}
