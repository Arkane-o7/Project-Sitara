#include "SitaraMode.h"
#include "Dom/JsonObject.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/World.h"

void ASitaraHUD::DrawHUD()
{
    Super::DrawHUD();
    auto* Mode=GetWorld()->GetAuthGameMode<ASitaraMode>();
    if (!Mode || !Mode->bShowHud || !Canvas) return;
    const auto& Data=Mode->State;
    const float Scale=FMath::Clamp(FMath::Min(Canvas->SizeX/1280.f,Canvas->SizeY/720.f),.78f,2.5f);
    const auto White=FLinearColor(.86f,.92f,.99f), Amber=FLinearColor(1,.45f,.13f);
    const float Left=32.f*Scale;
    const auto Panel=FLinearColor(.005f,.012f,.022f,.88f);
    const bool Orbit=Data && !Mode->bShowRig && Data->GetBoolField(TEXT("bound"))
        && !Data->HasTypedField<EJson::Null>(TEXT("releaseTick"));
    const bool Seated=Mode->bInCabin && !Mode->bShowRig && Data;
    if (Seated) {
        const auto Access=Data->GetObjectField(TEXT("access"));
        const int Seat=static_cast<int>(Data->GetNumberField(TEXT("crew")));
        const int Belts=static_cast<int>(Access->GetNumberField(TEXT("restraints")));
        const double Door=Access->GetNumberField(TEXT("door"));
        const bool Locked=Access->GetBoolField(TEXT("sealed"));
        const bool Held=Data->GetBoolField(TEXT("hold"));
        const auto Phase=Data->GetStringField(TEXT("phase"));
        const float Base=Canvas->SizeY-86*Scale;
        auto Line=[&](float X,float Y,const FString& Value,FLinearColor Colour,float Size=1.f) {
            DrawText(Value,Colour,X,Y,GEngine->GetMediumFont(),Scale*Size*1.08f);
        };
        DrawRect(Panel,14*Scale,14*Scale,350*Scale,68*Scale);
        const bool Port=Mode->Port!=0;
        const FString View=Port?(Mode->Port<0?TEXT("LEFT WINDOW"):TEXT("RIGHT WINDOW")):
            FString::Printf(TEXT("SEAT 0%d    /    CABIN RECONSTRUCTION"),Seat);
        Line(Left,26*Scale,View,Amber);
        Line(Left,50*Scale,FString::Printf(TEXT("T%+.1f s     %s     %.1fx"),Data->GetNumberField(TEXT("met")),
            Data->GetBoolField(TEXT("paused"))?TEXT("PAUSED"):Held?TEXT("HOLD"):*Phase.ToUpper(),
            Data->GetNumberField(TEXT("rate"))),White);
        FString Next;
        if (Phase==TEXT("pad")) {
            if (Door!=0) Next=FString::Printf(TEXT("%s    %.0f%% open"),
                Door>0?TEXT("Opening"):TEXT("Closing"),Access->GetNumberField(TEXT("travel"))*100);
            else if (!(Belts & (1<<(Seat-1)))) Next=TEXT("B  Secure this restraint");
            else if (!Locked) Next=TEXT("O  Close the pressure hatch and outer cover");
            else if (Belts!=7) Next=Access->GetNumberField(TEXT("assist"))?
                TEXT("Waiting for crew restraints"):TEXT("Q  Select loose belt     B  Secure");
            else Next=Data->GetBoolField(TEXT("checked"))?TEXT("Enter  Start count"):TEXT("Enter  Confirm ready");
        }
        else if (Phase==TEXT("countdown")) Next=Held?TEXT("H  Resume countdown"):TEXT("H  Hold count");
        else Next=Phase==TEXT("failed")?Data->GetStringField(TEXT("cause")):TEXT("Flight instruments   /   Spherical altitude and inertial speed");
        if (Port && (static_cast<uint32>(Data->GetNumberField(TEXT("attached")))&64u))
            Next=TEXT("Shroud covers the window until separation.   X  Return to instruments");
        if (!Mode->Feedback.IsEmpty()) Next=Mode->Feedback;
        DrawRect(Panel,14*Scale,Base,765*Scale,74*Scale);
        Line(Left,Base+11*Scale,Next,White,1.14);
        Line(Left,Base+41*Scale,TEXT("Q  Crew     X  Seat / exterior     Z  Window     Arrows  Look     Home  Centre     Tab  HUD"),Amber);
        return;
    }
    DrawRect(Panel,14*Scale,14*Scale,336*Scale,(Orbit?263.f:Mode->bShowRig?236.f:206.f)*Scale);
    DrawRect(Amber,14*Scale,14*Scale,44*Scale,3*Scale);
    DrawRect(Panel,14*Scale,Canvas->SizeY-94*Scale,735*Scale,80*Scale);
    auto Text=[&](float Y,const FString& Line,FLinearColor Colour,float Size=1.f) {
        DrawText(Line,Colour,Left,Y*Scale,GEngine->GetMediumFont(),Scale*Size*1.12f);
    };
    Text(30,Mode->bCatchingUp?TEXT("CLOCK CATCHING UP"):TEXT("S I T A R A     /     GAGANYAAN"),Amber,1.15f);
    if (!Data) { Text(74,Mode->Feedback,White); return; }
    if (Mode->bOnFoot && !Mode->bShowRig) {
        const auto Access=Data->GetObjectField(TEXT("access"));
        const auto& Feet=Access->GetArrayField(TEXT("feet"));
        const double Height=Feet[2]->AsNumber();
        const FString Zone=Access->GetStringField(TEXT("zone"));
        const double Direction=Access->GetNumberField(TEXT("direction"));
        const bool Lift=Zone==TEXT("lift");
        Text(64,TEXT("SECOND LAUNCH PAD     /     ")+Zone.ToUpper(),White);
        Text(101,FString::Printf(TEXT("%5.2f m    above deck"),Height),White,1.24);
        Text(136,Data->GetBoolField(TEXT("paused"))?TEXT("Paused"):
             FString::Printf(TEXT("Mission clock    %.2fx"),Data->GetNumberField(TEXT("rate"))),White);
        Text(174,Access->GetBoolField(TEXT("sealed"))?TEXT("V  Exterior     Enter  Skip walk"):TEXT("V  Exterior     O  Access covers"),Amber);
        FString Next=TEXT("Follow deck arrows to the tower lift");
        if (Direction!=0) Next=Direction>0 ? TEXT("Riding to the crew arm   /   T  Turn around") : TEXT("Returning to the launch deck");
        else if (Lift) Next=Height>0 ? TEXT("Step out onto the arm   /   F  Ride down") : TEXT("F  Ride up to the crew arm");
        else if (Zone==TEXT("hatch")) {
            const double Door=Access->GetNumberField(TEXT("door"));
            Next=Door!=0?FString::Printf(TEXT("%s    %.0f%% open"),Door>0?TEXT("Opening"):TEXT("Closing"),
                100*Access->GetNumberField(TEXT("travel"))):
                Access->GetBoolField(TEXT("sealed"))?TEXT("O  Open both covers     F  Board with assistance"):
                TEXT("F  Enter the capsule     O  Close covers");
        }
        else if (Height>0) Next=TEXT("Cross the access arm to the capsule");
        Text(Canvas->SizeY/Scale-80,Mode->Feedback.IsEmpty()?Next:Mode->Feedback,White,1.18f);
        Text(Canvas->SizeY/Scale-49,TEXT("WASD  Walk     Arrows  Look     T  Turn     F  Use     Space  Pause     1 2 3  Rate"),White);
        return;
    }
    const double Time=Data->GetNumberField(TEXT("met"));
    const FString Phase=Data->GetStringField(TEXT("phase")).ToUpper();
    const bool Hold=Data->GetBoolField(TEXT("hold"));
    Text(62,FString::Printf(TEXT("T%+.2f s    %s    %.2fx    %s"),Time,*Phase,Data->GetNumberField(TEXT("rate")),
         Data->GetBoolField(TEXT("paused")) ? TEXT("PAUSE") : (Hold ? TEXT("HOLD") : TEXT(""))),White);
    Text(110,FString::Printf(TEXT("ALT     %8.3f km   sphere"),Data->GetNumberField(TEXT("altitude"))/1000),White);
    Text(135,FString::Printf(TEXT("VEL     %8.1f m/s   inertial"),Data->GetNumberField(TEXT("speed"))),White);
    Text(160,FString::Printf(TEXT("MASS  %8.0f kg"),Data->GetNumberField(TEXT("mass"))),White);
    Text(185,FString::Printf(TEXT("Q         %8.2f kPa"),Data->GetNumberField(TEXT("dynamic"))/1000),White);
    if (Mode->bShowRig) Text(225,TEXT("CAL 01    /    1 m gauge"),Amber);
    else if (Orbit) {
        Text(225,FString::Printf(TEXT("Pe %.1f    Ap %.1f km"),Data->GetNumberField(TEXT("perigee"))/1000,
              Data->GetNumberField(TEXT("apogee"))/1000),Amber);
        Text(250,FString::Printf(TEXT("Quiet coast   %.4f turns"),Data->GetNumberField(TEXT("turns"))),White);
    }
    FString Next=TEXT("Enter  Start countdown");
    if (!Data->GetBoolField(TEXT("boarded"))) Next=TEXT("V  Walk the pad     Enter  Board and secure crew");
    else if (!Data->GetBoolField(TEXT("checked"))) Next=TEXT("X  Cockpit     Enter  Acknowledge readiness");
    else if (Phase==TEXT("COUNTDOWN")) Next=Hold?TEXT("H  Release hold"):TEXT("H  Hold countdown");
    else if (Phase==TEXT("FAILED")) Next=Data->GetStringField(TEXT("cause"));
    else if (Phase!=TEXT("PAD")) Next=Phase==TEXT("ORBIT")?TEXT("Orbit verified"):TEXT("Automatic flight");
    const bool Error=!Mode->Feedback.IsEmpty();
    Text(Canvas->SizeY/Scale-80,Error?Mode->Feedback:Next,Error?Amber:White,1.18f);
    Text(Canvas->SizeY/Scale-49,TEXT("Space  Pause     1 2 3  Rate     C  Camera     X  Cockpit     R  Scale rig     Tab  HUD"),White);
}
