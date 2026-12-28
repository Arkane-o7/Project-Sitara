#include "SitaraMode.h"
#include "LaunchRoom.h"
#include "ControlReadout.h"
#include "SeaChart.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"

void ASitaraMode::PaintRoom(UCanvas* C,int32 Width,int32 Height) {
    using namespace SitaraControl;
    if (!State || !Room || !C || Width<1 || Height<1) return;
    const auto Range=State->GetObjectField(TEXT("range"));
    const auto Packet=Range->HasTypedField<EJson::Object>(TEXT("packet"))?Range->GetObjectField(TEXT("packet")):Report();
    const double Time=State->GetNumberField(TEXT("world"));
    Room->Packet=Packet?Packet->GetStringField(TEXT("tick")):FString(TEXT("-"));
    Room->Mission=ClockText(State->GetNumberField(TEXT("met")));
    Room->UTC=FDateTime::FromUnixTimestamp(int64(State->GetNumberField(TEXT("epoch"))+Time)).ToString(TEXT("%H:%M:%S"));
    Room->bFresh=Range->GetBoolField(TEXT("fresh"));
    ++Room->Updates;
    const bool WeatherVeto=Range->GetBoolField(TEXT("weatherVeto"));
    const bool CrewVeto=Range->GetBoolField(TEXT("crewVeto"));
    const bool Veto=Range->GetBoolField(TEXT("veto")),Held=State->GetBoolField(TEXT("hold"));
    const bool Active=Range->GetBoolField(TEXT("active")),Clear=Range->GetBoolField(TEXT("cleared"));
    const auto Phase=State->GetStringField(TEXT("phase"));
    const int32 Received=int(Range->GetNumberField(TEXT("answered"))),Approved=int(Range->GetNumberField(TEXT("approved")));
    const FString Stage=Phase==TEXT("scrub")?TEXT("SCRUBBED"):Held?TEXT("COUNT HELD") :(Veto||CrewVeto||WeatherVeto)?TEXT("NO GO"):
        Phase==TEXT("countdown")?TEXT("COUNT RUNNING"):Phase==TEXT("pad")?Clear?TEXT("CLEARED"):TEXT("PRELAUNCH"):
        Range->GetBoolField(TEXT("contact"))?TEXT("TRACKING"):TEXT("NO CARRIER");
    const FLinearColor White(.79,.89,1.),Blue(.23,.63,.97),Green(.16,.83,.44),Amber(1.,.515,.13),Red(1.,.19,.13);
    const FLinearColor Dark(.004,.011,.024),Rule(.032,.077,.14);
    const auto Tint=Room->bFresh?Green:Amber,Accent=Veto||CrewVeto||WeatherVeto||Held||Phase==TEXT("scrub")?Red:Clear?Green:Amber;
    const FString RX=Room->bFresh?TEXT("RX"):Packet?TEXT("STALE"):TEXT("WAIT");
    const double K=Width/1536.;
    int32 Cell=0;
    auto P=[&](double X,double Y){return FVector2D(K*(384*(Cell%4)+X),K*(288*(Cell/4)+Y));};
    auto Line=[&](double X,double Y,double Right,double End,FLinearColor Ink,double Depth) {
        C->K2_DrawLine(P(X,Y),P(Right,End),Depth*K,Ink);
    };
    // Thick line caps extend beyond the endpoints and bleed into the
    // neighbouring monitor. Draw filled regions with exact pixel extents.
    auto Rect=[&](double X,double Y,double W,double H,FLinearColor Ink) {
        C->K2_DrawTexture(nullptr,P(X,Y),FVector2D(W*K,H*K),FVector2D::ZeroVector,
            FVector2D(1.,1.),Ink,BLEND_Opaque);
    };
    auto Text=[&](double X,double Y,const FString& Value,double Size,FLinearColor Ink,bool Right=false,double Limit=355.) {
        auto* Font=GEngine->GetMediumFont();
        const FVector2D Bounds=C->K2_TextSize(Font,Value);
        const double Scale=FMath::Min(Size/FMath::Max(1.,Bounds.Y),Limit/FMath::Max(1.,Bounds.X));
        C->K2_DrawText(Font,Value,P(X-(Right?Scale*Bounds.X:0.),Y-Scale*Bounds.Y*.5),FVector2D(K*Scale),Ink,
            0.,FLinearColor::Transparent,FVector2D::ZeroVector,false,false,false);
    };
    const auto Track=Range->GetObjectField(TEXT("tracking"));
    const auto Fix=SubReport(Track,TEXT("sample")),Offset=SubReport(Fix,TEXT("offset"));
    const auto Advisory=SubReport(Track,TEXT("flag"));
    const bool Tracking=Track->GetBoolField(TEXT("fresh"));
    Room->TrackTick=Fix?Fix->GetStringField(TEXT("tick")):FString(TEXT("-"));
    Room->Deviation=Offset?Offset->GetNumberField(TEXT("distance")):-1.;
    auto Banner=[&](int32 I,const TCHAR* Name){
        Cell=I;
        Rect(1,1,382,48,FLinearColor(.006,.041,.108));
        Rect(2,1,7,48,Blue);
        Text(21,25,Name,31,White,false,222);
        const bool Path=I>=14;
        const auto& Stamp=Path?Room->TrackTick:Room->Packet;
        const bool Sampled=Stamp!=TEXT("-");
        const auto Tone=Path?(Tracking?Green:Amber):Tint;
        Text(365,25,Path?FString(Tracking?TEXT("RX"):Sampled?TEXT("STALE"):TEXT("WAIT")):RX,23,Tone,true,100);
        Text(17,265,Sampled?FString(TEXT("PACKET  "))+Stamp:TEXT("AWAITING CARRIER"),21,Tone);
        if (Sampled) Text(365,265,FString::Printf(TEXT("%.1f s"),Time-.05*FCString::Atod(*Stamp)),22,Tone,true,116);
    };
    auto Row=[&](int32 I,const FString& Name,const FString& Data,FLinearColor Ink) {
        const double Y=79.+I*36.;
        if (I%2==0) Rect(13,Y-16.5,358,33,FLinearColor(.006,.017,.044));
        Text(20,Y,Name,24,Blue,false,166);
        Text(362,Y,Data,25,Ink,true,165);
    };
    auto Number=[&](const TCHAR* Key,double Units,int32 Digits)->FString{
        if (!Packet) return TEXT("—");
        const double V=Packet->GetNumberField(Key)*Units;
        return Digits==3?FString::Printf(TEXT("%.3f"),V):Digits==2?FString::Printf(TEXT("%.2f"),V):
            FString::Printf(TEXT("%.1f"),V);
    };
    Text(20,29,TEXT("SDSC    /    REHEARSAL"),27,Blue);
    Text(362,97,Room->Mission,62,White,true);
    Rect(18,146.5,348,63,Accent);
    Text(32,178,Stage,40,Dark,false,320);
    Text(20,247,TEXT("UTC     ")+Room->UTC,32,White);
    Banner(1,TEXT("STATION POLL"));
    const int32 Checks=Packet?int(Packet->GetNumberField(TEXT("checks"))):0;
    for (int32 I=0;I<5;++I) {
        const int32 Bit=1<<I;
        const bool Stop=(I==3 && WeatherVeto) || (I==0 && CrewVeto) || (I==1 && Veto) || ((Received&Bit)!=0 && (Approved&Bit)==0);
        const FString Status=Stop?TEXT("NO GO"):Active && !(Received&Bit)?TEXT("POLLING"):
            (Approved&Bit)?TEXT("GO"):!Room->bFresh || !(Checks&Bit)?TEXT("WAIT"):TEXT("READY");
        Row(I,FString(Stations[I]).ToUpper(),Status,Stop?Red:Status==TEXT("GO") || Status==TEXT("READY")?Green:Amber);
    }
    Banner(2,TEXT("FLIGHT DATA"));
    Row(0,TEXT("HEIGHT km"),Number(TEXT("altitude"),.001,3),White);
    Row(1,TEXT("SPEED m/s"),Number(TEXT("velocity"),1.,1),White);
    Row(2,TEXT("Q kPa"),Number(TEXT("dynamic"),.001,2),White);
    Row(3,TEXT("THRUST kN"),Number(TEXT("thrust"),.001,1),White);
    Row(4,TEXT("MASS t"),Number(TEXT("mass"),.001,2),White);
    Banner(3,TEXT("WIND   m/s"));
    const auto& Rows=Range->GetArrayField(TEXT("plot"));
    if (!Rows.IsEmpty()) {
        auto Value=[&](int I,int J){return Rows[I]->AsArray()[J]->AsNumber();};
        double Low=Value(0,6)*.001-.015,High=Low+.03;
        for (int I=0;I<Rows.Num();++I) {
            Low=FMath::Min(Low,Value(I,6)*.001-.015);
            High=FMath::Max(High,Value(I,6)*.001+.015);
        }
        for (int I=0;I<5;++I) Line(84,79+I*37,359,79+I*37,Rule,1.5);
        for (int I=0;I<7;++I) Line(84+45*I,79,84+45*I,227,Rule,1.5);
        Text(16,79,FString::Printf(TEXT("%.2f"),High),20,White,false,63);
        Text(16,226,FString::Printf(TEXT("%.2f"),Low),20,White,false,63);
        auto X=[&](int I){return 358.-(Value(Rows.Num()-1,0)-Value(I,0))*274./1200.;};
        auto Y=[&](int I){return 76.+150.*(High-Value(I,6)*.001)/(High-Low);};
        for (int I=1;I<Rows.Num();++I)
            if (Value(I,0)-Value(I-1,0)<=10) Line(X(I-1),Y(I-1),X(I),Y(I),Green,3.);
        Text(356,97,Number(TEXT("wind"),1.,2),35,White,true);
    } else Text(31,159,Range->GetBoolField(TEXT("contact"))?TEXT("ACQUIRING"):TEXT("NO CARRIER"),33,Amber);
    Banner(4,TEXT("INTERFACES"));
    const int Belts=Packet?int(Packet->GetNumberField(TEXT("belts"))):0;
    Row(0,TEXT("RESTRAINTS"),Packet?FString::Printf(TEXT("%d / 3"),(Belts&1)+(Belts>>1&1)+(Belts>>2&1)):TEXT("—"),White);
    Row(1,TEXT("COVERS"),!Packet?TEXT("—"):Packet->GetBoolField(TEXT("sealed"))?TEXT("SEALED"):TEXT("OPEN"),White);
    auto Percent=[&](const TCHAR* Name)->FString{
        return Packet?FString::Printf(TEXT("%.0f%%"),100.*Packet->GetNumberField(Name)):TEXT("—");
    };
    Row(2,TEXT("ACCESS ARM"),Percent(TEXT("arm")),White);
    Row(3,TEXT("SERVICES"),Percent(TEXT("service")),White);
    Row(4,TEXT("CREW"),!Packet?TEXT("—"):Packet->GetBoolField(TEXT("checked"))?TEXT("READY"):TEXT("WAIT"),White);
    Banner(5,TEXT("PROPULSION"));
    Row(0,TEXT("MASS kg"),Number(TEXT("mass"),1.,1),White);
    Row(1,TEXT("FLOW kg/s"),Number(TEXT("flow"),1.,1),White);
    Row(2,TEXT("THRUST kN"),Number(TEXT("thrust"),.001,1),White);
    Row(3,TEXT("REPORT"),Veto?TEXT("NO GO"):TEXT("NO VETO"),Veto?Red:Blue);
    Row(4,TEXT("STATION"),TEXT("SHAR"),White);
    Cell=6;
    const FRecoveryWatch Search(State);
    const auto Optics=Range->GetObjectField(TEXT("optical"));
    if (int32(State->GetNumberField(TEXT("role")))==SI_RECOVERY && Search.Chart && !Optics->GetBoolField(TEXT("visible"))) {
        DrawSeaChart(Search,Rect,Line,Text,White,Blue,Amber,Green);
    } else {
        Text(20,54,TEXT("OPTICAL TRACKER"),31,Blue);
        Text(20,134,TEXT("NO VIEW"),51,Amber);
        const auto Mode=Optics->GetStringField(TEXT("state"));
        Text(20,226,Mode==TEXT("horizon")?TEXT("BELOW CAMERA HORIZON"):TEXT("BELOW RESOLUTION"),26,White);
    }
    Banner(7,TEXT("EVENT LOG"));
    int Index=0;
    for (const auto& Raw:Range->GetArrayField(TEXT("notices"))) {
        if (Index>=5) break;
        const auto Entry=Raw->AsObject();
        const double Y=78.+Index*36.;
        Text(18,Y,FString::Printf(TEXT("%.1f"),.05*FCString::Atod(*Entry->GetStringField(TEXT("tick")))),20,Blue,false,99);
        Text(122,Y,Notice(Entry),23,White,false,244);
        ++Index;
    }
    Banner(10,TEXT("CREW SYSTEMS"));
    Row(0,TEXT("AIR kPa"),Number(TEXT("airPa"),.001,3),White);
    Row(1,TEXT("O2 kPa"),Number(TEXT("o2Pa"),.001,3),White);
    Row(2,TEXT("CO2 Pa"),Number(TEXT("co2Pa"),1.,1),White);
    Row(3,TEXT("TEMP K"),Number(TEXT("kelvin"),1.,2),White);
    const bool Alerts=Packet && Packet->GetNumberField(TEXT("alarms"))!=0;
    Row(4,TEXT("CAUTIONS"),!Packet?TEXT("—"):Alerts?TEXT("ACTIVE"):TEXT("NONE"),Alerts?Amber:White);
    Banner(11,TEXT("CABIN CHECK"));
    Row(0,TEXT("BATTERY"),Percent(TEXT("charge")),White);
    Row(1,TEXT("LOAD W"),Number(TEXT("drawnW"),1.,1),White);
    Row(2,TEXT("COOLING"),!Packet?TEXT("—"):(int(Packet->GetNumberField(TEXT("switches")))&8)?TEXT("ON"):TEXT("OFF"),White);
    Row(3,TEXT("BELTS"),Packet?FString::Printf(TEXT("%d / 3"),(Belts&1)+(Belts>>1&1)+(Belts>>2&1)):TEXT("—"),White);
    Row(4,TEXT("REPORT"),CrewVeto?Range->GetBoolField(TEXT("canReviewCrew"))?TEXT("REVIEW"):TEXT("NO GO"):TEXT("NO VETO"),CrewVeto?Red:Blue);
    Banner(12,TEXT("WEATHER  /  TEST"));
    Row(0,TEXT("PAD m/s"),Number(TEXT("wind"),1.,2),Packet && Packet->GetNumberField(TEXT("wind"))>
        Range->GetNumberField(TEXT("windLimit"))?Red:White);
    Row(1,TEXT("CELL km"),Packet && Packet->HasTypedField<EJson::Null>(TEXT("cellRange"))?
        TEXT("NONE"):Number(TEXT("cellRange"),.001,2),White);
    Row(2,TEXT("FLASHES"),Number(TEXT("flashes"),1.,0),White);
    Row(3,TEXT("MIN WAIT s"),Packet?FString::FromInt(FMath::CeilToInt(Packet->GetNumberField(TEXT("holdSeconds")))):TEXT("—"),White);
    Row(4,TEXT("REPORT"),WeatherVeto?Range->GetBoolField(TEXT("canReviewWeather"))?TEXT("REVIEW"):TEXT("NO GO"):
        TEXT("NO VETO"),WeatherVeto?Red:Blue);
    Banner(13,TEXT("PROFILE  m/s"));
    Row(0,TEXT("EAST"),Number(TEXT("eastWind"),1.,2),White);
    Row(1,TEXT("NORTH"),Number(TEXT("northWind"),1.,2),White);
    Row(2,TEXT("2 km"),Number(TEXT("wind2km"),1.,2),White);
    Row(3,TEXT("6 km"),Number(TEXT("wind6km"),1.,2),White);
    Row(4,TEXT("SHEAR 2 km"),Number(TEXT("shear"),1.,2),White);
    const auto Measured=[](const Report& Source,const TCHAR* Key,int Precision=1,double Factor=1.)->FString{
        return Source?FString::Printf(TEXT("%.*f"),Precision,Source->GetNumberField(Key)*Factor):FString(TEXT("—"));
    };
    const FString TrackTitle=FString(TEXT("RTN  /  "))+Tracks[int32(Track->GetNumberField(TEXT("body")))];
    Banner(14,*TrackTitle);
    Row(0,TEXT("RADIAL m"),Measured(Offset,TEXT("radial")),White);
    Row(1,TEXT("TRANS. m"),Measured(Offset,TEXT("transverse")),White);
    Row(2,TEXT("NORMAL m"),Measured(Offset,TEXT("normal")),White);
    Row(3,TEXT("OFFSET m"),Measured(Offset,TEXT("distance")),Room->Deviation>Track->GetNumberField(TEXT("limit"))?Amber:White);
    Row(4,TEXT("DELTA m/s"),Measured(Offset,TEXT("deltaV")),Offset &&
        Offset->GetNumberField(TEXT("deltaV"))>Track->GetNumberField(TEXT("speedLimit"))?Amber:White);
    Banner(15,TEXT("GROUND TRACK"));
    Row(0,TEXT("LAT deg"),Measured(Fix,TEXT("latitude"),4),White);
    Row(1,TEXT("LON deg"),Measured(Fix,TEXT("longitude"),4),White);
    Row(2,TEXT("ALT km"),Measured(Fix,TEXT("altitude"),2,.001),White);
    Row(3,TEXT("SPEED m/s"),Measured(Fix,TEXT("speed")),White);
    const bool Open=Advisory && Advisory->HasTypedField<EJson::Null>(TEXT("ack"));
    Row(4,TEXT("REPORT"),!Advisory?TEXT("—"):Open?TEXT("OPEN"):TEXT("ACK"),Open?Amber:Blue);
    // A carrier, a telemetry frame and a cabin reply have independent
    // timestamps. The onboard retry copy is not a ground instrument.
    const auto Net=State->GetObjectField(TEXT("network"));
    const auto Latest=SubReport(Net,TEXT("latest")),Delivery=SubReport(Net,TEXT("report"));
    const bool Available=Net->GetBoolField(TEXT("active"));
    const auto& Sites=Net->GetArrayField(TEXT("stations"));
    const auto SiteName=[](int32 Id){return Id==1?TEXT("Sriharikota"):Id==2?TEXT("Kourou"):TEXT("NONE");};
    Room->Receiver=int(Net->GetNumberField(TEXT("station")));
    Room->NetStage=Net->GetStringField(TEXT("stage"));
    Room->NetTick=Latest?Latest->GetStringField(TEXT("tick")):FString(TEXT("-"));
    Room->ReplyTick=Delivery?Delivery->GetStringField(TEXT("tick")):FString(TEXT("-"));
    Room->ReplyPa=Delivery?Delivery->GetNumberField(TEXT("airPa")):-1.;
    const int64 NowTick=FCString::Atoi64(*State->GetStringField(TEXT("tick")));
    const auto SampleAge=[&](const FString& Stamp){
        if (Stamp==TEXT("-")) return FString(TEXT("—"));
        const int64 Delta=NowTick-FCString::Atoi64(*Stamp);
        return FString::Printf(TEXT("%.2f S"),.05*double(Delta));
    };
    Room->NetAge=SampleAge(Room->NetTick);
    Room->ReplyAge=SampleAge(Room->ReplyTick);
    const auto RadioBanner=[&](bool Reply){
        Cell=Reply?17:16;
        Rect(1,1,382,48,FLinearColor(.006,.041,.108));
        Rect(2,1,7,48,Blue);
        const auto& Stamp=Reply?Room->ReplyTick:Room->NetTick;
        const bool HasPacket=Stamp!=TEXT("-");
        const bool Live=Reply?Room->NetStage==TEXT("received"):Net->GetBoolField(TEXT("fresh"));
        const auto Tone=Live?Green:Amber;
        Text(21,25,Reply?TEXT("CABIN REPORT"):TEXT("ORBITAL RADIO"),31,White,false,222);
        Text(365,25,!Available?TEXT("OFF"):Live?TEXT("RX"):!HasPacket?TEXT("WAIT"):Reply?TEXT("PRIOR"):TEXT("HELD"),23,Tone,true,100);
        Text(17,265,HasPacket?FString(TEXT("PACKET  "))+Stamp:!Available?TEXT("AFTER SEPARATION"):
            Reply?TEXT("AWAITING REPLY"):TEXT("AWAITING DATA"),21,Tone);
        Text(365,265,Reply?Room->ReplyAge:Room->NetAge,22,Tone,true,120);
    };
    RadioBanner(false);
    Row(0,TEXT("CARRIER"),SiteName(Room->Receiver),Room->Receiver?Green:Amber);
    for (int32 J=0;J<2;++J) {
        const auto Site=Sites.IsValidIndex(J)?Sites[J]->AsObject():Report();
        const double Edge=Site && Site->HasTypedField<EJson::String>(TEXT("edge"))?
            .05*FCString::Atod(*Site->GetStringField(TEXT("edge"))):-1.;
        const auto Setting=Site && Site->GetBoolField(TEXT("visible"));
        Row(J+1,FString(J?TEXT("KOU"):TEXT("SHAR"))+(Setting?TEXT(" SET"):TEXT(" RISE")),
            Edge>Time?ClockText(Edge-Time+1.e-7).Right(8):FString(TEXT("—")),White);
    }
    const auto Linked=Sites.IsValidIndex(Room->Receiver-1)?Sites[Room->Receiver-1]->AsObject():Report();
    Row(3,TEXT("DELAY s"),Measured(Linked,TEXT("delay"),2),White);
    const int32 Missed=int32(Net->GetNumberField(TEXT("missed")));
    Row(4,TEXT("MISSED"),Available?FString::FromInt(Missed):FString(TEXT("—")),Missed?Amber:White);
    RadioBanner(true);
    Row(0,TEXT("VIA"),Delivery?SiteName(int32(Delivery->GetNumberField(TEXT("station")))):TEXT("—"),White);
    Row(1,TEXT("AIR kPa"),Measured(Delivery,TEXT("airPa"),2,.001),White);
    Row(2,TEXT("CO2 Pa"),Measured(Delivery,TEXT("co2Pa")),White);
    Row(3,TEXT("BATTERY"),Delivery?Measured(Delivery,TEXT("charge"),1,100.)+TEXT("%"):FString(TEXT("—")),White);
    Row(4,TEXT("DELIVERED"),Available?FString::FromInt(int32(Net->GetNumberField(TEXT("completed")))):FString(TEXT("—")),White);
    const auto& Best=Search.Best;
    const auto& Gauge=Search.Sea;
    Room->FixSource=Best?Best->GetStringField(TEXT("source")):FString(TEXT("-"));
    Room->FixEpoch=Best?Best->GetStringField(TEXT("epoch")):FString(TEXT("-"));
    Room->SearchRadius=Best?Best->GetNumberField(TEXT("uncertainty")):-1.;
    Room->ApproachTick=Gauge?Gauge->GetStringField(TEXT("tick")):FString(TEXT("-"));
    Room->SeaLevel=Gauge?Gauge->GetNumberField(TEXT("level")):0.;
    Room->OnShip=Search.Received;
    Room->bPlotHeld=Search.Held;
    Room->PlotStep=Search.Chart?Search.Chart->GetNumberField(TEXT("step")):0.;
    Room->BoatToFix=Search.Chart && Search.Chart->HasTypedField<EJson::Number>(TEXT("boatToFix"))?
        Search.Chart->GetNumberField(TEXT("boatToFix")):-1.;
    const auto Strip=[&](int32 Slot,const TCHAR* Title,const TCHAR* Status,const FString& Footer,FLinearColor Ink) {
        Cell=Slot;
        Rect(1,1,382,48,FLinearColor(.006,.041,.108));
        Rect(2,1,7,48,Blue);
        Text(21,25,Title,31,White,false,211.);
        Text(365,25,Status,23,Ink,true,118.);
        Text(17,265,Footer,21,Ink);
    };
    const auto FixTone=!Best || Search.Predicted || Search.Held?Amber:Green;
    const FString Foot=Best?FString(Search.Predicted?TEXT("LANDING TICK  "):TEXT("FIX TICK  "))+Room->FixEpoch:TEXT("NO POSITION REPORT");
    Strip(18,TEXT("RECOVERY"),Search.Source(),Foot,FixTone);
    Row(0,TEXT("LAT deg"),Measured(Best,TEXT("latitude"),5),White);
    Row(1,TEXT("LON deg"),Measured(Best,TEXT("longitude"),5),White);
    Row(2,TEXT("RADIUS m"),Measured(Best,TEXT("uncertainty")),FixTone);
    Row(3,TEXT("AGE s"),Best && !Search.Predicted?
        FString::Printf(TEXT("%.2f"),.05*(FCString::Atod(*State->GetStringField(TEXT("tick")))-FCString::Atod(*Room->FixEpoch))):FString(TEXT("—")),White);
    Row(4,TEXT("SHIP km"),Measured(Best,TEXT("range"),3,.001),White);
    Strip(19,TEXT("APPROACH"),Gauge?TEXT("LOCAL"):TEXT("STANDBY"),
          Gauge?FString(TEXT("WAVE GAUGE  "))+Room->ApproachTick:TEXT("AWAITING SPLASHDOWN"),Gauge?Green:Amber);
    Row(0,TEXT("LEVEL m"),Measured(Gauge,TEXT("level"),2),White);
    Row(1,TEXT("RISE m/s"),Measured(Gauge,TEXT("vertical"),2),White);
    Row(2,TEXT("BOAT"),Search.Boat?Search.Boat->GetStringField(TEXT("order")).ToUpper():FString(TEXT("—")),White);
    Row(3,TEXT("TRANSFER"),Search.Exit && Search.Exit->GetNumberField(TEXT("active"))?TEXT("ACTIVE"):
        Search.InWell()?TEXT("WELL DECK"):TEXT("—"),White);
    Row(4,TEXT("ON SHIP"),Gauge?FString::Printf(TEXT("%d / 3"),Room->OnShip):FString(TEXT("—")),Room->OnShip==3?Green:White);
    for (Cell=8;Cell<10;++Cell) {
        const bool Mission=Cell==8;
        Text(19,87,Mission?TEXT("MISSION TIME"):TEXT("UT   /   SHAR"),27,Blue);
        Text(365,144,Mission?Room->Mission:Room->UTC,63,Mission?Red:Green,true);
        Text(19,210,Mission?Stage:RX,34,Mission?Accent:Tint);
    }
}
