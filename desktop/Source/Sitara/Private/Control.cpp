#include "SitaraMode.h"
#include "Dom/JsonObject.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"
#include "InputCoreTypes.h"
#include "InputKeyEventArgs.h"
#include "Misc/Paths.h"
#include "Misc/FileHelper.h"
#include "UnrealClient.h"
#include "sitara/api.h"
#include "ControlReadout.h"
#include "LaunchRoom.h"
#include "RecoveryWatch.h"

namespace {
const TCHAR* GraphNames[]={TEXT(""),TEXT("Sphere altitude   /   km"),TEXT("Inertial speed   /   m/s"),
    TEXT("Dynamic pressure   /   kPa"),TEXT("Stack mass   /   t"),TEXT("Thrust   /   kN"),
    TEXT("Pad wind   /   m/s"),TEXT("Propellant flow   /   kg/s"),
    TEXT("Cabin pressure   /   kPa"),TEXT("CO2   /   Pa"),TEXT("Oxygen   /   kPa"),
    TEXT("Charge   /   %"),TEXT("Load   /   W"),TEXT("Temperature   /   K")};
const TCHAR* WindNames[]={TEXT("East wind   /   m/s"),TEXT("North wind   /   m/s"),
    TEXT("Wind at 2 km   /   m/s"),TEXT("Wind at 6 km   /   m/s"),TEXT("Shear to 2 km   /   m/s"),
    TEXT("Cloud column   /   %")};
const TCHAR* TrackGraphs[]={TEXT(""),TEXT("Latitude   /   deg"),TEXT("Longitude   /   deg"),
    TEXT("Altitude   /   km"),TEXT("Speed   /   m/s"),TEXT("Radial   /   m"),TEXT("Transverse   /   m"),
    TEXT("Normal   /   m"),TEXT("Velocity error   /   m/s")};
const double TrackFactors[]={1,1e-6,1e-6,1e-5,.001,.01,.01,.01,.001};
const double Factors[]={1,1e-5,.001,.001,.001,.001,.001,.001,.001,.01,.001,.001,.1,.01};
}

bool ASitaraMode::AtYard() const {
    return State && State->HasTypedField<EJson::Object>(TEXT("yard")) &&
        State->GetObjectField(TEXT("yard"))->GetBoolField(TEXT("live"));
}

bool ASitaraMode::AtDesk() const {
    if (Replay || !State || AtYard() || InField()) return false;
    const int Job=int(State->GetNumberField(TEXT("role")));
    return Job==SI_DIRECTOR || Job==SI_ENGINEER || Job==SI_CREW_SYSTEMS || Job==SI_WEATHER || Job==SI_DYNAMICS ||
        (Job==SI_COMMS && bRoom && !bRadio) || (Job==SI_RECOVERY && bRoom && !bReturnDesk);
}

