#include "SitaraMode.h"
#include "Dom/JsonObject.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "RadioPanel.h"
#include "LaunchRoom.h"
#include "sitara/api.h"

namespace SitaraRadio {
static ECall StageOf(const TSharedPtr<FJsonObject>& Network) {
    const FString Value=Network->GetStringField(TEXT("stage"));
    if (Value==TEXT("queued")) return ECall::Queued;
    if (Value==TEXT("uplink")) return ECall::Uplink;
    if (Value==TEXT("readback")) return ECall::Readback;
    if (Value==TEXT("stored")) return ECall::Stored;
    if (Value==TEXT("downlink")) return ECall::Downlink;
    if (Value==TEXT("received")) return ECall::Received;
    return ECall::Idle;
}

static const TCHAR* StationName(int Id) {
    return Id==2?TEXT("Kourou"):Id==1?TEXT("Sriharikota"):TEXT("Auto");
}

static const TCHAR* Guidance(ECall Step,bool Ground) {
    if (CanSelect(Step)) return Ground?TEXT("Choose an uplink and request cabin status."):
        TEXT("Switch to ground to request cabin status.");
    if (Step==ECall::Queued) return TEXT("Waiting for a carrier on the selected route.");
    if (Step==ECall::Uplink) return TEXT("Request in transit to the crew.");
    if (Ground) return TEXT("Use K for crew duties. Awaiting a reply.");
    if (Step==ECall::Stored) return TEXT("Stored on board. Retry on the next link.");
    if (Step==ECall::Downlink) return TEXT("Reply in transit to the ground.");
    return TEXT("Record the cabin readings for ground.");
}

static FString Elapsed(int64 Ticks,bool Exact=false) {
    const int64 Whole=Ticks/20;
    FString Value=FString::Printf(TEXT("%02d:%02d:%02d"),int(Whole/3600),int(Whole/60%60),int(Whole%60));
    if (Exact) Value+=FString::Printf(TEXT(".%02d"),int(Ticks%20)*5);
    return Value;
}
static int64 RadioTick(const TSharedPtr<FJsonObject>& O,const TCHAR* Field=TEXT("tick")) {
    return O->HasTypedField<EJson::String>(Field)?FCString::Atoi64(*O->GetStringField(Field)):-1;
}
}

