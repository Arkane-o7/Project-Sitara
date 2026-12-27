#include "SitaraMode.h"
#include "Dom/JsonObject.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "sitara/api.h"
#include "sitara/circuits.hpp"

namespace {
struct FPanelGrid {
    float K, X, Y;
    FPanelGrid(int32 W,int32 H) {
        K=FMath::Min(W/1224.f,H/692.f);
        X=(W-1152*K)/2;
        Y=(H-624*K)/2;
    }
};
struct FBreaker {
    sitara::Device Id;
    const TCHAR* Label;
    const TCHAR* Purpose;
};
constexpr FBreaker Breakers[]={
    {sitara::ScrubDevice,TEXT("CO2 scrubber"),TEXT("Removes carbon dioxide from cabin air.")},
    {sitara::OxygenDevice,TEXT("Oxygen supply"),TEXT("Feeds oxygen from the available bottles.")},
    {sitara::CoolingDevice,TEXT("Cooling"),TEXT("Removes heat and moisture from the cabin.")},
    {sitara::RadioDevice,TEXT("Radio"),TEXT("Powers the radio. A station must also be in range.")},
    {sitara::ScienceDevice,TEXT("Experiment"),TEXT("Powers the right-window sight experiment.")},
    {sitara::ArrayDevice,TEXT("Solar feed"),TEXT("Connects the solar panels to the bus.")},
    {sitara::ReserveDevice,TEXT("CM reserve"),TEXT("Selects the crew battery in place of the service battery.")},
    {sitara::BusDevice,TEXT("Main bus"),TEXT("Supplies instruments, life support and radio.")}
};
constexpr int Rows=UE_ARRAY_COUNT(Breakers);
constexpr int RackX=766,RackY=125,PitchY=48;
const TCHAR* Inhibit(const TSharedPtr<FJsonObject>& Data,int Id) {
    if (Data->GetBoolField(TEXT("paused"))) return TEXT("Resume to operate switches.");
    const auto Phase=Data->GetStringField(TEXT("phase"));
    if (Phase==TEXT("scrub") || Phase==TEXT("failed")) return TEXT("Flight ended. Readings are frozen.");
    if (Phase==TEXT("pad") || Phase==TEXT("countdown") || Phase==TEXT("ascent"))
        return TEXT("Switches locked until upper stage release.");
    if (!Data->GetObjectField(TEXT("habitat"))->GetBoolField(TEXT("service")) &&
        (Id==sitara::ReserveDevice || Id==sitara::ArrayDevice)) return TEXT("Service module disconnected.");
    return nullptr;
}
FString AlertLabel(int Bits) {
    const TCHAR* Labels[]={TEXT("Bus offline"),TEXT("Low battery"),TEXT("Low oxygen"),TEXT("High CO2"),
        TEXT("Pressure"),TEXT("Temperature"),TEXT("Humidity"),TEXT("Oxygen reserve"),
        TEXT("Drinking water"),TEXT("Scrubber capacity")};
    for (int I=0;I<UE_ARRAY_COUNT(Labels);++I) {
        if (Bits&(1<<I)) return Labels[I]+((Bits&(Bits-1))?FString(TEXT("  +")):FString());
    }
    return {};
}
}

int32 ASitaraMode::SelectedCircuit() const { return Breakers[CircuitRow].Id; }

FString ASitaraMode::SystemAlert() const {
    const auto H=State->GetObjectField(TEXT("habitat"));
    const int All=int(H->GetNumberField(TEXT("alarms")));
    const int Fresh=All&~int(H->GetNumberField(TEXT("ack")));
    if (!All) return {};
    return FString(Fresh?TEXT("!   "):TEXT("ACK   "))+AlertLabel(Fresh?Fresh:All);
}