bool ASitaraMode::DeskInput(APlayerController* PC,float Seconds) {
    const auto Hit=[PC](FKey Key){return PC->WasInputKeyJustPressed(Key);};
    const auto Station=[this](int Id){
        const int Seat=Id==SI_DIRECTOR?2:Id==SI_CREW_SYSTEMS?6:Id==SI_WEATHER?7:Id==SI_DYNAMICS?8:Id==SI_RECOVERY?10:3;
        if (int(State->GetNumberField(TEXT("role")))==Id) {
            if (InRoom()) Room->Focus(Seat);
            return;
        }
        if (Issue(SI_ROLE,Id)) {
            bShowRig=false;bShowHud=true;bScrubPrompt=false;
            if (Id==SI_RECOVERY) {
                bReturnDesk=!bRoom;
                bDirected=bInCabin=false;
                bResetReceiver=true;
                View=ReturnRow=0;
                ReturnConfirm=ReturnDial=-1;
                if (bRoom) {RecoveryOrder.Reset();Room->Focus(Seat);}
                SetReplayMouse(bReturnDesk);
            }
            else if (Id==SI_PILOT) bRoom=false;
            else if (InRoom()) Room->Focus(Seat);
            bTrackOrbit=false;
            Channel=Id==SI_DYNAMICS?5:(Id==SI_CREW_SYSTEMS || Id==SI_WEATHER)?8:6;
            FrozenPlot.Reset();Cursor=0;
        }
    };
    const bool Here=AtDesk();
    const bool Recovery=Here && int(State->GetNumberField(TEXT("role")))==SI_RECOVERY;
    if (Recovery && (Hit(EKeys::B) || Hit(EKeys::N) || Hit(EKeys::Escape) ||
                     Hit(EKeys::Gamepad_RightThumbstick) || Hit(EKeys::Gamepad_FaceButton_Right))) {
        bRoom=false;
        bReturnDesk=bShowHud=true;
        ReturnRow=0;
        ReturnConfirm=ReturnDial=-1;
        Feedback.Reset();
        SetReplayMouse(true);
        return true;
    }
    if (Recovery && (Hit(EKeys::A) || Hit(EKeys::Gamepad_FaceButton_Top)) &&
        SitaraControl::FRecoveryWatch(State).Chart &&
        !State->GetObjectField(TEXT("range"))->GetObjectField(TEXT("optical"))->GetBoolField(TEXT("visible"))) {
        Room->Focus(Room->Seat==12?10:12);
        return true;
    }
    if (Recovery && State->GetStringField(TEXT("phase"))==TEXT("recovered")) {
        if (Hit(EKeys::Tab)) bShowHud=!bShowHud;
        RoomInput(PC,Seconds);
        return true;
    }
    if (Hit(EKeys::K) || Hit(EKeys::Gamepad_LeftShoulder)) {
        Station(Here?SI_PILOT:SI_DIRECTOR);
        return true;
    }
    if (!Here) return false;
    if (!bScrubPrompt && (Hit(EKeys::B) || Hit(EKeys::Gamepad_RightThumbstick))) {
        bRoom=!bRoom && OpenRoom();
        bShowHud=true;
        return true;
    }
    const bool Picture=InRoom() || State->GetObjectField(TEXT("range"))->GetObjectField(TEXT("optical"))->GetBoolField(TEXT("visible"));
    if (Hit(EKeys::Tab) && Picture && !bScrubPrompt) bShowHud=!bShowHud;
    if (!Picture) bShowHud=true;
    if (Hit(EKeys::SpaceBar) || Hit(EKeys::Gamepad_Special_Right))
        Issue(State->GetBoolField(TEXT("paused"))?SI_RESUME:SI_PAUSE);
    if (Hit(EKeys::One)) Issue(SI_RATE,1);
    if (Hit(EKeys::Two)) Issue(SI_RATE,10);
    if (Hit(EKeys::Three)) Issue(SI_RATE,1000);
    if (bScrubPrompt) {
        if (Hit(EKeys::Y) || Hit(EKeys::Gamepad_FaceButton_Top)) {
            Issue(SI_SCRUB);
            bScrubPrompt=false;
        } else if (Hit(EKeys::Escape) || Hit(EKeys::Gamepad_FaceButton_Right)) bScrubPrompt=false;
        return true;
    }
    if (Hit(EKeys::Escape)) {Station(SI_PILOT);return true;}
    const bool Dynamics=int(State->GetNumberField(TEXT("role")))==SI_DYNAMICS;
    const bool Director=int(State->GetNumberField(TEXT("role")))==SI_DIRECTOR;
    const bool Weather=int(State->GetNumberField(TEXT("role")))==SI_WEATHER;
    const bool Cabin=int(State->GetNumberField(TEXT("role")))==SI_CREW_SYSTEMS;
    const bool Held=State->GetBoolField(TEXT("hold"));
    const FString Phase=State->GetStringField(TEXT("phase"));
    const bool Count=Phase==TEXT("countdown"), OnPad=Count || Phase==TEXT("pad");
    const auto Ops=State->GetObjectField(TEXT("range"));
    if (!Feedback.IsEmpty() && !State->GetBoolField(TEXT("paused")) &&
        (Ops->GetBoolField(TEXT("cleared")) || Ops->GetBoolField(Weather?TEXT("canReviewWeather"):Cabin?TEXT("canReviewCrew"):TEXT("canReview")))) Feedback.Reset();
    const bool Confirm=Hit(EKeys::Enter) || Hit(EKeys::Gamepad_FaceButton_Bottom);
    const auto Rescue=SitaraControl::SubReport(State,TEXT("recovery"));
    const bool Available=Rescue && Rescue->GetBoolField(TEXT("available"));
    if (Hit(EKeys::Y) && Available) {Station(SI_RECOVERY);return true;}
    if (Hit(EKeys::G)) {Station(SI_DYNAMICS);return true;}
    if (Hit(EKeys::W)) {Station(SI_WEATHER);return true;}
    if (Hit(EKeys::C)) {Station(SI_CREW_SYSTEMS);return true;}
    if (Hit(EKeys::E)) {Station(SI_ENGINEER);return true;}
    if (Hit(EKeys::D)) {Station(SI_DIRECTOR);return true;}
    if (Hit(EKeys::Gamepad_RightShoulder)) {
        Station(Director?SI_ENGINEER:Cabin?SI_WEATHER:Weather?SI_DYNAMICS:Dynamics?(Available?SI_RECOVERY:SI_DIRECTOR):Recovery?SI_DIRECTOR:SI_CREW_SYSTEMS);return true;
    }
    if (InRoom()) RoomInput(PC,Seconds);
    if (Recovery) {
        const SitaraControl::FRecoveryWatch Search(State);
        const bool Cycle=Hit(EKeys::Q) || Hit(EKeys::Gamepad_FaceButton_Left);
        const auto Order=Search.Selected(RecoveryOrder,Cycle);
        if (Cycle && Order && !State->GetBoolField(TEXT("paused"))) {
            RecoveryOrder=Order->GetStringField(TEXT("label"));
            Feedback.Reset();
        } else if (Confirm && !Cycle && Order && Order->GetBoolField(TEXT("enabled")))
            Issue(int(Order->GetNumberField(TEXT("action"))),Order->GetNumberField(TEXT("value")));
        return true;
    }
    if (int(State->GetNumberField(TEXT("role")))==SI_COMMS) return true;
    const auto Track=Ops->GetObjectField(TEXT("tracking"));
    const auto Report=SitaraControl::SubReport(Track,TEXT("flag"));
    if (Director && Report && Report->HasTypedField<EJson::Null>(TEXT("ack")) &&
        (Hit(EKeys::R) || Confirm)) {Issue(SI_FLAG_PATH,1);return true;}
    if (!InRoom() && (Hit(EKeys::Z) || Hit(EKeys::Gamepad_DPad_Up))) {Channel=Dynamics?Channel%8+1:(Cabin || Weather)?8+(Channel-7)%6:Channel%7+1;Cursor=0;}
    if (!InRoom() && (Hit(EKeys::F) || Hit(EKeys::Gamepad_DPad_Down))) {
        if (FrozenPlot) FrozenPlot.Reset();
        else if (!(Dynamics?Track:Ops)->GetArrayField(TEXT("plot")).IsEmpty()) FrozenPlot=State;
        Cursor=0;
    }
    if (!InRoom() && FrozenPlot) {
        const auto Group=FrozenPlot->GetObjectField(TEXT("range"));
        const auto& Rows=(Dynamics?Group->GetObjectField(TEXT("tracking")):Group)->GetArrayField(TEXT("plot"));
        const int Direction=int(Hit(EKeys::Left)||Hit(EKeys::Gamepad_DPad_Left))-
                            int(Hit(EKeys::Right)||Hit(EKeys::Gamepad_DPad_Right));
        Cursor=FMath::Clamp(Cursor+Direction,0,Rows.Num()-1);
    }
    if (Dynamics) {
        if (OnPad && (Hit(EKeys::I) || Hit(EKeys::Gamepad_FaceButton_Top))) {
            if (Track->GetBoolField(TEXT("canBias"))) Issue(SI_PITCH_FAULT,2.);
            else Feedback=TEXT("Set the pitch exercise before the count");
        } else if (Hit(EKeys::N) || Hit(EKeys::Gamepad_FaceButton_Left)) {
            if (Track->GetBoolField(TEXT("canFlag"))) Issue(SI_FLAG_PATH,0);
        } else if (Hit(EKeys::Q) || Hit(EKeys::A) || Confirm) {
            const int Current=int(Track->GetNumberField(TEXT("body")));
            const int Mask=int(Track->GetNumberField(TEXT("mask")));
            int Pick=0;
            if (!Hit(EKeys::A)) for (int I=Current+1;I<8;++I) if (Mask&(1<<I)) {Pick=I;break;}
            if (Pick!=Current && Issue(SI_TRACK,Pick)) {FrozenPlot.Reset();Cursor=0;Channel=5;}
        } else if (!InRoom() && (Hit(EKeys::V) || Hit(EKeys::Gamepad_FaceButton_Right))) {
            bTrackOrbit=!bTrackOrbit;
        }
        return true;
    }
    if (!OnPad) return true;
    if (Weather && (Hit(EKeys::I) || Hit(EKeys::Gamepad_FaceButton_Top))) {
        if (Ops->GetBoolField(TEXT("canSquall"))) Issue(SI_SQUALL);
        else Feedback=TEXT("Training storm unavailable");
        return true;
    }
    if (Count && (Hit(EKeys::H) || Hit(EKeys::Gamepad_FaceButton_Right))) {
        if (Weather || Cabin) Feedback=TEXT("Use N for a station NO GO");
        else if (!Held || Director) Issue(Held?SI_RELEASE:SI_HOLD);
        else Feedback=TEXT("Only the director can release this hold");
    } else if (Director) {
        if (Hit(EKeys::P) || Hit(EKeys::Gamepad_FaceButton_Left)) Issue(SI_POLL);
        else if (Confirm) {
            if (Held) Issue(SI_RELEASE);
            else if (!Count) Issue(SI_COUNT);
        } else if (Count && (Hit(EKeys::S) || Hit(EKeys::Gamepad_FaceButton_Top))) {
            if (!Held) Feedback=TEXT("Hold with H before confirming a scrub");
            else {bScrubPrompt=true;bShowHud=true;Feedback.Reset();}
        }
    } else {
        const auto ReportAction=Weather?SI_WEATHER_REPORT:Cabin?SI_CREW_REPORT:SI_VEHICLE_REPORT;
        if (Hit(EKeys::N) || Hit(EKeys::Gamepad_FaceButton_Left)) Issue(ReportAction,0);
        else if (Hit(EKeys::R) || Confirm) Issue(ReportAction,1);
    }
    return true;
}