bool ASitaraMode::RadioInput(APlayerController* PC) {
    using namespace SitaraRadio;
    if (!State || Title || Files || Replay || Study || Globe || bSystems || bMixOpen || bOnFoot) return false;
    const auto Hit=[PC](FKey Key){return PC->WasInputKeyJustPressed(Key);};
    const bool Toggle=Hit(EKeys::T)||Hit(EKeys::Gamepad_LeftTrigger);
    const bool Chair=InRoom() && int(State->GetNumberField(TEXT("role")))==SI_COMMS;
    if (!bRadio && !Toggle && !Chair) return false;
    const auto Net=State->GetObjectField(TEXT("network"));
    const bool FromGround=int(State->GetNumberField(TEXT("role")))==SI_COMMS;
    const bool Paused=State->GetBoolField(TEXT("paused"));
    const auto Step=StageOf(Net);
    const auto ChangeSeat=[&](int Id,bool KeepOpen) {
        if (Paused && Id!=int(State->GetNumberField(TEXT("role")))) {
            Feedback=TEXT("Resume to change station.");
            return false;
        }
        if (Id!=int(State->GetNumberField(TEXT("role"))) && !Issue(SI_ROLE,Id)) return false;
        Feedback.Empty();
        bRadio=KeepOpen;
        if (KeepOpen || Id==SI_PILOT) bRoom=false;
        bResetReceiver=true;
        bShowRig=bScrubPrompt=false;
        bShowHud=true;
        FrozenPlot.Reset();
        SetReplayMouse(KeepOpen);
        return true;
    };
    const bool RoomKey=Hit(EKeys::B)||Hit(EKeys::Gamepad_RightThumbstick);
    if (!bRadio && !Chair) {
        if (!Net->GetBoolField(TEXT("active"))) {
            Feedback=TEXT("Orbital radio opens after upper stage separation.");
        } else {
            if (!CanSelect(Step)) RadioRoute=int(Net->GetNumberField(TEXT("route")));
            const bool AlreadyInRoom=InRoom();
            if (ChangeSeat(SI_COMMS,!AlreadyInRoom) && AlreadyInRoom) Room->Focus(9);
        }
        return true;
    }
    if (Chair) {
        if (Toggle) { Room->Focus(9);return true; }
        if (Hit(EKeys::K) || Hit(EKeys::Gamepad_LeftShoulder)) {ChangeSeat(SI_PILOT,true);return true;}
        if (RoomKey || Hit(EKeys::Escape) || Hit(EKeys::Gamepad_FaceButton_Right)) {
            ChangeSeat(SI_COMMS,true);return true;
        }
        if (Hit(EKeys::Q) || Hit(EKeys::Gamepad_FaceButton_Left)) {
            if (CanSelect(Step) && !Paused) RadioRoute=Cycle(RadioRoute,1);
            return true;
        }
        // Leave normal camera, station and time commands to the desk.
        if (!Hit(EKeys::Enter) && !Hit(EKeys::Gamepad_FaceButton_Bottom)) return false;
    }
    int Route=-1;
    bool RequestRoom=RoomKey;
    const bool Left=Hit(EKeys::Left)||Hit(EKeys::Gamepad_DPad_Left);
    const bool Right=Hit(EKeys::Right)||Hit(EKeys::Gamepad_DPad_Right);
    if (!Chair && (Left || Right)) Route=Cycle(RadioRoute,int(Right)-int(Left));
    bool Exit=Toggle||Hit(EKeys::Escape)||Hit(EKeys::Gamepad_FaceButton_Right);
    bool Seat=Hit(EKeys::K)||Hit(EKeys::Gamepad_LeftShoulder);
    bool Confirm=Hit(EKeys::Enter)||Hit(EKeys::Gamepad_FaceButton_Bottom);
    bool Freeze=Hit(EKeys::SpaceBar)||Hit(EKeys::Gamepad_Special_Right);
    int Speed=Hit(EKeys::One)?1:Hit(EKeys::Two)?10:Hit(EKeys::Three)?1000:0;
    if (!Chair && Hit(EKeys::LeftMouseButton)) {
        int32 W=0,H=0;
        float X=0,Y=0;
        PC->GetViewportSize(W,H);
        if (W && H && PC->GetMousePosition(X,Y)) {
            const FGrid Grid(W,H);
            const auto In=[&](FButtonRect Area){return Area.Contains(Grid,X,Y);};
            Exit|=In(SitaraRadio::Flight);
            Seat|=In(Change);
            RequestRoom|=In(Hall);
            Confirm|=In(Send);
            Freeze|=In(SitaraRadio::Pause);
            if (In(Auto)) Route=0;
            if (In(Shar)) Route=1;
            if (In(Kourou)) Route=2;
            if (In(Normal)) Speed=1;
            if (In(Fast)) Speed=10;
            if (In(Coast)) Speed=1000;
        }
    }
    if (Exit) {ChangeSeat(SI_PILOT,false);return true;}
    if (RequestRoom) {
        if (Paused && !FromGround) {Feedback=TEXT("Resume to change station.");return true;}
        if (OpenRoom() && ChangeSeat(SI_COMMS,false)) {bRoom=true;Room->Focus(9);}
        return true;
    }
    if (Seat) {ChangeSeat(FromGround?SI_PILOT:SI_COMMS,true);return true;}
    if (Freeze) {Issue(Paused?SI_RESUME:SI_PAUSE);return true;}
    if (Speed) {Issue(SI_RATE,Speed);return true;}
    if (Route>=0) {
        if (FromGround && CanSelect(Step)) {
            RadioRoute=Route;
            Feedback.Empty();
        } else Feedback=TEXT("Select the uplink on ground before calling.");
        return true;
    }
    if (!Confirm) return true;
    if (Paused) {Feedback=TEXT("Resume before using the radio.");return true;}
    if (State->GetStringField(TEXT("phase"))==TEXT("failed")) {
        Feedback=TEXT("Mission ended. Open F6 to review.");
        return true;
    }
    const bool Powered=!FromGround && State->GetObjectField(TEXT("habitat"))->GetBoolField(TEXT("powered"));
    switch (Primary(Step,FromGround,Powered)) {
        case ECommand::Request: Issue(SI_CALL,RadioRoute);break;
        case ECommand::Cancel: Issue(SI_CANCEL_CALL);break;
        case ECommand::Reply: Issue(SI_READBACK);break;
        default: Feedback=!FromGround && !Powered?TEXT("Return to F4 and restore main power."):Guidance(Step,FromGround);break;
    }
    return true;
}

