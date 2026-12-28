#include "SitaraMode.h"
#include "LaunchRoom.h"
#include "ControlReadout.h"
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
    const bool Veto=Range->GetBoolField(TEXT("veto")),Held=State->GetBoolField(TEXT("hold"));
    const bool Active=Range->GetBoolField(TEXT("active")),Clear=Range->GetBoolField(TEXT("cleared"));
    const auto Phase=State->GetStringField(TEXT("phase"));
    const int32 Received=int(Range->GetNumberField(TEXT("answered"))),Approved=int(Range->GetNumberField(TEXT("approved")));
    const FString Stage=Phase==TEXT("scrub")?TEXT("SCRUBBED"):Held?TEXT("COUNT HELD"):Veto?TEXT("NO GO"):
        Phase==TEXT("countdown")?TEXT("COUNT RUNNING"):Phase==TEXT("pad")?Clear?TEXT("CLEARED"):TEXT("PRELAUNCH"):
        Range->GetBoolField(TEXT("contact"))?TEXT("TRACKING"):TEXT("NO CARRIER");
    const FLinearColor White(.79,.89,1.),Blue(.23,.63,.97),Green(.16,.83,.44),Amber(1.,.515,.13),Red(1.,.19,.13);
    const FLinearColor Dark(.004,.011,.024),Rule(.032,.077,.14);
    const auto Tint=Room->bFresh?Green:Amber,Accent=Veto||Held||Phase==TEXT("scrub")?Red:Clear?Green:Amber;
    const FString RX=Room->bFresh?TEXT("RX"):Packet?TEXT("STALE"):TEXT("WAIT");
    const double K=Width/1536.;
    int32 Cell=0;
    auto P=[&](double X,double Y){return FVector2D(K*(384*(Cell%4)+X),K*(288*(Cell/4)+Y));};
    auto Line=[&](double X,double Y,double Right,double End,FLinearColor Ink,double Depth) {
        C->K2_DrawLine(P(X,Y),P(Right,End),Depth*K,Ink);
    };
    auto Text=[&](double X,double Y,const FString& Value,double Size,FLinearColor Ink,bool Right=false,double Limit=355.) {
        auto* Font=GEngine->GetMediumFont();
        const FVector2D Bounds=C->K2_TextSize(Font,Value);
        const double Scale=FMath::Min(Size/FMath::Max(1.,Bounds.Y),Limit/FMath::Max(1.,Bounds.X));
        C->K2_DrawText(Font,Value,P(X-(Right?Scale*Bounds.X:0.),Y-Scale*Bounds.Y*.5),FVector2D(K*Scale),Ink,
            0.,FLinearColor::Transparent,FVector2D::ZeroVector,false,false,false);
    };
    auto Banner=[&](int32 I,const TCHAR* Name){
        Cell=I;
        Line(1,25,383,25,FLinearColor(.006,.041,.108),48);
        Line(6,25,12,25,Blue,48);
        Text(21,25,Name,31,White,false,222);
        Text(365,25,RX,23,Tint,true,100);
        Text(17,265,Packet?FString(TEXT("PACKET  "))+Room->Packet:TEXT("AWAITING CARRIER"),21,Tint);
        if (Packet) Text(365,265,FString::Printf(TEXT("%.1f s"),Time-.05*FCString::Atod(*Room->Packet)),22,Tint,true,116);
    };
    auto Row=[&](int32 I,const FString& Name,const FString& Data,FLinearColor Ink) {
        const double Y=79.+I*36.;
        if (I%2==0) Line(13,Y,371,Y,FLinearColor(.006,.017,.044),33.);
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
    Line(18,178,366,178,Accent,63.);
    Text(32,178,Stage,40,Dark,false,320);
    Text(20,247,TEXT("UTC     ")+Room->UTC,32,White);
    Banner(1,TEXT("STATION POLL"));
    const int32 Checks=Packet?int(Packet->GetNumberField(TEXT("checks"))):0;
    for (int32 I=0;I<5;++I) {
        const int32 Bit=1<<I;
        const bool Stop=(I==1 && Veto) || ((Received&Bit)!=0 && (Approved&Bit)==0);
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
    Text(20,54,TEXT("OPTICAL TRACKER"),31,Blue);
    Text(20,134,TEXT("NO VIEW"),51,Amber);
    const auto Mode=Range->GetObjectField(TEXT("optical"))->GetStringField(TEXT("state"));
    Text(20,226,Mode==TEXT("horizon")?TEXT("BELOW CAMERA HORIZON"):TEXT("BELOW RESOLUTION"),26,White);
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
    for (Cell=8;Cell<10;++Cell) {
        const bool Mission=Cell==8;
        Text(19,87,Mission?TEXT("MISSION TIME"):TEXT("UT   /   SHAR"),27,Blue);
        Text(365,144,Mission?Room->Mission:Room->UTC,63,Mission?Red:Green,true);
        Text(19,210,Mission?Stage:RX,34,Mission?Accent:Tint);
    }
}
