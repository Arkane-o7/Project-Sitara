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
        Text(174,TEXT("V  Exterior     Enter  Skip walk"),Amber);
        FString Next=TEXT("Follow deck arrows to the tower lift");
        if (Direction!=0) Next=Direction>0 ? TEXT("Riding to the crew arm   /   T  Turn around") : TEXT("Returning to the launch deck");
        else if (Lift) Next=Height>0 ? TEXT("Step out onto the arm   /   F  Ride down") : TEXT("F  Ride up to the crew arm");
        else if (Zone==TEXT("hatch")) Next=TEXT("F  Board with assistance");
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
    else if (!Data->GetBoolField(TEXT("checked"))) Next=TEXT("Enter  Acknowledge readiness");
    else if (Phase==TEXT("COUNTDOWN")) Next=Hold?TEXT("H  Release hold"):TEXT("H  Hold countdown");
    else if (Phase==TEXT("FAILED")) Next=Data->GetStringField(TEXT("cause"));
    else if (Phase!=TEXT("PAD")) Next=Phase==TEXT("ORBIT")?TEXT("Orbit verified"):TEXT("Automatic flight");
    const bool Error=!Mode->Feedback.IsEmpty();
    Text(Canvas->SizeY/Scale-80,Error?Mode->Feedback:Next,Error?Amber:White,1.18f);
    Text(Canvas->SizeY/Scale-49,TEXT("Space  Pause     1 2 3  Rate     C  Camera     Drag  Orbit     R  Scale rig     Tab  HUD"),White);
}
