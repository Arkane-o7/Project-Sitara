#include "SitaraMode.h"
#include "Study.h"
#include "Dom/JsonObject.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/World.h"

void ASitaraHUD::DrawHUD()
{
    Super::DrawHUD();
    auto* Mode=GetWorld()->GetAuthGameMode<ASitaraMode>();
    if (!Mode || !Canvas) return;
    if (Mode->Title) {DrawTitle(*Mode);return;}
    if (Mode->Files && Mode->State) {DrawFiles(*Mode);return;}
    if (Mode->bSystems && Mode->State) {DrawSystems(*Mode);return;}
    if (Mode->bReturnDesk && !Mode->Replay && !Mode->Study && Mode->State &&
        Mode->State->HasTypedField<EJson::Object>(TEXT("returnDesk"))) {DrawReturn(*Mode);return;}
    if (Mode->bGuide && !Mode->Replay && !Mode->Study && Mode->State) {DrawGuide(*Mode);return;}
    if (Mode->bRadio && !Mode->Replay && !Mode->Study && Mode->State) {DrawRadio(*Mode);return;}
    if (!Mode->bShowHud) return;
    if (Mode->Replay && !Mode->Study && !Mode->bMixOpen) {
        if (Mode->Globe) DrawMap(*Mode);
        DrawReplay(*Mode);
        return;
    }
    const auto& Data=Mode->State;
    const float Scale=FMath::Clamp(FMath::Min(Canvas->SizeX/1280.f,Canvas->SizeY/720.f),.78f,2.5f);
    const auto White=FLinearColor(.86f,.92f,.99f), Amber=FLinearColor(1,.45f,.13f);
    const float Left=32.f*Scale;
    const auto Panel=FLinearColor(.005f,.012f,.022f,.88f);
    if (Mode->bMixOpen) {
        const float W=Canvas->SizeX/Scale,H=Canvas->SizeY/Scale;
        const float X=(W-480.f)/2,Y=FMath::Max(6.f,(H-442.f)/2);
        const auto Line=[&](float A,float B,const FString& Value,FLinearColor Colour,float Size=1.f) {
            DrawText(Value,Colour,(X+A)*Scale,(Y+B)*Scale,GEngine->GetMediumFont(),Scale*Size);
        };
        const auto Box=[&](float A,float B,float L,float D,FLinearColor C) {
            DrawRect(C,(X+A)*Scale,(Y+B)*Scale,L*Scale,D*Scale);
        };
        Box(0,0,480,442,FLinearColor(.005,.016,.028,.965));
        Box(0,0,74,3,Amber);
        Line(22,19,TEXT("S O U N D     /     REHEARSAL"),Amber,1.18);
        Line(22,49,Mode->HasAudio()?(Mode->bMuted?TEXT("Muted   /   M to unmute"):
            TEXT("Live mix   /   M to mute")):TEXT("Audio unavailable   /   Captions independent"),White);
        const TCHAR* Label[]={TEXT("Master"),TEXT("Airborne"),TEXT("Structure"),TEXT("Breathing"),
            TEXT("Ambience"),TEXT("Quiet mix"),TEXT("Mono"),TEXT("Sound captions")};
        const int Rows[]={0,1,2,3,6,8,9};
        for (int I=0;I<8;I++) {
            const float B=91+I*35;
            const bool Chosen=I==Mode->MixRow;
            if (Chosen) Box(12,B-7,456,32,FLinearColor(.16,.066,.023));
            const double Value=I==7?double(Mode->bCaptions):Mode->Levels[Rows[I]];
            Line(23,B,Label[I],Chosen?Amber:White,1.04);
            if (I<5) {
                Box(210,B+7,175,4,FLinearColor(.075,.123,.18));
                Box(210,B+7,175*Value,4,Chosen?Amber:White);
                Line(407,B,FString::Printf(TEXT("%.0f%%"),100*Value),White);
            } else Line(407,B,Value>.5?TEXT("On"):TEXT("Off"),Value>.5?Amber:White);
        }
        Line(22,384,TEXT("Up / down   Select      Left / right   Change      F7   Back"),White);
        Line(22,410,Mode->Replay?TEXT("Reviewing recording   /   F7 to return"):Data && Data->GetBoolField(TEXT("paused"))?TEXT("Paused    /    Space to resume"):
             TEXT("Mission continues    /    Space to pause"),Amber);
        return;
    }
    if (Data && Mode->Globe && !Mode->Study) {DrawMap(*Mode);return;}
    if (!Mode->Study && Mode->AtYard()) {DrawYard(*Mode);return;}
    if (Data && Mode->AtDesk()) {DrawDesk(*Mode);return;}
    if (Mode->Preparing()) {DrawPreparation(*Mode);return;}
    if (Data && !Mode->Study && Mode->InField()) {DrawField(*Mode);return;}
    if (!Mode->Study && !Mode->bShowRig && Data) {
        const bool Muted=Mode->bMuted || Mode->Levels[0]==0.;
        const FString Audio=Muted?TEXT("Muted    /    M"):TEXT("F7    Sound");
        DrawRect(Panel,Canvas->SizeX-227*Scale,14*Scale,213*Scale,33*Scale);
        DrawText(TEXT("U   Flight"),White,Canvas->SizeX-213*Scale,22*Scale,GEngine->GetMediumFont(),Scale);
        DrawText(Audio,Muted?Amber:White,Canvas->SizeX-125*Scale,22*Scale,GEngine->GetMediumFont(),Scale);
        if (Data->GetBoolField(TEXT("boarded"))) {
            const FString Alert=Mode->SystemAlert();
            const bool Warn=!Alert.IsEmpty();
            const float W=Warn?297.f:126.f;
            const float X=Canvas->SizeX-(227+W)*Scale;
            DrawRect(Panel,X,14*Scale,W*Scale,33*Scale);
            DrawText(Warn?TEXT("F4    ")+Alert:FString(TEXT("F4    Systems")),Warn?Amber:White,
                X+12*Scale,22*Scale,GEngine->GetMediumFont(),Scale);
            const auto Network=Data->GetObjectField(TEXT("network"));
            if (Network->GetBoolField(TEXT("active"))) {
                const bool Call=Network->GetStringField(TEXT("stage"))==TEXT("readback");
                DrawRect(Panel,X-115*Scale,14*Scale,115*Scale,33*Scale);
                DrawText(Call?TEXT("T    Reply"):TEXT("T    Radio"),Call?Amber:White,
                    X-102*Scale,22*Scale,GEngine->GetMediumFont(),Scale);
            }
        }
        if (Data->HasTypedField<EJson::Number>(TEXT("cutoff"))) {
            DrawRect(Panel,Canvas->SizeX-269*Scale,51*Scale,255*Scale,34*Scale);
            DrawText(FString::Printf(TEXT("TEST    /    Cutoff T+%.0f s"),Data->GetNumberField(TEXT("cutoff"))),
                Amber,Canvas->SizeX-254*Scale,59*Scale,GEngine->GetMediumFont(),Scale);
        }
        if (Data->GetNumberField(TEXT("branch"))>1) {
            const float Top=Data->HasTypedField<EJson::Number>(TEXT("cutoff"))?89:51;
            DrawRect(Panel,Canvas->SizeX-269*Scale,Top*Scale,255*Scale,34*Scale);
            DrawText(FString::Printf(TEXT("Branch %d    /    F6  Report"),int(Data->GetNumberField(TEXT("branch")))),
                White,Canvas->SizeX-254*Scale,(Top+8)*Scale,GEngine->GetMediumFont(),Scale);
        }
        if (!Mode->SoundCaption.IsEmpty()) {
            float Width=0,Height=0;
            GetTextSize(Mode->SoundCaption,Width,Height,GEngine->GetMediumFont(),Scale);
            const float X=(Canvas->SizeX-Width)*.5;
            DrawRect(Panel,X-12*Scale,Canvas->SizeY-136*Scale,Width+24*Scale,33*Scale);
            DrawText(Mode->SoundCaption,White,X,Canvas->SizeY-128*Scale,GEngine->GetMediumFont(),Scale);
        }
    }
    if (Mode->Study && Data) {
        const auto& Study=*Mode->Study;
        const auto& Pose=Study.Pose;
        const auto& Focus=Study.Parts[Pose.Index];
        const FLinearColor Ink(.006f,.021f,.037f,.95f),Mist(.46f,.62f,.76f),Sea(.24f,.84f,.74f);
        const float W=Canvas->SizeX/Scale,H=Canvas->SizeY/Scale;
        const auto Line=[&](float X,float Y,const FString& Value,FLinearColor Colour,float Size=1.f) {
            DrawText(Value,Colour,X*Scale,Y*Scale,GEngine->GetMediumFont(),Scale*Size*1.08f);
        };
        const auto Bar=[&](float X,float Y,float Width,float Height,FLinearColor Colour) {
            DrawRect(Colour,X*Scale,Y*Scale,Width*Scale,Height*Scale);
        };
        const TCHAR* Names[]={TEXT("Whole vehicle"),TEXT("West booster"),TEXT("East booster"),
            TEXT("Liquid core"),TEXT("Cryogenic stage"),TEXT("Service module"),TEXT("Crew module"),TEXT("Escape system")};
        const TCHAR* Views[]={TEXT("Exterior"),TEXT("Isolation"),TEXT("Section"),TEXT("Exploded"),TEXT("X-ray")};
        Bar(18,22,244,366,Ink);
        Bar(18,22,62,3,Amber);
        Line(35,39,Mode->PanelName+TEXT("    /    INSPECT"),Amber,1.10);
        Line(35,74,TEXT("A  D    Choose a component"),Mist);
        for (int I=0;I<Study.Parts.Num();++I) {
            const auto& Part=Study.Parts[I];
            const bool Chosen=I==Pose.Index;
            const float Y=109+I*34;
            if (Chosen) {
                Bar(18,Y-7,244,32,FLinearColor(.17f,.083f,.035f));
                Bar(18,Y-7,3,32,Amber);
            }
            Line(35,Y,I?Part.Id:TEXT("ALL"),Chosen?Amber:Mist,.95);
            Line(90,Y,I<UE_ARRAY_COUNT(Names)?Names[I]:Part.Label,Chosen?Amber:White);
            if (!Part.bAttached) Line(234,Y,TEXT("*"),Sea);
        }
        const float R=W-267;
        Bar(R-16,22,265,330,Ink);
        Line(R,39,FString::Printf(TEXT("T%+.1f s     %s"),Data->GetNumberField(TEXT("met")),
            Mode->Replay?TEXT("REPLAY"):Data->GetBoolField(TEXT("paused"))?TEXT("PAUSED"):Data->GetBoolField(TEXT("hold"))?TEXT("HOLD"):TEXT("LIVE")),Sea);
        Line(R,75,Focus.Label,White,1.10);
        Line(R,100,!Pose.Index?TEXT("Attached assembly"):Focus.bLanded?TEXT("*  Surface contact"):
            Focus.bAttached?TEXT("Attached"):Focus.bSuspended?TEXT("*  On the hook"):
            Focus.bPending?TEXT("*  Awaiting installation"):TEXT("*  Detached body"),Mist);
        Line(R,136,TEXT("Mass"),Mist);
        Line(R,160,TEXT("Propellant"),Mist);
        Line(R,184,TEXT("Outflow"),Mist);
        Line(R+96,136,FString::Printf(TEXT("%.1f kg"),Focus.Mass),White);
        Line(R+96,160,FString::Printf(TEXT("%.1f kg"),Focus.Store),White);
        Line(R+96,184,FString::Printf(TEXT("%.2f kg/s"),Focus.Flow),White);
        Line(R,220,TEXT("G1-based rehearsal"),Amber);
        Line(R,243,Study.LayerName()==TEXT("ejection")?TEXT("Estimated fit and impulse"):
            Study.LayerName()==TEXT("optics")?TEXT("Illustrative camera housings"):
            Focus.Id==TEXT("CM")?TEXT("Estimated crown, lines and gores"):
            Focus.Id==TEXT("SM")?TEXT("Estimated hinges and plumbing"):TEXT("Estimated layout and gauges"),Mist,.96);
        Line(R,276,TEXT("Geometry references"),White);
        Line(R,300,Focus.Evidence.Left(25),Mist,.90);
        if (Focus.Evidence.Len()>25) Line(R,322,Focus.Evidence.Mid(25),Mist,.90);
        if (Pose.Index && Pose.Mode!=4) {
            Bar(R-16,365,265,Pose.Mode==3?109:72,Ink);
            Line(R,378,TEXT("Q    Layer     G    Filter"),Mist);
            Line(R,405,Study.LayerName()+(Pose.bFilter?TEXT("    /    ONLY"):TEXT("")),Amber,1.06);
            if (Pose.Mode==3) Line(R,436,FString::Printf(TEXT("%.5f m²     model cut"),Study.Area),White);
        }
        const TCHAR* Purpose[]={TEXT("Carries the crew to orbit"),TEXT("Provides liftoff thrust"),
            TEXT("Provides liftoff thrust"),TEXT("Sustains the early climb"),TEXT("Accelerates to insertion"),
            TEXT("Manoeuvres in orbit"),TEXT("Houses and returns the crew"),TEXT("Pulls the cabin clear on abort")};
        Bar(18,401,244,73,Ink);
        Line(35,414,Pose.Index<UE_ARRAY_COUNT(Purpose)?Purpose[Pose.Index]:TEXT(""),White,.96);
        const double Length=Study.Bounds().GetSize().Z*.01;
        Line(35,441,FString::Printf(TEXT("%.2f m   /   %s"),Length,
            Pose.Mode==4 && !Pose.Index?TEXT("spread height"):TEXT("model height")),Mist);
        const float Span=W*Study.ScaleFraction;
        Bar(36,515,Span,2,Mist); Bar(35,510,2,12,Mist); Bar(35+Span,510,2,12,Mist);
        Line(35,527,FString::Printf(TEXT("%g m   /   focus plane"),Study.ScaleMetres),White,.93);
        if (Pose.Mode==3 || Pose.Mode==4) {
            Bar(R-16,488,265,77,Ink);
            const FString Orientation=FString::Printf(TEXT("E %+.2f    N %+.2f    U %+.2f"),
                Pose.Normal.Y,Pose.Normal.X,Pose.Normal.Z);
            Line(R,500,Pose.Mode==4?TEXT("Assembly spacing"):Orientation,Mist,.96);
            const float Amount=Pose.Mode==4?Pose.Spread:
                FMath::Clamp(.5+.5*Pose.Offset/FMath::Max(.01,Study.Limit()),0.,1.);
            Bar(R,539,229,3,Mist);
            Bar(R,539,229*Amount,3,Amber);
            Bar(R+229*Amount-4,530,8,21,Amber);
        }
        Bar(18,H-123, W-36,105,Ink);
        for (int I=0;I<5;++I) {
            const float X=35+I*139;
            Line(X,H-110,FString::Printf(TEXT("%d   %s"),I+1,Views[I]),Pose.Mode==I+1?Amber:White,1.02);
        }
        Line(W-530,H-110,TEXT("L  Solo     Backspace  Undo     Home  Reset     I  Return"),Sea);
        FString Hint=TEXT("Pick a visible part     /     *  Individual parts can be studied separately");
        if (Pose.Mode==3) Hint=FString::Printf(
            TEXT("Plane  %+.3f m     W S  Slide     X Y Z  Snap     F  Flip     K  Oblique     Shift + arrows  Tilt     Shift + W S  Fine"),Study.Plane);
        if (Pose.Mode==4) Hint=FString::Printf(TEXT("Spacing   %.0f%%       W S  Adjust spacing       1  Reassemble"),Pose.Spread*100.);
        if (!Study.Warning.IsEmpty()) Hint=Study.Warning;
        Line(35,H-79,Hint,White);
        Line(35,H-48,Mode->Replay?TEXT("Arrows or right drag  Orbit     Wheel or +/-  Zoom     Middle drag  Pan     I  Back to replay     Tab  Hide instruments"):
            TEXT("Arrows or right drag  Orbit     Wheel or +/-  Zoom     Middle drag  Pan     Space  Pause     Tab  Hide instruments"),Mist);
        return;
    }
    double HeightM=0,Speed=0,Range=0,RangeRate=0;
    const bool Detached=Mode->DetachedReadings(HeightM,Speed,Range,RangeRate);
    const bool Orbit=Data && !Detached && !Mode->bShowRig && Data->GetBoolField(TEXT("bound"))
        && !Data->GetBoolField(TEXT("intersects")) && !Data->HasTypedField<EJson::Null>(TEXT("releaseTick"));
    const bool Seated=Mode->bInCabin && !Mode->bShowRig && Data;
    const bool ManualClearance=Data && Data->GetObjectField(TEXT("range"))->GetBoolField(TEXT("manual"));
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
        static const TCHAR* Angles[]={TEXT(""),TEXT("CABIN WIDE"),TEXT("CENTRE SEAT"),TEXT("PORT SEAT"),
            TEXT("STARBOARD SEAT"),TEXT("PORT PROFILE"),TEXT("STARBOARD PROFILE")};
        const FString View=Mode->CrewLens?FString(Angles[Mode->CrewLens])+TEXT("   /   RECONSTRUCTION"):
            Port?(Mode->Port<0?TEXT("LEFT WINDOW"):TEXT("RIGHT WINDOW")):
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
        else if (Phase==TEXT("countdown") && Data->HasTypedField<EJson::Object>(TEXT("returnDesk")))
            Next=Held?TEXT("N  Pad escape     H  Resume countdown"):TEXT("N  Pad escape     H  Hold count");
        else if (Phase==TEXT("escape") || Phase==TEXT("reorient")) Next=TEXT("N  Escape instruments     F6  Report");
        else if (Phase==TEXT("countdown")) Next=Held?TEXT("H  Resume countdown"):TEXT("H  Hold count");
        else if (Phase==TEXT("orbit")) Next=TEXT("N  Return to Earth     G  Attitude     T  Radio     F4  Systems");
        else if (Data->HasTypedField<EJson::Object>(TEXT("returnDesk"))) Next=TEXT("N  Return and recovery     F6  Report");
        else if (Phase==TEXT("scrub")) Next=TEXT("Scrubbed    /    Flight director cancelled this attempt");
        else Next=Phase==TEXT("failed")?Data->GetStringField(TEXT("cause")):TEXT("Flight instruments   /   Spherical altitude and inertial speed");
        if (ManualClearance && (Held || (Phase==TEXT("pad") && Data->GetBoolField(TEXT("checked")))))
            Next=Data->GetObjectField(TEXT("range"))->GetBoolField(TEXT("needsReply"))?
                TEXT("Enter  Send cabin check to Crew systems"):TEXT("K  Flight director must clear the count");
        if (Port && (static_cast<uint32>(Data->GetNumberField(TEXT("attached")))&64u))
            Next=TEXT("Shroud covers the window until separation.   X  Return to instruments");
        if (!Mode->Feedback.IsEmpty()) Next=Mode->Feedback;
        DrawRect(Panel,14*Scale,Base,765*Scale,74*Scale);
        Line(Left,Base+11*Scale,Next,White,1.14);
        Line(Left,Base+41*Scale,(Mode->CrewLens || Port)?
            TEXT("Q  Crew   X  Instruments   Shift+X  Angle   Z  Window   Arrows  Look   K  Control   Tab  HUD"):
            TEXT("Q  Crew   X  Exterior   Shift+X  Angle   Z  Window   Arrows  Look   K  Control   Tab  HUD"),Amber);
        return;
    }
    const bool Counting=Data && Data->GetStringField(TEXT("phase"))==TEXT("countdown");
    DrawRect(Panel,14*Scale,14*Scale,336*Scale,(Orbit?263.f:(Counting||Mode->bShowRig)?237.f:206.f)*Scale);
    DrawRect(Amber,14*Scale,14*Scale,44*Scale,3*Scale);
    const bool CloseTower=Mode->FirstView()>=4 && Data;
    if (CloseTower)
        DrawRect(Panel,14*Scale,Canvas->SizeY-152*Scale,372*Scale,138*Scale);
    else
        DrawRect(Panel,14*Scale,Canvas->SizeY-94*Scale,886*Scale,80*Scale);
    auto Text=[&](float Y,const FString& Line,FLinearColor Colour,float Size=1.f) {
        DrawText(Line,Colour,Left,Y*Scale,GEngine->GetMediumFont(),Scale*Size*1.12f);
    };
    if (Mode->FirstView() && Data) {
        const int I=Mode->FirstView()-1;
        const TCHAR* Names[]={TEXT("INTEGRATION HALL"),TEXT("TRANSFER CURVE"),TEXT("PAD APPROACH"),
            TEXT("MOBILE SERVICE TOWER"),TEXT("LOWER GALLERIES"),
            TEXT("FLAME TRENCH"),TEXT("PARKED TOWER")};
        const TCHAR* Notes[]={TEXT("The high doors open in pairs to let PSLV pass."),
            TEXT("The estimated route runs from the hall on the left."),
            TEXT("HLVM3 and the crew remain on Second Pad."),
            TEXT("This tower rolls on 32 wheels."),
            TEXT("The lower galleries open wider."),TEXT("Unloaded inspection"),
            TEXT("Unloaded inspection")};
        static_assert(UE_ARRAY_COUNT(Names)==ASitaraMode::VisitCount);
        static_assert(UE_ARRAY_COUNT(Notes)==ASitaraMode::VisitCount);
        Text(30,FString::Printf(TEXT("FIRST PAD    /    %d OF %d"),I+1,ASitaraMode::VisitCount),Amber,1.15f);
        Text(64,Names[I],White,1.15f);
        Text(108,TEXT("SECOND PAD    /    HLVM3"),Amber);
        Text(136,FString::Printf(TEXT("T%+.2f s     %s"),Data->GetNumberField(TEXT("met")),
            Data->GetBoolField(TEXT("paused"))?TEXT("Paused"):TEXT("Prelaunch")),White);
        Text(164,FString::Printf(TEXT("Stack mass     %.1f t"),Data->GetNumberField(TEXT("mass"))/1000.),White);
        if (CloseTower) {
            const float Y=Canvas->SizeY/Scale;
            Text(Y-141,Notes[I],White,1.14f);
            const TCHAR* Details[]={TEXT("The enclosure is empty."),TEXT("The launch platform passes below."),
                TEXT("The trench depth is estimated."),TEXT("Blue tower about 157 m down track.")};
            static_assert(UE_ARRAY_COUNT(Details)==ASitaraMode::VisitCount-3);
            Text(Y-117,Details[I-3],White);
            Text(Y-91,TEXT("F  Next view      C  Second Pad"),Amber);
            Text(Y-67,TEXT("Arrows  Look      +/-  Zoom      Home  Reset"),Amber);
            Text(Y-43,TEXT("Space  Pause      Tab  HUD"),Amber);
            return;
        }
        Text(Canvas->SizeY/Scale-80,Notes[I],White,1.14f);
        Text(Canvas->SizeY/Scale-49,TEXT("F  Next view     C  Second Pad     Arrows  Look     +/-  Zoom     Home  Reset     Space  Pause     Tab  HUD"),Amber);
        return;
    }
    const FString Header=Mode->PanelName+TEXT("     /     GAGANYAAN");
    const TCHAR* Titles[]={*Header,TEXT("VIRTUAL    /    CREW BRIDGE"),
        TEXT("VIRTUAL    /    CRYO ARM"),TEXT("VIRTUAL    /    GROUND LEADS"),TEXT("VIRTUAL    /    LAUNCH TABLE")};
    Text(30,Mode->bCatchingUp?TEXT("CLOCK CATCHING UP"):Mode->FlightView()?Mode->FlightLabel():FString(Titles[Mode->ServiceView()]),Amber,1.15f);
    if (!Data) { Text(74,Mode->Feedback,White); return; }
    if (Mode->bOnFoot && !Mode->bShowRig) {
        const auto Access=Data->GetObjectField(TEXT("access"));
        const auto& Feet=Access->GetArrayField(TEXT("feet"));
        const double Height=Feet[2]->AsNumber();
        const FString Zone=Access->GetStringField(TEXT("zone"));
        const double Direction=Access->GetNumberField(TEXT("direction"));
        const bool Lift=Zone==TEXT("lift");
        Text(64,Lift?FString(TEXT("SECOND PAD    /    LIFT ESTIMATE")):
             TEXT("SECOND LAUNCH PAD     /     ")+Zone.ToUpper(),White);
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
        Text(Canvas->SizeY/Scale-49,TEXT("WASD  Walk     Arrows  Look     T  Turn     F  Use     I  Inspect     Space  Pause     1 2 3  Rate"),White);
        return;
    }
    const double Time=Data->GetNumberField(TEXT("met"));
    const FString Phase=Data->GetStringField(TEXT("phase")).ToUpper();
    const bool Hold=Data->GetBoolField(TEXT("hold"));
    Text(62,FString::Printf(TEXT("T%+.2f s    %s    %.2fx    %s"),Time,*Phase,Data->GetNumberField(TEXT("rate")),
         Data->GetBoolField(TEXT("paused")) ? TEXT("PAUSE") : (Hold ? TEXT("HOLD") : TEXT(""))),White);
    if (Detached) {
        Text(110,FString::Printf(TEXT("ALT     %8.3f km   sphere"),HeightM/1000.),White);
        Text(135,FString::Printf(TEXT("VEL     %8.1f m/s   inertial"),Speed),White);
        Text(160,Range<1000.?FString::Printf(TEXT("Stack range     %.1f m"),Range):
            FString::Printf(TEXT("Stack range     %.3f km"),Range/1000.),Amber);
        Text(185,FString::Printf(TEXT("Range rate     %+.1f m/s"),RangeRate),White);
    }
    else {
        const bool Suspended=Data->GetObjectField(TEXT("rig"))->HasTypedField<EJson::String>(TEXT("start"));
        const auto Terrain=Suspended && Data->HasTypedField<EJson::Object>(TEXT("terrain"))?
            Data->GetObjectField(TEXT("terrain")):nullptr;
        if (Terrain && Terrain->GetStringField(TEXT("surface"))==TEXT("land"))
            Text(110,FString::Printf(TEXT("Centre above terrain   %.2f m"),Terrain->GetNumberField(TEXT("height"))),White);
        else Text(110,FString::Printf(TEXT("ALT     %8.3f km   sphere"),Data->GetNumberField(TEXT("altitude"))/1000),White);
        if (Suspended) {
            const auto& Relative=Data->GetArrayField(TEXT("relative"));
            const auto& Wind=Data->GetArrayField(TEXT("wind"));
            const double Vertical=Data->GetNumberField(TEXT("vertical"));
            double Speed2=0;
            for(int I=0;I<3;I++) Speed2+=FMath::Square(Relative[I]->AsNumber()+Wind[I]->AsNumber());
            const double Horizontal=FMath::Sqrt(FMath::Max(0.,Speed2-Vertical*Vertical));
            Text(135,FString::Printf(TEXT("UP      %+8.2f m/s   vertical"),Vertical),White);
            Text(160,FString::Printf(TEXT("GND    %8.2f m/s   horizontal"),Horizontal),White);
        }
        else {
            Text(135,FString::Printf(TEXT("VEL     %8.1f m/s   inertial"),Data->GetNumberField(TEXT("speed"))),White);
            Text(160,FString::Printf(TEXT("MASS  %8.0f kg"),Data->GetNumberField(TEXT("mass"))),White);
        }
        Text(185,FString::Printf(TEXT("Q         %8.2f kPa"),Data->GetNumberField(TEXT("dynamic"))/1000),White);
        if (Mode->bShowRig) Text(225,TEXT("CAL 01    /    1 m gauge"),Amber);
        else if (Phase==TEXT("COUNTDOWN")) {
            Text(225,FString::Printf(TEXT("Crew arm   %d%%     Services   %d%%"),
                int(Data->GetNumberField(TEXT("arm"))*100.),int(Data->GetNumberField(TEXT("umbilical"))*100.)),Amber);
        }
        else if (Orbit) {
            Text(225,FString::Printf(TEXT("Pe %.1f    Ap %.1f km"),Data->GetNumberField(TEXT("perigee"))/1000,
                  Data->GetNumberField(TEXT("apogee"))/1000),Amber);
            if (Data->HasTypedField<EJson::Null>(TEXT("quietTick"))) Text(250,TEXT("Osculating orbit"),White);
            else Text(250,FString::Printf(TEXT("Quiet coast   %.4f turns"),Data->GetNumberField(TEXT("turns"))),White);
        }
    }
    FString Next=TEXT("Enter  Start countdown     K  Mission control");
    if (Phase==TEXT("RECOVERED")) Next=TEXT("Crew recovered     N  Summary     F6  Flight report     F8  Replay");
    else if (Phase==TEXT("COUNTDOWN") && Data->HasTypedField<EJson::Object>(TEXT("returnDesk")))
        Next=Hold?TEXT("N  Pad escape     H  Resume countdown"):TEXT("N  Pad escape     H  Hold count");
    else if (Phase==TEXT("ESCAPE") || Phase==TEXT("REORIENT")) Next=TEXT("N  Escape instruments     F6  Report");
    else if (Phase!=TEXT("ORBIT") && Data->HasTypedField<EJson::Object>(TEXT("returnDesk"))) Next=TEXT("N  Return and recovery     F6  Report");
    else if (Mode->CanPrepare()) Next=TEXT("A  Suit up     Enter  Board     V  Walk     F  First Pad     E  Engineer     K  Control");
    else if (!Data->GetBoolField(TEXT("boarded"))) Next=TEXT("V  Crew walk     Enter  Board     F  First Pad     E  Engineer     K  Mission control");
    else if (!Data->GetBoolField(TEXT("checked"))) Next=TEXT("X  Cockpit     Enter  Acknowledge readiness     K  Mission control");
    else if (Phase==TEXT("COUNTDOWN")) Next=Hold?TEXT("H  Release hold"):TEXT("H  Hold countdown");
    else if (Phase==TEXT("SCRUB")) Next=TEXT("Scrubbed    /    Flight director cancelled this attempt");
    else if (Phase==TEXT("FAILED") && Data->HasTypedField<EJson::Object>(TEXT("escape")))
        Next=Data->GetStringField(TEXT("cause"))==TEXT("land-impact")?
            TEXT("Inland impact. Sea recovery unavailable.    F6  Report     F8  Replay"):
            Data->GetStringField(TEXT("cause")).Replace(TEXT("-"),TEXT(" "))+TEXT("     F6  Report");
    else if (Phase==TEXT("FAILED")) Next=Data->GetObjectField(TEXT("home"))->HasTypedField<EJson::Null>(TEXT("start")) && Data->GetBoolField(TEXT("intersects"))?
        TEXT("Insertion failed. The orbit intersects Earth.    F6  Flight report"):
        Data->GetStringField(TEXT("cause"))+TEXT("     F6  Flight report");
    else if (Phase!=TEXT("PAD")) Next=Phase==TEXT("ORBIT")?TEXT("Orbit verified     N  Return     G  Attitude     T  Radio     F4  Systems     F6  Report"):TEXT("Automatic flight");
    if (ManualClearance && (Hold || (Phase==TEXT("PAD") && Data->GetBoolField(TEXT("checked")))))
        Next=Data->GetObjectField(TEXT("range"))->GetBoolField(TEXT("needsReply"))?
            TEXT("Enter  Send cabin check to Crew systems"):TEXT("K  Flight director must clear the count");
    if (Mode->FlightView()) Next=TEXT("Virtual mount    /    Y  Next lens     +/-  Zoom     Home  Reset     C  Return to crew");
    if (Mode->bDirected) Next+=TEXT("     /     Cinematic     P  Manual");
    else if (Next.Len()<74) Next+=TEXT("     P  Cinematic");
    if (Mode->TrackEnded()) Next=TEXT("Camera reached the surface    /    Following the crew");
    const bool Error=!Mode->Feedback.IsEmpty();
    Text(Canvas->SizeY/Scale-80,Error?Mode->Feedback:Next,Error?Amber:White,1.18f);
    Text(Canvas->SizeY/Scale-49,Time<=60.?
        TEXT("Space  Pause     1 2 3  Rate     C  View     Y  Flight     G  Arms     J  Table     X  Cockpit     I  Inspect     L  Map     Tab  HUD"):
        TEXT("Space  Pause     1 2 3  Rate     C  Camera     Y  Flight views     X  Cockpit     I  Inspect     L  Map     Tab  HUD"),White);
}