void ASitaraHUD::DrawRadio(ASitaraMode& Mode) {
    using namespace SitaraRadio;
    const auto& S=Mode.State;
    const auto Net=S->GetObjectField(TEXT("network"));
    const bool Ground=int(S->GetNumberField(TEXT("role")))==SI_COMMS;
    const bool Paused=S->GetBoolField(TEXT("paused"));
    const bool Ended=S->GetStringField(TEXT("phase"))==TEXT("failed");
    const auto Step=StageOf(Net);
    const int Link=int(Net->GetNumberField(TEXT("station")));
    const int64 Now=RadioTick(S);
    const int64 Launch=RadioTick(S,TEXT("releaseTick"));
    const FGrid G(Canvas->SizeX,Canvas->SizeY);
    const auto Paper=FLinearColor(.87,.92,.94), Dim=FLinearColor(.38,.53,.67);
    const auto Gold=FLinearColor(1,.45,.11), Mint=FLinearColor(.18,.8,.59);
    const auto Rail=FLinearColor(.045,.085,.123), Ink=FLinearColor(.004,.011,.021);
    const auto Bar=[&](float X,float Y,float W,float H,FLinearColor Tint) {
        DrawRect(Tint,G.X+X*G.K,G.Y+Y*G.K,W*G.K,H*G.K);
    };
    const auto Line=[&](double X,double Y,double U,double V,FLinearColor Tint,float W=1) {
        DrawLine(G.X+X*G.K,G.Y+Y*G.K,G.X+U*G.K,G.Y+V*G.K,Tint,G.K*W);
    };
    const auto Text=[&](int X,int Y,int Max,const FString& Value,FLinearColor Tint,float Size=1.f,bool Center=false) {
        const auto Font=GEngine->GetMediumFont();
        float Scale=G.K*Size,W=0,H=0;
        GetTextSize(Value,W,H,Font,Scale);
        if (W>Max*G.K) {Scale*=Max*G.K/W;W=Max*G.K;}
        DrawText(Value,Tint,G.X+X*G.K+(Center?(Max*G.K-W)*.5:0.),G.Y+Y*G.K,Font,Scale);
    };
    const auto Button=[&](FButtonRect B,const FString& Caption,FLinearColor Bg,FLinearColor Fg) {
        Bar(B.X,B.Y,B.W,B.H,Bg);
        Text(B.X+6,B.Y+13,B.W-12,Caption,Fg,1.1,true);
    };
    DrawRect(FLinearColor(.001,.005,.012,.74),0,0,Canvas->SizeX,Canvas->SizeY);
    Bar(0,0,1152,624,Ink);
    Bar(0,0,94,3,Gold);
    Text(28,19,252,TEXT("Orbital radio"),Paper,1.94);
    Text(292,26,325,Ground?TEXT("GROUND    /    COMMUNICATIONS"):TEXT("CREW    /    CAPSULE"),Gold,1.1);
    Text(695,26,164,TEXT("T+")+Elapsed(Now-Launch),Paper,1.19);
    Text(870,26,113,Paused?TEXT("PAUSED"):FString::Printf(TEXT("%gx"),S->GetNumberField(TEXT("rate"))),
        Paused?Gold:Mint,1.2);
    Button(SitaraRadio::Flight,TEXT("T    Flight"),Rail,Paper);
    Bar(28,76,1096,1,Rail);
    Bar(723,95,1,506,Rail);
    Text(28,96,238,TEXT("GROUND TRACKING"),Dim,1.06);
    Text(275,96,427,TEXT("Rehearsal   /   Ideal horizon, coast estimate"),Dim,1);
    const auto& Sites=Net->GetArrayField(TEXT("stations"));
    for (int I=0;I<Sites.Num();++I) {
        const auto Site=Sites[I]->AsObject();
        const bool Seen=Site->GetBoolField(TEXT("visible")),Online=Link==I+1;
        const auto Tint=Online?Mint:Seen?Gold:Dim;
        const int X=29+344*I,Y=220;
        const double Az=Site->GetNumberField(TEXT("azimuth")),El=Site->GetNumberField(TEXT("elevation"));
        const int64 Edge=RadioTick(Site,TEXT("edge"));
        Text(X,133,169,Site->GetStringField(TEXT("name")),Paper,1.32);
        Text(X+177,136,145,Online?TEXT("LINKED"):Seen?TEXT("IN VIEW"):TEXT("BELOW"),Tint,1.05);
        const int CX=X+53;
        for (const int R:{23,46}) {
            for (int J=0;J<36;++J) {
                const auto P=SkyPoint(J*10.,0),Q=SkyPoint((J+1)*10.,0);
                Line(CX+P.X*R,Y+P.Y*R,CX+Q.X*R,Y+Q.Y*R,R==23?Rail:Dim);
            }
        }
        Line(CX-46,Y,CX+46,Y,Rail);
        Line(CX,Y-46,CX,Y+46,Rail);
        Text(CX-6,Y-68,13,TEXT("N"),Dim,.9);
        const auto P=SkyPoint(Az,El);
        Line(CX,Y,CX+P.X*46,Y+P.Y*46,Tint,1.5);
        Bar(CX+P.X*46-4,Y+P.Y*46-4,8,8,Tint);
        if (!Seen) Bar(CX+P.X*46-2,Y+P.Y*46-2,4,4,Ink);
        Text(X+125,173,201,FString::Printf(TEXT("El  %+.1f    Az  %03.0f"),El,Az),Paper,1.08);
        Text(X+125,200,201,FString::Printf(TEXT("%.0f km   /   %.1f ms"),Site->GetNumberField(TEXT("range"))*.001,
            Site->GetNumberField(TEXT("lightSeconds"))*1000.),Dim,1);
        Text(X+125,228,201,Edge>Now?FString(Seen?TEXT("Set in   "):TEXT("Rise in   "))+Elapsed(Edge-Now):
            FString(TEXT("No edge predicted")),Tint,1.09);
        if (Online) Text(X+125,252,200,FString::Printf(TEXT("Delivery   %.2f s"),Site->GetNumberField(TEXT("delay"))),Mint);
    }
    Text(28,286,671,TEXT("Angles in degrees    /    North up    /    Open square shows bearing only"),Dim,.95);
    Bar(28,315,669,1,Rail);

    // Only the crew can inspect the local bus or undelivered storage.
    const auto Packet=[&](const TCHAR* Name) -> TSharedPtr<FJsonObject> {
        return Net->HasTypedField<EJson::Object>(Name)?Net->GetObjectField(Name):nullptr;
    };
    const auto Local=Ground?TSharedPtr<FJsonObject>{}:S->GetObjectField(TEXT("habitat"));
    const bool Bus=Local && Local->GetBoolField(TEXT("powered"));
    const bool Radio=Bus && Local->GetBoolField(TEXT("radio"));
    const auto Readings=[&](int Y,const FString& Title,const TSharedPtr<FJsonObject>& Data,
                            const FString& Status,FLinearColor Tint) {
        Text(28,Y,269,Title,Tint,1.1);
        Text(299,Y,403,Status,Tint,1.03);
        if (!Data) {
            Text(28,Y+41,654,Ground?TEXT("No packet received. Values unavailable."):
                Bus?TEXT("No recorded reply."):TEXT("Instruments offline. Restore the main bus in F4."),Dim,1.08);
            return;
        }
        const auto N=[&](const TCHAR* Key){return Data->GetNumberField(Key);};
        const int Warnings=int(N(TEXT("alarms")));
        Text(28,Y+32,156,FString::Printf(TEXT("%.2f kPa"),.001*N(TEXT("airPa"))),Paper,1.26);
        Text(195,Y+32,142,FString::Printf(TEXT("%.1f Pa"),N(TEXT("co2Pa"))),Paper,1.26);
        Text(342,Y+32,120,FString::Printf(TEXT("%.1f%%"),100*N(TEXT("charge"))),Paper,1.26);
        Text(476,Y+32,104,FString::Printf(TEXT("%.1f C"),N(TEXT("kelvin"))-273.15),Paper,1.26);
        Text(587,Y+32,111,FString::Printf(TEXT("%.0f W"),N(TEXT("drawnW"))),Paper,1.26);
        Text(28,Y+61,156,TEXT("Pressure"),Dim);
        Text(195,Y+61,142,TEXT("CO2"),Dim);
        Text(342,Y+61,120,TEXT("Charge"),Dim);
        Text(476,Y+61,104,TEXT("Cabin"),Dim);
        Text(587,Y+61,111,TEXT("Bus load"),Dim);
        FString Trace=Data==Local?TEXT("Current cabin sample"):
            TEXT("Sample   T+")+Elapsed(RadioTick(Data)-Launch,true);
        if (RadioTick(Data,TEXT("received"))>=0) Trace+=TEXT("      Received   T+")+
            Elapsed(RadioTick(Data,TEXT("received"))-Launch,true);
        Text(28,Y+88,523,Trace,Dim,.97);
        Text(556,Y+88,143,Warnings?TEXT("CAUTION"):TEXT("No alarms"),Warnings?Gold:Mint,.97);
    };
    const auto Stamp=[&](const TSharedPtr<FJsonObject>& P) {
        return P?FString::Printf(TEXT("%s    /    Age   %s"),StationName(int(P->GetNumberField(TEXT("station")))),
            *Elapsed(Now-RadioTick(P),true)):FString();
    };
    const auto Latest=Ground?Packet(TEXT("latest")):Local;
    const bool Current=Net->GetBoolField(TEXT("fresh"));
    if (Ground) Readings(334,Current?TEXT("TELEMETRY"):Latest?TEXT("LAST SAMPLE   /   HELD"):TEXT("NO TELEMETRY"),
        Latest,Stamp(Latest),Current?Mint:Gold);
    else Readings(334,TEXT("CREW INSTRUMENTS"),Bus?Local:nullptr,
        Radio?TEXT("Radio powered"):TEXT("Radio offline   /   Check F4"),Radio?Mint:Gold);
    Bar(28,461,669,1,Rail);
    const auto Stored=Ground?TSharedPtr<FJsonObject>{}:Packet(TEXT("stored"));
    const auto Reply=Stored?Stored:Packet(TEXT("report"));
    const bool Delivered=Step==ECall::Received;
    Readings(478,Stored?TEXT("RECORDED ON BOARD"):Delivered?TEXT("REPLY RECEIVED"):TEXT("LAST REPLY"),
        !Ground && !Bus?nullptr:Reply,Stored?TEXT("Awaiting delivery"):Stamp(Reply),Delivered?Mint:Dim);

    Text(28,593,659,Ground?FString(TEXT("Data link only   /   No voice channel")):Mode.SoundCaption,Dim,.96);
    Text(750,96,174,TEXT("CABIN REPORT"),Dim,1.06);
    Text(927,96,195,Link?FString(TEXT("Via "))+StationName(Link):FString(TEXT("No carrier")),Link?Mint:Gold,1.06);
    const int Done=Progress(Step,Ground);
    const int Via=int(Net->GetNumberField(TEXT("via")));
    const int64 Queued=RadioTick(Net,TEXT("queued"));
    const int64 Asked=RadioTick(Net,TEXT("asked"));
    const auto Path=[&](int I,const TCHAR* Name,const FString& Detail) {
        const int Y=137+I*39;
        const bool Complete=Done>I && (I<3 || Delivered);
        const auto Tone=Complete?Mint:I==Done || (I==3 && Done==4)?Gold:Dim;
        if (I<3) Bar(756,Y+15,2,35,Rail);
        Bar(752,Y+5,10,10,Tone);
        if (!Complete) Bar(754,Y+7,6,6,Ink);
        Text(777,Y,169,Name,Complete?Paper:Tone,1.07);
        Text(946,Y,178,Detail,Tone,1.02);
    };
    Path(0,TEXT("Request"),Queued<0?TEXT("Standby"):TEXT("T+")+Elapsed(Queued-Launch));
    Path(1,TEXT("Uplink"),Via?StationName(Via):StationName(Mode.RadioRoute));
    Path(2,TEXT("Crew call"),Asked<0?FString(TEXT("Pending")):TEXT("T+")+Elapsed(Asked-Launch,true));
    Path(3,TEXT("Delivery"),Delivered && Reply?StationName(int(Reply->GetNumberField(TEXT("station")))):
        Stored?TEXT("On board"):TEXT("Pending"));
    Text(750,294,374,Mode.Feedback.IsEmpty()?Guidance(Step,Ground):Mode.Feedback,
        Mode.Feedback.IsEmpty()?Paper:Gold,1.04);
    const bool Select=Ground && CanSelect(Step);
    Text(750,329,374,Select?TEXT("UPLINK     /     Left or right to choose"):TEXT("UPLINK     /     Ground selection"),Dim,.98);
    const auto Route=[&](FButtonRect B,int Id) {
        const bool Chosen=Mode.RadioRoute==Id;
        Button(B,StationName(Id),Chosen?(Select?Gold:Paper):Rail,Chosen?Ink:Select?Paper:Dim);
    };
    Route(Auto,0);Route(Shar,1);Route(Kourou,2);
    const auto Action=Primary(Step,Ground,Bus);
    const bool Ready=Action!=ECommand::None && !Paused && !Ended;
    const TCHAR* Caption=Ended?TEXT("Mission ended"):Paused?TEXT("Resume for radio controls"):
        Action==ECommand::Request?TEXT("Enter    Request cabin report"):
        Action==ECommand::Cancel?TEXT("Enter    Cancel queued request"):
        Action==ECommand::Reply?TEXT("Enter    Record and send reply"):
        Ground?TEXT("Waiting for crew report"):!Bus?TEXT("Crew instruments offline"):
        Stored?TEXT("Sending on next available link"):TEXT("Awaiting a request");
    Button(Send,Caption,Ready?Gold:Rail,Ready?Ink:Dim);
    Button(Change,Ground?TEXT("K    Crew"):TEXT("K    Ground"),Rail,Paused?Dim:Paper);
    Button(Hall,TEXT("B    Room"),Rail,Paused && !Ground?Dim:Paper);
    Bar(750,551,374,1,Rail);
    Button(SitaraRadio::Pause,Paused?TEXT("Space   Resume"):TEXT("Space   Pause"),Rail,Paused?Gold:Paper);
    const auto Speed=[&](FButtonRect B,int Rate) {
        const bool Chosen=Rate==int(S->GetNumberField(TEXT("requested")));
        Button(B,FString::Printf(TEXT("%dx"),Rate),Chosen?Paper:Rail,Chosen?Ink:Paper);
    };
    Speed(Normal,1);Speed(Fast,10);Speed(Coast,1000);
}