void ASitaraHUD::DrawDesk(ASitaraMode& Mode) {
    using namespace SitaraControl;
    const auto& St=Mode.State;
    const auto Ops=St->GetObjectField(TEXT("range"));
    const auto Packet=Ops->HasTypedField<EJson::Object>(TEXT("packet"))?Ops->GetObjectField(TEXT("packet")):Report();
    const bool Dynamics=int(St->GetNumberField(TEXT("role")))==SI_DYNAMICS;
    const bool Comms=int(St->GetNumberField(TEXT("role")))==SI_COMMS;
    const bool Recovery=int(St->GetNumberField(TEXT("role")))==SI_RECOVERY;
    const FRecoveryWatch Search(St);
    const auto Net=St->GetObjectField(TEXT("network"));
    const auto SiteName=[](int32 Id){return Id==1?TEXT("Sriharikota"):Id==2?TEXT("Kourou"):TEXT("Auto");};
    const auto Track=Ops->GetObjectField(TEXT("tracking"));
    const auto Flagged=SubReport(Track,TEXT("flag"));
    const bool Pending=Flagged && Flagged->HasTypedField<EJson::Null>(TEXT("ack"));
    const bool Director=int(St->GetNumberField(TEXT("role")))==SI_DIRECTOR;
    const bool Weather=int(St->GetNumberField(TEXT("role")))==SI_WEATHER;
    const bool WeatherVeto=Ops->GetBoolField(TEXT("weatherVeto"));
    const bool Cabin=int(St->GetNumberField(TEXT("role")))==SI_CREW_SYSTEMS;
    const bool CrewVeto=Ops->GetBoolField(TEXT("crewVeto"));
    const bool Held=St->GetBoolField(TEXT("hold")),Paused=St->GetBoolField(TEXT("paused"));
    const bool Active=Ops->GetBoolField(TEXT("active")),Fresh=(Comms?Net:Dynamics?Track:Ops)->GetBoolField(TEXT("fresh"));
    const bool Cleared=Ops->GetBoolField(TEXT("cleared")),Veto=Ops->GetBoolField(TEXT("veto"));
    const FString Phase=St->GetStringField(TEXT("phase"));
    const bool Count=Phase==TEXT("countdown"),Pad=Phase==TEXT("pad"),Ground=Count||Pad;
    const bool Cancelled=Phase==TEXT("scrub");
    const double Time=St->GetNumberField(TEXT("world"));
    const double Age=Packet?Time-FCString::Atod(*Packet->GetStringField(TEXT("tick")))*.05:0;
    const int Received=int(Ops->GetNumberField(TEXT("answered"))),Approved=int(Ops->GetNumberField(TEXT("approved")));
    const float Scale=FMath::Min(Canvas->SizeX/1280.f,Canvas->SizeY/720.f);
    const float W=Canvas->SizeX/Scale,H=Canvas->SizeY/Scale;
    const float A=W*.257f,B=W-A,Bottom=H-226;
    const auto Paper=FLinearColor(.83,.895,.93),Dim=FLinearColor(.41,.57,.69),
        Orange=FLinearColor(.96,.37,.073),Mint=FLinearColor(.118,.655,.372),
        Warn=FLinearColor(1,.245,.177),Ice=FLinearColor(.236,.707,.949);
    const auto Base=FLinearColor(.003,.008,.015),Surface=FLinearColor(.007,.017,.03),
        Rule=FLinearColor(.035,.077,.111),Tint=FLinearColor(.014,.043,.073);
    auto Box=[&](float X,float Y,float L,float D,FLinearColor Color){
        DrawRect(Color,X*Scale,Y*Scale,L*Scale,D*Scale);
    };
    auto Label=[&](float X,float Y,const FString& Name,FLinearColor Color,float Size=1.f,bool End=false){
        const float Font=Size*Scale*1.06f;
        float Width=0,Height=0;
        if (End) GetTextSize(Name,Width,Height,GEngine->GetMediumFont(),Font);
        DrawText(Name,Color,X*Scale-Width,Y*Scale,GEngine->GetMediumFont(),Font);
    };
    const auto Optics=Ops->GetObjectField(TEXT("optical"));
    const bool Online=Optics->GetBoolField(TEXT("visible"));
    const auto OpticalMode=Optics->GetStringField(TEXT("state"));
    const bool Jet=OpticalMode==TEXT("plume"),Below=OpticalMode==TEXT("horizon");
    const auto Utc=FDateTime::FromUnixTimestamp(int64(St->GetNumberField(TEXT("epoch"))+Time));
    const auto When=ClockText(St->GetNumberField(TEXT("met")));
    Box(0,0,W,126,Base);
    if (!Mode.InRoom()) {
        Box(0,126,A,Bottom-126,Surface);
        Box(B,126,A,Bottom-126,Surface);
        Box(0,Bottom,W,H-Bottom,Base);
    }
    Box(0,0,5,70,Orange);
    Label(25,12,Mode.PanelName+TEXT("    /    SHAR"),Orange,1.03f);
    Label(25,37,Recovery?TEXT("Recovery"):Comms?TEXT("Communications"):Dynamics?TEXT("Dynamics"):Director?TEXT("Flight director"):Weather?TEXT("Weather"):Cabin?TEXT("Crew systems"):TEXT("Vehicle engineer"),Paper,1.32f);
    Label(A+19,14,TEXT("MISSION CLOCK"),Dim,.91);
    Label(A+19,33,When,Paper,1.44);
    Label(A+238,14,TEXT("UNIVERSAL TIME"),Dim,.91);
    Label(A+238,35,Utc.ToString(TEXT("%H:%M:%S UTC")),Paper,1.22);
    Label(B-27,14,TEXT("SIM RATE"),Dim,.91,true);
    Label(B-27,35,Paused?TEXT("PAUSED"):FString::Printf(TEXT("%.2gx"),St->GetNumberField(TEXT("rate"))),Paused?Orange:Paper,1.18,true);
    Label(W-24,14,TEXT("GAGANYAAN     /     REHEARSAL"),Dim,.98,true);
    Label(W-24,38,Recovery?TEXT("At sea    /    Training"):TEXT("Second Launch Pad     02"),Paper,1.06,true);

    // Annunciation comes from explicit interlocks. The operator's NO GO
    // cannot rewrite the measured vehicle channel.
    Box(0,71,W,49,Tint);
    FString StateText=Held?TEXT("COUNT HELD"):Count?TEXT("COUNT RUNNING"):Pad?TEXT("PRELAUNCH"):
                      Cancelled?TEXT("SCRUBBED"):Fresh?TEXT("TRACKING"):TEXT("NO CARRIER");
    if (Comms) {
        const auto Carrier=int(Net->GetNumberField(TEXT("station")));
        StateText=Carrier?FString(SiteName(Carrier)).ToUpper():TEXT("NO CARRIER");
    }
    if (Recovery) StateText=Search.Complete?TEXT("RECOVERED"):Search.Exit?TEXT("CREW TRANSFER"):
        Search.InWell()?TEXT("WELL DECK"):Search.Source();
    const bool WatchCaution=Search.Held || Search.Predicted || !Search.Best || (Search.Panel && Search.Panel->GetBoolField(TEXT("caution")));
    const FLinearColor Flag=Recovery?(WatchCaution && !Search.Complete?Orange:Mint):Veto || CrewVeto || WeatherVeto || Cancelled || (Ground && Received!=Approved)?Warn:
        Held || !Fresh || (Pad && !Cleared)?Orange:Mint;
    Box(24,88,10,13,Flag);
    Label(46,83,StateText,Flag,1.16);
    FString Action;
    if (Mode.bScrubPrompt) Action=TEXT("End this attempt?     Y   Scrub launch      Esc   Keep hold");
    else if (!Mode.Feedback.IsEmpty()) Action=Mode.Feedback;
    else if (Recovery) {
        if (Search.Complete) Action=TEXT("All three aboard. B   Open the recovery log");
        else if (Paused) Action=TEXT("Resume to operate the station");
        else if (Search.Exit) Action=FString::Printf(TEXT("Crew aboard ship     %d / 3"),Search.Received);
        else if (Search.Panel) {
            Action=Search.Panel->GetStringField(TEXT("title"));
            if (Search.Best) Action+=FString::Printf(TEXT("     Search radius   %.1f m"),Search.Best->GetNumberField(TEXT("uncertainty")));
        }
    }
    else if (Cancelled) Action=TEXT("Attempt closed by the flight director");
    else if (Comms) {
        const auto Step=Net->GetStringField(TEXT("stage"));
        const auto Delivery=SubReport(Net,TEXT("report"));
        if (Paused) Action=TEXT("Resume to operate the station");
        else if (Step==TEXT("received") && Delivery)
            Action=FString::Printf(TEXT("Reply via %s     %.2f kPa     %.1f%%"),
                SiteName(int(Delivery->GetNumberField(TEXT("station")))),
                Delivery->GetNumberField(TEXT("airPa"))*.001,Delivery->GetNumberField(TEXT("charge"))*100.);
        else if (Step==TEXT("idle")) Action=TEXT("Select an uplink and request a cabin report");
        else if (Step==TEXT("queued")) Action=TEXT("Waiting for the selected uplink");
        else if (Step==TEXT("uplink")) Action=TEXT("Request in transit");
        else Action=TEXT("Awaiting a reply. K   Check the crew radio");
    }
    else if (Director && Pending)
        Action=FString::Printf(TEXT("%s    %.2f km    dV %.1f m/s      R   Read back"),Tracks[int(Flagged->GetNumberField(TEXT("body")))],
            Flagged->GetNumberField(TEXT("distance"))*.001,Flagged->GetNumberField(TEXT("deltaV")));
    else if (Dynamics) {
        const auto Last=SubReport(Track,TEXT("sample"));
        if (Track->GetBoolField(TEXT("canBias"))) Action=TEXT("I   Test +2 deg pitch error before launch");
        else if (!Last) Action=St->GetNumberField(TEXT("pitchFaultDeg"))!=0.?
            TEXT("Training bias armed. D   Return to the director."):TEXT("Waiting for the first fix after release");
        else if (!Fresh) Action=TEXT("Track lost. Last position held. Projection expired.");
        else if (Pending) Action=TEXT("Path report sent. D   Director     R   Read back");
        else if (Track->GetBoolField(TEXT("canFlag"))) Action=TEXT("Outside the test limits. N   Flag path for review");
        else if (!SubReport(Last,TEXT("offset"))) Action=TEXT("Received fix. No matched ascent reference.");
        else Action=FString::Printf(TEXT("Test limits    %.0f m    /    %.0f m/s"),
            Track->GetNumberField(TEXT("limit")),Track->GetNumberField(TEXT("speedLimit")));
    }
    else if (!Ground && Cabin && Fresh && Packet)
        Action=FString::Printf(TEXT("Cooling %s     Load %.1f W     %s"),
            (int(Packet->GetNumberField(TEXT("switches")))&8)?TEXT("on"):TEXT("off"),
            Packet->GetNumberField(TEXT("drawnW")),Packet->GetNumberField(TEXT("alarms"))?TEXT("Cautions active"):TEXT("No cautions"));
    else if (!Ground) Action=Fresh?TEXT("Telemetry received at SHAR"):TEXT("Outside local coverage. Values held at last reception.");
    else if (Weather && WeatherVeto) Action=Ops->GetBoolField(TEXT("canReviewWeather"))?
        TEXT("R   Review and withdraw weather NO GO"):TEXT("Wait for wind and storm limits. Each flash can extend the hold.");
    else if (Weather) Action=Ops->GetBoolField(TEXT("canSquall"))?
        TEXT("I   Training storm       N   Report NO GO"):TEXT("N   Report a weather NO GO");
    else if (WeatherVeto && (Director || (!CrewVeto && !Veto))) Action=TEXT("Weather NO GO. W   Check the latest wind and storm report");
    else if (Cabin && CrewVeto) Action=Ops->GetBoolField(TEXT("canReviewCrew"))?
        TEXT("R   Review the received cabin check"):TEXT("K   Return to crew and send a cabin check");
    else if (Cabin) Action=TEXT("N   Inhibit launch and request a cabin check");
    else if (CrewVeto && (!Veto || Director)) Action=TEXT("Crew NO GO. C   Check with Crew systems");
    else if (Veto) Action=Director?TEXT("Vehicle NO GO. Switch to engineer with E to review."):
        Ops->GetBoolField(TEXT("canReview"))?TEXT("New sample received. R   Review and withdraw NO GO"):TEXT("Awaiting a new vehicle sample");
    else if (Active) Action=TEXT("Collecting five station reports");
    else if (!Director) Action=TEXT("N   Report NO GO and inhibit launch");
    else if (Count && !Held) Action=TEXT("H   Hold the count");
    else if (Held && (Cleared || !Ops->GetBoolField(TEXT("manual")))) Action=TEXT("H   Release hold       S   Scrub...");
    else if (Cleared) Action=TEXT("Enter   Authorize the countdown");
    else if (Pad && (!Packet || !Packet->GetBoolField(TEXT("checked")))) Action=TEXT("K   Return to crew for boarding and readiness");
    else Action=TEXT("P   Call the readiness poll");
    Label(A+19,84,Action,Mode.bScrubPrompt?Warn:Paper,1.08);
    if (Held && !Ops->HasTypedField<EJson::Null>(TEXT("heldSince")))
        Label(W-25,84,FString::Printf(TEXT("HELD   %.1f s"),Time-.05*FCString::Atod(*Ops->GetStringField(TEXT("heldSince")))),Orange,1.14,true);
    else if (Recovery) Label(W-25,84,Search.Complete?TEXT("TRANSFER COMPLETE"):TEXT("D   Director     K   Crew"),Ice,1.06,true);
    else if (Search.Team && Search.Team->GetBoolField(TEXT("available"))) Label(W-25,84,TEXT("Y   Recovery    K   Crew"),Ice,1.06,true);
    else Label(W-25,84,Director?TEXT("C   Crew systems    E   Vehicle"):Cabin?TEXT("D   Director    E   Vehicle"):TEXT("D   Director    C   Crew systems"),Ice,1.06,true);

    if (Mode.InRoom()) {
        Box(0,H-69,W,69,Base);
        Label(24,H-57,Mode.RoomLabel(),Orange,1.12);
        Label(199,H-56,TEXT("J / L   View     Arrows   Look     + / -   Zoom     Home   Reset     Tab   Clear"),Dim);
        if (Recovery) {
            const bool Chart=Search.Chart && !Online;
            Label(W-24,H-56,Chart?TEXT("A   Search plot"):TEXT("AWAITING WATER CONTACT"),Chart?Ice:Orange,1.f,true);
            Label(24,H-29,Search.Complete?TEXT("B   Recovery log"):TEXT("B   Full desk"),Ice);
            const auto Order=Search.Selected(Mode.RecoveryOrder);
            if (Order) {
                const bool Enabled=Order->GetBoolField(TEXT("enabled"));
                Label(199,H-29,FString(TEXT("Q   "))+Order->GetStringField(TEXT("label")),Paper,1.09);
                Label(537,H-29,Enabled?TEXT("Enter   Apply"):TEXT("WAIT"),Enabled?Mint:Orange);
            } else if (!Search.Complete) Label(199,H-29,TEXT("K   Return to crew for flight controls"),Paper);
            if (!Search.Complete) Label(W-24,H-29,TEXT("1  2  3   Rate     Space   Pause"),Paused?Orange:Paper,1.f,true);
            return;
        }
        Label(W-24,H-56,!Online?TEXT("OPTICS    NO VIEW"):Jet?TEXT("OPTICS    PLUME"):TEXT("OPTICS    LIVE"),Online?Mint:Orange,1.f,true);
        Label(24,H-29,TEXT("B   Desk      K   Crew"),Ice);
        const auto Hint=Director?(Count?Held?TEXT("P   Poll     H   Release     S   Scrub"):TEXT("H   Hold"):
            TEXT("P   Poll     Enter   Authorize")):(Weather?WeatherVeto:Cabin?CrewVeto:Veto)?TEXT("R   Review"):TEXT("N   NO GO");
        if (Comms) {
            const auto Step=Net->GetStringField(TEXT("stage"));
            const auto Operation=Step==TEXT("queued")?TEXT("Enter   Cancel"):
                Step==TEXT("idle")||Step==TEXT("received")?TEXT("Enter   Request"):TEXT("Awaiting reply");
            Label(250,H-29,FString::Printf(TEXT("Q   %s       %s"),SiteName(Mode.RadioRoute),Operation),Paper);
        }
        else if (Dynamics) Label(272,H-29,TEXT("Q   Next track     A   Primary"),Paper);
        else if (Ground) Label(272,H-29,Hint,Paper);
        Label(645,H-29,Comms?TEXT("D   Director    G   Dynamics"):Net->GetBoolField(TEXT("active"))?
            TEXT("T   Communications"):Dynamics?TEXT("D   Director     W   Weather"):TEXT("G   Dynamics     W   Weather"),Mint);
        Label(W-24,H-29,TEXT("1  2  3   Rate     Space   Pause"),Paused?Orange:Paper,1.f,true);
        return;
    }

    if (Dynamics) DrawTracking(Mode);
    else {
        const auto Read=[&](const TCHAR* K){return Packet?Packet->GetNumberField(K):0.;};
        const int Mask=int(Read(TEXT("checks")));
        const int Round=int(Ops->GetNumberField(TEXT("round")));
        Label(24,143,Ground?TEXT("READINESS"):TEXT("LAUNCH RECORD"),Dim);
        Label(A-18,143,Round?FString::Printf(TEXT("POLL   %02d"),Round):TEXT("AUTOMATIC"),Ice,.95,true);
        const float Pitch=(Bottom-189)/5.;
        const int Belts=int(Read(TEXT("belts")));
        const FString Details[]={
            FString::Printf(TEXT("%d/3 belts     Covers %s"),(Belts&1)+((Belts>>1)&1)+((Belts>>2)&1),
                Packet && Packet->GetBoolField(TEXT("sealed"))?TEXT("sealed"):TEXT("open")),
            FString::Printf(TEXT("%.2f t     %.1f kg/s"),Read(TEXT("mass"))*.001,Read(TEXT("flow"))),
            FString::Printf(TEXT("Arm %d%%     Services %d%%"),int(100*Read(TEXT("arm"))),int(100*Read(TEXT("service")))),
            FString::Printf(TEXT("%.2f m/s     Test limit %.0f"),Read(TEXT("wind")),Ops->GetNumberField(TEXT("windLimit"))),
            !Packet?TEXT("Acquiring first packet"):FString::Printf(TEXT("SHAR     Age %.2f s"),Age)};
        for (int I=0;I<5;I++) {
            const int Bit=1<<I;
            const float Y=178+Pitch*I;
            Box(24,Y-4,A-42,1,Rule);
            Label(24,Y+5,Stations[I],Paper,1.10);
            Label(24,Y+28,Packet || I==4?Details[I]:TEXT("No sample"),Dim,.96);
            const bool Stop=(WeatherVeto && I==3) || (CrewVeto && I==0) || (Veto && I==1) || (Received&Bit && !(Approved&Bit));
            const bool Good=Ground?Fresh && (Mask&Bit) && !Stop:Approved&Bit;
            const TCHAR* Vote=Stop?TEXT("NO GO"):Active && !(Received&Bit)?TEXT("POLLING"):
                !Ground?(Good?TEXT("GO"):TEXT("AUTO")):!Fresh?TEXT("WAIT"):!Good?TEXT("WAIT"):
                Received&Bit?TEXT("GO"):TEXT("READY");
            Label(A-18,Y+5,Vote,Stop?Warn:Good && (!Active || (Received&Bit))?Mint:Orange,1.02,true);
        }

        Label(B+19,143,Weather?TEXT("WEATHER"):Cabin?TEXT("CABIN"):TEXT("RANGE TELEMETRY"),Dim);
        Label(W-24,143,!Packet?TEXT("WAIT"):Fresh?TEXT("LIVE"):TEXT("STALE"),Fresh?Mint:Orange,.98,true);
        const TCHAR* Names[]={TEXT("Altitude     /     sphere"),TEXT("Speed     /     inertial"),
            TEXT("Dynamic pressure"),TEXT("Thrust"),TEXT("Mass flow")};
        const TCHAR* Keys[]={TEXT("altitude"),TEXT("velocity"),TEXT("dynamic"),TEXT("thrust"),TEXT("flow")};
        const TCHAR* Life[]={TEXT("Cabin pressure"),TEXT("Oxygen"),TEXT("Carbon dioxide"),TEXT("Air temperature"),
            Packet && Packet->GetBoolField(TEXT("reserve"))?TEXT("CM battery"):TEXT("SM battery")};
        const TCHAR* Channels[]={TEXT("airPa"),TEXT("o2Pa"),TEXT("co2Pa"),TEXT("kelvin"),TEXT("charge")};
        const bool Cell=Packet && Packet->HasTypedField<EJson::Number>(TEXT("cellRange"));
        const TCHAR* Forecast[]={TEXT("Pad wind"),TEXT("Shear to 2 km"),TEXT("Cell centre"),TEXT("Flashes"),TEXT("Wait at least")};
        const TCHAR* Measures[]={TEXT("wind"),TEXT("shear"),TEXT("cellRange"),TEXT("flashes"),TEXT("holdSeconds")};
        const TCHAR* WeatherUnits[]={TEXT("m/s"),TEXT("m/s"),TEXT("km"),TEXT(""),TEXT("s")};
        const TCHAR* Wind[]={TEXT("Pad wind"),TEXT("Wind at 2 km"),TEXT("Wind at 6 km"),TEXT("Shear to 2 km"),TEXT("Storm cell")};
        const TCHAR* WindKeys[]={TEXT("wind"),TEXT("wind2km"),TEXT("wind6km"),TEXT("shear")};
        const TCHAR* LifeUnits[]={TEXT("kPa"),TEXT("kPa"),TEXT("Pa"),TEXT("K"),TEXT("%")};
        const double LifeScale[]={.001,.001,1.,1.,100.};
        const TCHAR* Units[]={TEXT("km"),TEXT("m/s"),TEXT("kPa"),TEXT("kN"),TEXT("kg/s")};
        for (int I=0;I<5;I++) {
            const float Y=178+Pitch*I;
            Box(B+19,Y-4,A-43,1,Rule);
            if (Weather) {
                Label(B+19,Y+3,Cell?Forecast[I]:Wind[I],Dim,.95);
                const double Q=Cell?Read(Measures[I])*(I==2?.001:1.):I<4?Read(WindKeys[I]):0.;
                const FString Value=!Packet?TEXT("--"):!Cell && I==4?TEXT("None"):
                    FString::Printf(TEXT("%.*f"),Cell && I>=3?0:2,I==4?FMath::CeilToDouble(Q):Q);
                Label(B+19,Y+21,Value,Fresh?Paper:Dim,1.38);
                Label(W-24,Y+24,Cell?WeatherUnits[I]:I<4?TEXT("m/s"):TEXT(""),Fresh?Ice:Dim,1.07,true);
                continue;
            }
            Label(B+19,Y+3,Cabin?Life[I]:Names[I],Dim,.95);
            const double V=Cabin?Read(Channels[I])*LifeScale[I]:Read(Keys[I])*(I==1||I==4?1.:.001);
            Label(B+19,Y+21,!Packet?TEXT("--"):FString::Printf(TEXT("%.*f"),I==0?3:2,V),Fresh?Paper:Dim,1.38);
            Label(W-24,Y+24,Cabin?LifeUnits[I]:Units[I],Fresh?Ice:Dim,1.07,true);
        }
        if (!Online) {
            Box(A,126,B-A,Bottom-126,Base);
            Label(A+32,275,Below?TEXT("Below the camera horizon"):TEXT("Target below camera resolution"),Paper,1.46);
            Label(A+32,317,Fresh?TEXT("Radio telemetry is still live"):TEXT("Waiting for a fresh SHAR packet"),Dim,1.10);
        }
        Box(A,126,B-A,29,FLinearColor(.002,.006,.013,.88));
        Label(A+16,132,TEXT("CAM 02    /    OPTICAL TRACKER"),Paper,.94);
        Label(B-16,132,!Online?TEXT("NO VIEW"):Jet?TEXT("PLUME ONLY"):TEXT("DIRECT VIDEO"),Online?Ice:Orange,.94,true);
        if (Online && !Mode.SoundCaption.IsEmpty()) {
            Box(A,Bottom-30,B-A,30,FLinearColor(.002,.006,.013,.90));
            Label(A+16,Bottom-25,Mode.SoundCaption,Paper,.98);
        }

    }

    // Freeze copies the immutable displayed time series. The live receiver,
    // vehicle and station record above keep running under it.
    const auto& Source=Mode.FrozenPlot?Mode.FrozenPlot:St;
    const auto Group=Source->GetObjectField(TEXT("range"));
    const auto& Series=(Dynamics?Group->GetObjectField(TEXT("tracking")):Group)->GetArrayField(TEXT("plot"));
    TArray<TSharedPtr<FJsonValue>> Compared;
    if (Dynamics && Mode.Channel>=5)
        for (const auto& Row:Series) if (Row->AsArray().Num()>Mode.Channel) Compared.Add(Row);
    const auto& Rows=Dynamics && Mode.Channel>=5?Compared:Series;
    const double EndTime=Source->GetNumberField(TEXT("world"));
    const auto Sample=[&](int I,int C) {
        const double Factor=Dynamics?TrackFactors[C]:Weather && C>=8?(C==13?.1:.001):Factors[C];
        return Rows[I]->AsArray()[C]->AsNumber()*Factor;
    };
    const float Left=107,Right=B-24,Top=Bottom+48,Foot=H-88;
    const int Column=Mode.Channel;
    const auto PointX=[&](int I) {return Right-(Right-Left)*float((EndTime-.05*Sample(I,0))/60.);};
    Label(24,Bottom+13,Dynamics?TrackGraphs[Column]:Weather && Column>=8?WindNames[Column-8]:GraphNames[Column],Paper,1.12);
    Label(Right,Bottom+14,Mode.FrozenPlot?TEXT("FROZEN    /    Left   Right   sample"):TEXT("60 s    /    2 Hz     Z   Channel     F   Freeze"),
          Mode.FrozenPlot?Orange:Dim,.99,true);
    for (int I=0;I<=4;++I) {
        const float X=Left+(Right-Left)*I/4;
        Box(X,Top,1,Foot-Top,Rule);
        Label(X-(I==4?19:10),Foot+6,I==4?TEXT("0 s"):FString::Printf(TEXT("-%d"),60-15*I),Dim,.89);
    }
    for (int I=0;I<3;++I) Box(Left,Top+(Foot-Top)*.5*I,Right-Left,1,Rule);
    if (!Rows.IsEmpty()) {
        const int Last=Rows.Num()-1;
        const int Pick=FMath::Clamp(Last-Mode.Cursor,0,Last);
        double Lo=Sample(Last,Column),Hi=Lo;
        for (int I=0;I<Last;++I) {
            Lo=FMath::Min(Lo,Sample(I,Column));
            Hi=FMath::Max(Hi,Sample(I,Column));
        }
        const double Margin=FMath::Max(.005,.11*(Hi-Lo));
        Lo-=Margin; Hi+=Margin;
        const auto PointY=[&](int I){return Foot-(Foot-Top)*float((Sample(I,Column)-Lo)/(Hi-Lo));};
        for (int I=1;I<=Last;++I) {
            if (Sample(I,0)-Sample(I-1,0)>10) continue;
            DrawLine(PointX(I-1)*Scale,PointY(I-1)*Scale,PointX(I)*Scale,PointY(I)*Scale,Ice,1.65f*Scale);
        }
        const float X=PointX(Pick);
        Box(X,Top,1,Foot-Top,Mode.FrozenPlot?Orange:Dim);
        Box(X-3,PointY(Pick)-3,7,7,Mode.FrozenPlot?Orange:Paper);
        Label(Left-12,Top-9,FString::Printf(TEXT("%.3f"),Hi),Dim,.90,true);
        Label(Left-12,Foot-11,FString::Printf(TEXT("%.3f"),Lo),Dim,.90,true);
        Label(A,Bottom+12,FString::Printf(TEXT("%.3f     /     %.2f s"),Sample(Pick,Column),.05*Sample(Pick,0)),
              Mode.FrozenPlot?Orange:Ice,1.15);
    } else Label(Left+12,Top+12,TEXT("No samples in this interval"),Dim);
    Box(B,Bottom,1,169,Rule);
    Label(B+19,Bottom+13,TEXT("STATION LOG"),Dim,.96);
    Label(W-24,Bottom+13,TEXT("WORLD   /   s"),Dim,.91,true);
    int Line=0;
    for (const auto& Raw:Ops->GetArrayField(TEXT("notices"))) {
        const auto E=Raw->AsObject();
        const float Y=Bottom+39+Line*20;
        Label(B+19,Y,Notice(E),Line==0?Ice:Paper,.92);
        Label(W-24,Y,FString::Printf(TEXT("%.2f"),.05*FCString::Atod(*E->GetStringField(TEXT("tick")))),Dim,.90,true);
        ++Line;
    }
    Box(0,H-55,W,1,Rule);
    Label(24,H-37,TEXT("K    Crew"),Ice,1.01);
    Label(138,H-37,Director?TEXT("E    Vehicle"):TEXT("D    Director"),Ice,1.01);
    if (Dynamics) Label(294,H-37,TEXT("Q    Next     A    Primary     V    Fix / orbit"),Paper,1.01);
    else if (Ground) {
        const auto Hint=Director?(Pad?TEXT("P    Poll      Enter    Authorize"):
            Held?TEXT("P    Poll      H    Release      S    Scrub"):TEXT("H    Hold")):
            (Weather?WeatherVeto:Cabin?CrewVeto:Veto)?TEXT("R    Review sample"):TEXT("N    NO GO");
        Label(294,H-37,Hint,Paper,1.01);
    } else if (St->GetObjectField(TEXT("network"))->GetBoolField(TEXT("active"))) {
        Label(294,H-37,TEXT("T    Orbital radio"),Ice,1.01);
    }
    Label(611,H-37,Dynamics?TEXT("W   Weather    B   Room"):TEXT("C   Crew    W   Weather    G   Dynamics    B   Room"),Mint,.94);
    Label(W-24,H-37,TEXT("1  2  3    Rate       Space    Pause       F7    Audio"),Dim,.98,true);
}