bool ASitaraMode::SystemsInput(APlayerController* PC) {
    if (Title || Files || bMixOpen || bRadio || bGuide || bReturnDesk || Study || Globe || Replay || AtDesk() || bOnFoot || !State) return false;
    const auto Hit=[PC](FKey K){return PC->WasInputKeyJustPressed(K);};
    if (!bSystems) {
        if (!(Hit(EKeys::F4) || Hit(EKeys::Gamepad_DPad_Down))) return false;
        if (!State->GetBoolField(TEXT("boarded"))) {
            Feedback=TEXT("Board the capsule to read cabin systems.");
            return true;
        }
        bSystems=true;
        bBreakerGuard=false;
        Feedback.Empty();
        SetReplayMouse(true);
        return true;
    }
    const auto H=State->GetObjectField(TEXT("habitat"));
    const int Bits=int(H->GetNumberField(TEXT("switches")));
    const int New=int(H->GetNumberField(TEXT("alarms")))&~int(H->GetNumberField(TEXT("ack")));
    const bool Back=Hit(EKeys::Escape)||Hit(EKeys::Gamepad_FaceButton_Right);
    bool Ack=Hit(EKeys::Z)||Hit(EKeys::Gamepad_FaceButton_Left);
    bool Operate=Hit(EKeys::Enter)||Hit(EKeys::Gamepad_FaceButton_Bottom);
    const bool Up=Hit(EKeys::Up)||Hit(EKeys::Gamepad_DPad_Up);
    const bool Down=Hit(EKeys::Down)||Hit(EKeys::Gamepad_DPad_Down);
    int Chosen=(CircuitRow+int(Down)-int(Up)+Rows)%Rows;
    bool Exit=Hit(EKeys::F4);
    if (Hit(EKeys::LeftMouseButton)) {
        int32 W=0,Height=0;
        float X=0,Y=0;
        PC->GetViewportSize(W,Height);
        if (W && Height && PC->GetMousePosition(X,Y)) {
            const FPanelGrid G(W,Height);
            X=(X-G.X)/G.K;Y=(Y-G.Y)/G.K;
            if (X>=RackX && X<1124 && Y>=RackY && Y<RackY+Rows*PitchY) {
                Chosen=int((Y-RackY)/PitchY);
                Operate=true;
            }
            Ack=Ack || (X>=945 && X<1124 && Y>=530 && Y<576);
            Exit=Exit || (X>=1016 && X<1124 && Y>=16 && Y<65);
        }
    }
    if (Exit || Back) {
        if (Exit || !bBreakerGuard) {
            bSystems=false;
            SetReplayMouse(false);
        }
        bBreakerGuard=false;
        Feedback.Empty();
        return true;
    }
    if (Chosen!=CircuitRow) {
        CircuitRow=Chosen;
        bBreakerGuard=false;
        Feedback.Empty();
    }
    if (Hit(EKeys::SpaceBar)||Hit(EKeys::Gamepad_Special_Right)) {
        bBreakerGuard=false;
        Issue(State->GetBoolField(TEXT("paused"))?SI_RESUME:SI_PAUSE);
        return true;
    }
    if (Hit(EKeys::One)) Issue(SI_RATE,1);
    if (Hit(EKeys::Two)) Issue(SI_RATE,10);
    if (Hit(EKeys::Three)) Issue(SI_RATE,1000);
    if (!Ack && !Operate) return true;
    const int Id=SelectedCircuit();
    if (const auto* Why=Inhibit(State,Ack?0:Id)) {
        Feedback=Why;
        bBreakerGuard=false;
        return true;
    }
    if (Ack) {
        bBreakerGuard=false;
        if (!New) Feedback=TEXT("No new warnings.");
        else if (!H->GetBoolField(TEXT("powered"))) Feedback=TEXT("Restore the bus before acknowledging.");
        else Issue(SI_ACKNOWLEDGE);
        return true;
    }
    if (Id==sitara::BusDevice && (Bits&Id) && !bBreakerGuard) {
        Feedback.Empty();
        bBreakerGuard=true;
        return true;
    }
    bBreakerGuard=false;
    Issue(SI_CIRCUIT,(Bits&Id)?-Id:Id);
    return true;
}

void ASitaraHUD::DrawSystems(ASitaraMode& Mode) {
    const auto& S=Mode.State;
    const auto H=S->GetObjectField(TEXT("habitat"));
    const auto N=[&](const TCHAR* Name){return H->GetNumberField(Name);};
    const int Bits=int(N(TEXT("switches"))), All=int(N(TEXT("alarms")));
    const int Fresh=All&~int(N(TEXT("ack")));
    const bool Powered=H->GetBoolField(TEXT("powered")),Paused=S->GetBoolField(TEXT("paused"));
    const FPanelGrid G(Canvas->SizeX,Canvas->SizeY);
    const auto Paper=FLinearColor(.87,.92,.94), Muted=FLinearColor(.41,.56,.68);
    const auto Gold=FLinearColor(1,.445,.105), Light=FLinearColor(.2,.83,.61);
    const auto Rail=FLinearColor(.043,.082,.121), Shade=FLinearColor(.006,.014,.024);
    const auto Bar=[&](float X,float Y,float W,float B,FLinearColor Colour){
        DrawRect(Colour,G.X+X*G.K,G.Y+Y*G.K,W*G.K,B*G.K);
    };
    const auto Text=[&](float X,float Y,const FString& Value,FLinearColor Colour,float Size=1.f,float Max=0.f){
        float Scale=G.K*Size;
        auto* Font=GEngine->GetMediumFont();
        if (Max>0) {
            float W=0,B=0;
            GetTextSize(Value,W,B,Font,Scale);
            if (W>Max*G.K) Scale*=Max*G.K/W;
        }
        DrawText(Value,Colour,G.X+X*G.K,G.Y+Y*G.K,Font,Scale);
    };
    const auto Line=[&](float X,float Y,float Width){Bar(X,Y,Width,1,Rail);};
    DrawRect(FLinearColor(.001,.006,.011,.48),0,0,Canvas->SizeX,Canvas->SizeY);
    Bar(0,0,1152,624,FLinearColor(.004,.01,.018,.977));
    Bar(0,0,90,3,Gold);
    Bar(1016,17,109,45,Rail);
    Text(1034,29,TEXT("F4   Back"),Paper,1.13);
    Text(29,20,TEXT("Cabin systems"),Paper,1.91);
    Text(293,30,TEXT("REHEARSAL    /    ESTIMATED LOADS"),Muted,1.01);
    const int MET=int(FMath::Abs(S->GetNumberField(TEXT("met"))));
    Text(704,27,FString::Printf(TEXT("T%s%02d:%02d:%02d"),S->GetNumberField(TEXT("met"))<0?TEXT("-"):TEXT("+"),
        MET/3600,MET/60%60,MET%60),Paper,1.26);
    Text(875,27,Paused?TEXT("PAUSED"):FString::Printf(TEXT("%gx"),S->GetNumberField(TEXT("rate"))),Paused?Gold:Light,1.24);
    Line(28,77,1096);
    Bar(742,95,1,407,Rail);
    if (Powered) {
        Text(30,95,TEXT("01    ELECTRICAL"),Muted,1.08);
        const bool External=H->GetBoolField(TEXT("external"));
        const bool Reserve=H->GetBoolField(TEXT("reserve"));
        const double Sun=N(TEXT("illumination"));
        const TCHAR* Source=External?TEXT("Ground supply"):Sun<=0?TEXT("Earth shadow"):Sun>=1?TEXT("Sunlit"):TEXT("Partial eclipse");
        Text(278,95,Source,Sun>0?Paper:Muted,1.09);
        Text(490,95,FString::Printf(TEXT("Array    %.0f%% deployed"),100*N(TEXT("deployed"))),Muted,1.06);
        auto Watts=[&](int X,const TCHAR* Name,double Value,bool Signed){
            Text(X,143,Signed?FString::Printf(TEXT("%+.0f W"),Value):FString::Printf(TEXT("%.0f W"),Value),Paper,1.72,183);
            Text(X,178,Name,Muted,1.05);
        };
        Watts(30,TEXT("Solar generation"),N(TEXT("supplyW")),false);
        Watts(272,TEXT("Bus load"),N(TEXT("drawnW")),false);
        const double Flow=N(TEXT("batteryW"));
        Watts(502,Flow>0?TEXT("Charging"):Flow<0?TEXT("Discharging"):TEXT("Battery idle"),Flow,true);
        auto Battery=[&](int X,const TCHAR* Name,double Charge,bool Selected){
            const auto C=Selected?(Charge<.2?Gold:Light):Muted;
            Bar(X,221,255,6,Rail);
            Bar(X,221,Charge*255,6,C);
            Text(X+265,214,FString::Printf(TEXT("%.0f%%"),Charge*100),C,1.05);
            Text(X,237,FString(Name)+(Selected?TEXT("    /    IN USE"):TEXT("")),C,1.00);
        };
        Battery(30,TEXT("Service battery"),N(TEXT("serviceJ"))/N(TEXT("serviceCapacityJ")),!Reserve);
        Battery(394,TEXT("Crew battery"),N(TEXT("cabinJ"))/N(TEXT("cabinCapacityJ")),Reserve);
        Line(30,278,686);
        Text(30,295,TEXT("02    LIFE SUPPORT"),Muted,1.08);
        Text(277,295,FString::Printf(TEXT("%.1f C    /    %.1f%% RH"),N(TEXT("kelvin"))-273.15,
            N(TEXT("humidity"))*100),All&(sitara::Temperature|sitara::Humidity)?Gold:Paper,1.1);
        const int Sleeping=int(N(TEXT("asleep")));
        FString Rest=Sleeping?TEXT("Resting   /"):TEXT("All crew awake");
        for (int I=0;I<3;++I) if (Sleeping&(1<<I)) Rest+=FString::Printf(TEXT("  %02d"),I+1);
        Text(524,295,Rest,Muted,1.04,190);
        const auto Gauge=[&](float X,float Y,const TCHAR* Name,FString Value,int Alert){
            Text(X,Y,Value,All&Alert?Gold:Paper,1.58,211);
            Text(X,Y+33,Name,Muted,1.04);
        };
        Gauge(30,337,TEXT("Cabin pressure"),FString::Printf(TEXT("%.2f kPa"),N(TEXT("airPa"))*.001),sitara::Pressure);
        Gauge(272,337,TEXT("Oxygen"),FString::Printf(TEXT("%.2f kPa"),N(TEXT("o2Pa"))*.001),sitara::LowOxygen);
        Gauge(502,337,TEXT("Carbon dioxide"),FString::Printf(TEXT("%.1f Pa"),N(TEXT("co2Pa"))),sitara::HighCO2);
        Gauge(30,428,TEXT("Drinking water"),FString::Printf(TEXT("%.2f kg"),N(TEXT("waterKg"))),sitara::WaterReserve);
        Gauge(272,428,TEXT("Bottled oxygen"),FString::Printf(TEXT("%.2f kg"),N(TEXT("oxygenKg"))),sitara::OxygenReserve);
        Gauge(502,428,TEXT("Scrubber capacity"),FString::Printf(TEXT("%.2f kg"),N(TEXT("scrubKg"))),sitara::SorbentLow);
    } else {
        Bar(30,101,684,392,FLinearColor(.002,.004,.007));
        Bar(85,220,45,3,Gold);
        Text(84,245,TEXT("Instruments offline"),Paper,1.96);
        Text(85,302,(Bits&sitara::BusDevice)?TEXT("Check the reserve selector and solar feed."):
            TEXT("Close the main bus to restore instrument power."),Gold,1.26,585);
        Text(85,343,TEXT("The mechanical switches remain available."),Muted,1.14);
    }
    Text(779,94,TEXT("03    SWITCHES"),Muted,1.08);
    Text(1013,94,TEXT("POSITION"),Muted,1.01);
    for (int I=0;I<Rows;++I) {
        const auto& B=Breakers[I];
        const bool Focus=I==Mode.CircuitRow,On=(Bits&B.Id)!=0;
        const bool Locked=Inhibit(S,B.Id)!=nullptr;
        const int Y=RackY+PitchY*I;
        if (Focus) {
            Bar(RackX,Y,358,PitchY,FLinearColor(.104,.056,.031));
            Bar(RackX,Y,3,PitchY,Gold);
        } else Line(RackX+14,Y+PitchY-1,339);
        Text(785,Y+13,B.Label,Focus?Gold:Locked?Muted:Paper,1.17,205);
        const FLinearColor C=Locked || !Powered?Muted:On?Light:Paper;
        Bar(1009,Y+14,39,20,Rail);
        Bar(On?1029:1012,Y+17,16,14,C);
        Text(1061,Y+13,On?TEXT("ON"):TEXT("OFF"),C,1.08);
    }
    Line(28,522,1096);
    const auto* Lock=Inhibit(S,Mode.SelectedCircuit());
    const auto Alert=Mode.SystemAlert();
    Text(30,542,Alert.IsEmpty()?TEXT("No cautions"):Alert,All?Gold:Light,1.17,223);
    const FString Hint=Mode.bBreakerGuard?TEXT("Cut power to the cabin?   Enter again to confirm.   Esc to cancel."):
        !Mode.Feedback.IsEmpty()?Mode.Feedback:Lock?FString(Lock):FString(Breakers[Mode.CircuitRow].Purpose);
    Text(267,542,Hint,Mode.bBreakerGuard||!Mode.Feedback.IsEmpty()?Gold:Paper,1.13,650);
    Bar(945,530,179,44,Fresh && Powered?FLinearColor(.17,.073,.017):Shade);
    Text(960,542,TEXT("Z    Acknowledge"),Fresh && Powered?Gold:Muted,1.05);
    Text(30,588,TEXT("Up / down   Select      Enter   Switch      Space   Pause      1 2 3   Speed      F4   Return"),Muted,1.02);
    Text(813,588,TEXT("D-pad    A   Switch    X   Ack    B   Back"),Muted,1.02,309);
}