// Drive PlayerInput just as a local keyboard does. The jump beyond the
// local horizon is an integration of every intervening tick.
void ASitaraMode::ExerciseDesk() {
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (!PC || !Viewport || !PC->PlayerInput) {
        UE_LOG(LogTemp,Error,TEXT("SITARA missing player input"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    const int Frame=ProbeFrame++;
    struct Press {int At;FKey Key;};
    const Press Script[]={
        {12,EKeys::K},{20,EKeys::P},{82,EKeys::K},{90,EKeys::Enter},{96,EKeys::Enter},
        {100,EKeys::X},{110,EKeys::K},{120,EKeys::P},{130,EKeys::Enter},{180,EKeys::Enter},
        {595,EKeys::E},{640,EKeys::N},{646,EKeys::R},{662,EKeys::R},{670,EKeys::D},
        {680,EKeys::H},{700,EKeys::P},{758,EKeys::F},{764,EKeys::Left},{772,EKeys::SpaceBar},
        {780,EKeys::K},{790,EKeys::SpaceBar},{805,EKeys::K},{815,EKeys::H},{880,EKeys::K},
        {900,EKeys::S},{915,EKeys::Escape},{1258,EKeys::H},{1278,EKeys::Z},{1286,EKeys::Z},
        {1294,EKeys::Z},{1302,EKeys::Z},
        {2204,EKeys::S},{2214,EKeys::Y},{2229,EKeys::K}};
    for (const auto& P:Script) if (Frame==P.At || Frame==P.At+2) {
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,P.Key,
            Frame==P.At?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    }
    if (Frame==909) DeskFork=si_tick(Session);
    if (Frame==2200) {
        // Confirm the scrub on a separate path after checking the original.
        auto* Branch=si_branch(Session,DeskFork,77);
        if (!Branch) {
            UE_LOG(LogTemp,Error,TEXT("SITARA desk rewind failed"));
            FPlatformMisc::RequestExit(false);
            return;
        }
        si_close(Session);
        Session=Branch;
        LastEvent=si_event_count(Session);
        Budget=0;
        Sync();
    }
    if (Frame==2130) {si_advance(Session,14000,0);Sync();}
    if (Frame==2160) {si_advance(Session,14900,0);Sync();}
    const int Frames[]={76,155,175,649,693,755,784,800,830,909,1160,1270,1950,2030,2115,2150,2180,2223,2240};
    for (int I=0;I<UE_ARRAY_COUNT(Frames);++I) {
        if (Frame!=Frames[I]) continue;
        const FString Base=FPaths::ProjectSavedDir()/TEXT("Screenshots")/FString::Printf(TEXT("desk-%02d"),I);
        IFileManager::Get().MakeDirectory(*FPaths::GetPath(Base),true);
        const auto N=si_read(Session,SI_SNAPSHOT,0,nullptr,0);
        TArray<uint8> Data;
        Data.SetNumUninitialized(int32(N));
        if (!N || si_read(Session,SI_SNAPSHOT,0,reinterpret_cast<char*>(Data.GetData()),N)!=N ||
            !FFileHelper::SaveArrayToFile(TArrayView<const uint8>(Data.GetData(),Data.Num()-1),*(Base+TEXT(".json"))))
            UE_LOG(LogTemp,Error,TEXT("SITARA missing desk snapshot"));
        UE_LOG(LogTemp,Display,TEXT("SITARA desk=%d frame=%d seat=%d scrub=%d channel=%d cursor=%d frozen=%s feedback=%s"),
            I,Frame,bInCabin,bScrubPrompt,Channel,Cursor,FrozenPlot?*FrozenPlot->GetStringField(TEXT("tick")):TEXT("-"),*Feedback);
        FScreenshotRequest::RequestScreenshot(Base+TEXT(".png"),false,false);
    }
    if (Frame==2250) {
        UE_LOG(LogTemp,Display,TEXT("SITARA desk complete"));
        FPlatformMisc::RequestExit(false);
    }
}
