#include "SitaraMode.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"
#include "InputCoreTypes.h"
#include "InputKeyEventArgs.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonSerializer.h"
#include "UnrealClient.h"
#include "sitara/api.h"

namespace {
using FMapJson=TSharedPtr<FJsonObject>;
using FSamples=TArray<TSharedPtr<FJsonValue>>;
constexpr double MapDistance=3.4;
FVector Triple(const FSamples& A,int I=0) {
    return FVector(A[I]->AsNumber(),A[I+1]->AsNumber(),A[I+2]->AsNumber());
}
FMapJson BodyOf(const FMapJson& State,int Body) {
    return Body?State->GetArrayField(TEXT("parts"))[Body-1]->AsObject():State;
}
bool Flying(const FMapJson& State,int Body) {
    if (!Body) return true;
    const auto& Part=BodyOf(State,Body);
    return !Part->GetBoolField(TEXT("attached")) && !Part->HasField(TEXT("pending")) &&
        Part->HasTypedField<EJson::Null>(TEXT("landed"));
}
FString MapTime(double Time) {
    const int S=FMath::FloorToInt(FMath::Abs(Time));
    return FString::Printf(TEXT("%02d:%02d:%02d"),S/3600,(S/60)%60,S%60);
}
FString MapSoon(double Time) {
    const int S=FMath::RoundToInt(Time);
    return FString::Printf(TEXT("+%02d:%02d"),S/60,S%60);
}
}

struct FSitaraMap {
    FMapJson Plan;
    int Body=0;
    int Layer=0;
    int Preview=0;
    int64 Computed=-1;
    uint32 Events=0;
    double Yaw=0,Tilt=0,Zoom=1;
    double Focal=0;
    bool Follow=true;
    FVector EyeAxis,East,North;
    FString Lost;
    double LostAt=0.;
    struct Caption { FString Label; double X,Y,W; };
    TArray<Caption> Labels;

    void Center() {
        Yaw=Tilt=0;
        Zoom=1;
        Follow=true;
        Preview=0;
    }
    void Select(int Id) {
        Body=Id;
        Lost.Reset();
        Computed=-1;
        Plan.Reset();
        Center();
    }
    void Refresh(si_session* Session,const FMapJson& State) {
        if (!Flying(State,Body)) {
            const auto Name=BodyOf(State,Body)->GetStringField(TEXT("id"));
            Select(0);
            Lost=Name+TEXT(" reached the surface");
            LostAt=State->GetNumberField(TEXT("world"));
        }
        const double Age=State->GetNumberField(TEXT("world"))-LostAt;
        if (Age>12. || Age<0.) Lost.Reset();
        const int64 Tick=si_tick(Session);
        const uint32 Count=si_event_count(Session);
        if (Tick==Computed && Events==Count) return;
        TArray<ANSICHAR> Bytes;
        Bytes.SetNumUninitialized(100000);
        auto N=si_read(Session,SI_FORECAST,Body,Bytes.GetData(),Bytes.Num());
        if (N>static_cast<size_t>(Bytes.Num())) {
            Bytes.SetNumUninitialized(static_cast<int32>(N));
            N=si_read(Session,SI_FORECAST,Body,Bytes.GetData(),Bytes.Num());
        }
        FMapJson Next;
        if (!N || !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(FString(UTF8_TO_TCHAR(Bytes.GetData()))),Next)
            || !Next || Next->GetStringField(TEXT("tick"))!=State->GetStringField(TEXT("tick"))
            || Next->GetNumberField(TEXT("events"))!=Count) {
            Plan.Reset();
            return;
        }
        Plan=MoveTemp(Next);
        Computed=Tick;
        Events=Count;
        Preview=FMath::Clamp(Preview,0,Plan->GetArrayField(TEXT("path")).Num()/7-1);
    }
};

bool ASitaraMode::MapInput(APlayerController* PC,float Seconds)
{
    const auto Hit=[PC](FKey K){return PC->WasInputKeyJustPressed(K);};
    if (Hit(EKeys::L) || Hit(EKeys::Gamepad_RightThumbstick) ||
        (Globe && (Hit(EKeys::Escape) || Hit(EKeys::Gamepad_FaceButton_Right)))) {
        if (Globe) Globe.Reset();
        else {
            bShowRig=false; bShowHud=true;
            Globe=MakeShared<FSitaraMap>();
            const int Lens=FlightView();
            const int Body=Lens>2?Lens-2:Lens?4:0;
            if (Flying(State,Body)) Globe->Select(Body);
        }
        return true;
    }
    if (!Globe) return false;
    auto& Map=*Globe;
    if (Hit(EKeys::Tab)) bShowHud=!bShowHud;
    if (Hit(EKeys::SpaceBar) || Hit(EKeys::Gamepad_Special_Right))
        Issue(State->GetBoolField(TEXT("paused"))?SI_RESUME:SI_PAUSE);
    if (Hit(EKeys::One)) Issue(SI_RATE,1);
    if (Hit(EKeys::Two)) Issue(SI_RATE,10);
    if (Hit(EKeys::Three)) Issue(SI_RATE,1000);
    if (Hit(EKeys::Home) || Hit(EKeys::Gamepad_FaceButton_Bottom)) Map.Center();
    if (Hit(EKeys::D) || Hit(EKeys::Gamepad_FaceButton_Top)) {
        const int Slots=State->GetArrayField(TEXT("parts")).Num()+1;
        int Next=Map.Body;
        do { Next=(Next+1)%Slots; } while (!Flying(State,Next));
        Map.Select(Next);
    }
    if (Hit(EKeys::G) || Hit(EKeys::Gamepad_FaceButton_Left)) Map.Layer=(Map.Layer+1)%3;
    if (Hit(EKeys::W) || Hit(EKeys::Gamepad_DPad_Up)) Map.Preview+=4;
    if (Hit(EKeys::S) || Hit(EKeys::Gamepad_DPad_Down)) Map.Preview=FMath::Max(0,Map.Preview-4);
    if (Map.Plan) Map.Preview=FMath::Min(Map.Preview,Map.Plan->GetArrayField(TEXT("path")).Num()/7-1);
    if (Hit(EKeys::MouseScrollUp) || Hit(EKeys::Equals) || Hit(EKeys::Gamepad_RightShoulder))
        Map.Zoom=FMath::Min(3.,Map.Zoom*1.18);
    if (Hit(EKeys::MouseScrollDown) || Hit(EKeys::Hyphen) || Hit(EKeys::Gamepad_LeftShoulder))
        Map.Zoom=FMath::Max(.62,Map.Zoom/1.18);
    float X=0,Y=0;
    if (PC->IsInputKeyDown(EKeys::LeftMouseButton)) PC->GetInputMouseDelta(X,Y);
    const auto Axis=[PC](FKey Key) { const float V=PC->GetInputAnalogKeyState(Key);return FMath::Abs(V)>.16f?V:0.f; };
    const double Horizontal=(int(PC->IsInputKeyDown(EKeys::Right))-int(PC->IsInputKeyDown(EKeys::Left))
        +Axis(EKeys::Gamepad_RightX))*Seconds*65.-X*.3;
    const double Vertical=(int(PC->IsInputKeyDown(EKeys::Up))-int(PC->IsInputKeyDown(EKeys::Down))
        +Axis(EKeys::Gamepad_RightY))*Seconds*65.-Y*.3;
    if (Horizontal || Vertical) {
        Map.Follow=false;
        Map.Yaw=FMath::UnwindDegrees(Map.Yaw+Horizontal/Map.Zoom);
        Map.Tilt=FMath::Clamp(Map.Tilt+Vertical/Map.Zoom,-88.,88.);
    }
    return true;
}

void ASitaraMode::MapCamera(const FQuat& SiteInv,const FVector& Center,FVector& Eye,FVector& Aim,FVector& Horizon,double& Fov)
{
    auto& Map=*Globe;
    Map.Refresh(Session,State);
    const double Turn=State->GetNumberField(TEXT("rotation"));
    const auto Selected=BodyOf(State,Map.Body);
    if (Map.Follow) {
        auto Focus=Triple(Selected->GetArrayField(TEXT("r"))).GetSafeNormal();
        if (Map.Preview && Map.Plan) {
            const auto& Path=Map.Plan->GetArrayField(TEXT("path"));
            const int Idx=7*Map.Preview;
            Focus=(Map.Layer==2?FQuat(FVector::UpVector,Turn).RotateVector(Triple(Path,Idx+4)):Triple(Path,Idx+1)).GetSafeNormal();
        }
        Map.Yaw=FMath::RadiansToDegrees(FMath::Atan2(Focus.Y,Focus.X)-Turn);
        Map.Tilt=FMath::Clamp(FMath::RadiansToDegrees(FMath::Asin(Focus.Z))+13.,-85.,85.);
    }
    const double Lon=FMath::DegreesToRadians(Map.Yaw)+Turn,Lat=FMath::DegreesToRadians(Map.Tilt);
    Map.EyeAxis=FVector(FMath::Cos(Lat)*FMath::Cos(Lon),FMath::Cos(Lat)*FMath::Sin(Lon),FMath::Sin(Lat));
    Map.East=FVector(-FMath::Sin(Lon),FMath::Cos(Lon),0.);
    Map.North=Map.EyeAxis.Cross(Map.East);
    const auto Local=[&](const FVector& Inertial) {
        const auto P=SiteInv.RotateVector(Inertial);
        return FVector(P.Y,P.X,P.Z);
    };
    Eye=Center+Local(Map.EyeAxis)*(MapDistance*State->GetNumberField(TEXT("radius"))*100.);
    Aim=Center;
    Horizon=Local(Map.North);
    int32 W=0,H=0;
    GetWorld()->GetFirstPlayerController()->GetViewportSize(W,H);
    const double Aspect=(W && H)?double(W)/H:16./9.;
    // Radius on screen is 35% of the window height in landscape.
    Map.Focal=(Replay?.252:.35)*FMath::Min(1.,Aspect*.77)*FMath::Sqrt(MapDistance*MapDistance-1.)*Map.Zoom;
    Fov=2.*FMath::RadiansToDegrees(FMath::Atan(.5*Aspect/Map.Focal));
}

void ASitaraHUD::DrawMap(ASitaraMode& Mode)
{
    auto& Map=*Mode.Globe;
    Map.Labels.Reset();
    const auto& F=Mode.State;
    const auto& P=Map.Plan;
    const float S=FMath::Clamp(FMath::Min(Canvas->SizeX/1280.f,Canvas->SizeY/720.f),.68f,3.f);
    const float W=Canvas->SizeX/S,H=Canvas->SizeY/S;
    const FLinearColor Paper(.88f,.94f,1.f),Mist(.47f,.62f,.73f),Gold(1,.45f,.11f),Ice(.16f,.85f,.89f);
    const FLinearColor Ink(.003f,.009f,.017f,.91f),Warn(1.f,.26f,.17f),Sky(.46f,.63f,1.f);
    const auto Box=[&](float X,float Y,float A,float B,FLinearColor C) {
        DrawRect(C,X*S,Y*S,A*S,B*S);
    };
    const auto Text=[&](float X,float Y,const FString& Value,FLinearColor C,float Size=1.f) {
        DrawText(Value,C,X*S,Y*S,GEngine->GetMediumFont(),Size*S);
    };
    if (!P) {
        Text(30,30,TEXT("Forecast unavailable     L  Return"),Warn);
        return;
    }
    const auto Stroke=[&](FVector2D A,FVector2D B,FLinearColor C,float Size) {
        DrawLine(A.X*S,A.Y*S,B.X*S,B.Y*S,C,Size*S);
    };
    const auto Dot=[&](FVector2D A,double Radius,FLinearColor C) {
        FVector2D Last=A+FVector2D(Radius,0);
        for (int I=1;I<=20;++I) {
            const auto Next=A+FVector2D(FMath::Cos(I*UE_PI/10),FMath::Sin(I*UE_PI/10))*Radius;
            Stroke(Last,Next,C,1.65f);
            Last=Next;
        }
    };
    const double Radius=F->GetNumberField(TEXT("radius"));
    const FQuat Spin(FVector::UpVector,F->GetNumberField(TEXT("rotation")));
    const auto Project=[&](const FVector& R,FVector2D& XY) {
        const auto V=R/Radius;
        const double Axial=Map.EyeAxis.Dot(V);
        // Limb test for a finite observer. Elevated points remain visible
        // beyond the horizon of their subpoints until their own ray grazes.
        if (Axial>=MapDistance || MapDistance*Axial+
            FMath::Sqrt((MapDistance*MapDistance-1.)*FMath::Max(0.,V.SquaredLength()-1.))<.9999999)
            return false;
        const double K=H*Map.Focal/(MapDistance-Axial);
        XY=FVector2D(W*.5+K*Map.East.Dot(V),H*.5-K*Map.North.Dot(V));
        return true;
    };
    struct FPin { FVector2D Screen; FLinearColor Colour; FString Caption; float Size; int Offset; };
    TArray<FPin> Pins;
    TArray<FVector2D> Route,Subpoints;
    const auto Pin=[&](FVector Where,FLinearColor Colour,const FString& Name,float Size,int Offset) {
        FVector2D Pos;
        if (!Project(Where,Pos)) return;
        if (Pos.X>0 && Pos.X<W && Pos.Y>0 && Pos.Y<H)
            Pins.Add({Pos,Colour,Name,Size,Offset});
    };
    const auto& Path=P->GetArrayField(TEXT("path"));
    const auto& Past=P->GetArrayField(TEXT("history"));
    const bool Held=P->GetStringField(TEXT("status"))==TEXT("restrained");
    const bool Impact=P->GetStringField(TEXT("status"))==TEXT("surface");
    const bool Failed=F->GetStringField(TEXT("phase"))==TEXT("failed");
    const bool Certified=F->GetStringField(TEXT("phase"))==TEXT("orbit");
    const bool Testing=F->GetStringField(TEXT("phase"))==TEXT("qualifying");
    const auto Track=[&](const FSamples& Samples,bool Ground,bool Old) {
        TArray<TPair<FVector2D,FVector2D>> Lines;
        FVector2D A{};
        bool Was=false;
        const auto Colour=Old?Sky:Ground?Ice:Impact?Warn:Gold;
        const int N=Samples.Num()+(Old && Samples.Num()?7:0);
        for (int I=0;I<N;I+=7) {
            const auto Where=Triple(I==Samples.Num()?Path:Samples,(I==Samples.Num()?0:I)+(Ground?4:1));
            FVector2D B;
            const bool Here=Project(Ground?Spin.RotateVector(Where):Where,B);
            if (Here && Ground && !Old) Subpoints.Add(B);
            const bool Dash=Ground && !Old && (I/7)%3==0;
            if (Here && Was && !Dash) {
                Lines.Emplace(A,B);
                Route.Add(B);
            }
            if (Here) A=B;
            Was=Here;
        }
        // Stroke the whole outline first so neighbouring segments join.
        for (const auto& L:Lines) Stroke(L.Key,L.Value,Ink,Ground?3.4f:4.3f);
        for (const auto& L:Lines) Stroke(L.Key,L.Value,Colour,Old?1.8f:Ground?1.65f:2.4f);
    };
    if (Map.Layer!=1) {Track(Past,true,true);Track(Path,true,false);}
    if (Map.Layer!=2) {
        if (Map.Layer==1) Track(Past,false,true);
        Track(Path,false,false);
    }
    // Close to injection the true footpoint and orbital arc can be
    // within a pixel of each other. Keep both, marking the actual samples.
    FVector2D Previous(-1000,-1000);
    for (const auto& Pxy:Subpoints) {
        if ((Pxy-Previous).Size()<4.) continue;
        Box(Pxy.X-1.4,Pxy.Y-1.4,2.8,2.8,Ink);
        Box(Pxy.X-1.,Pxy.Y-1.,2.,2.,Ice);
        Previous=Pxy;
    }
    const auto& Sites=P->GetArrayField(TEXT("sites"));
    const auto& Windows=P->GetArrayField(TEXT("windows"));
    for (const auto& V:Sites) {
        auto Site=V->AsObject();
        const auto Pos=Spin.RotateVector(Triple(Site->GetArrayField(TEXT("normal"))))*Radius;
        const bool Show=(Pos-Triple(Path,1)).Size()>Radius*.24;
        Pin(Pos,Ice,Show?Site->GetStringField(TEXT("name")):FString(),4.,21);
    }
    if (!Held && Map.Layer!=2 && !P->HasTypedField<EJson::Null>(TEXT("periDirection"))) {
        const auto Direction=Triple(P->GetArrayField(TEXT("periDirection")));
        if (!Impact && P->GetNumberField(TEXT("perigee"))>0.)
            Pin(Direction*(Radius+P->GetNumberField(TEXT("perigee"))),Gold,TEXT("Pe"),4.,-16);
        if (!Impact && !P->HasTypedField<EJson::Null>(TEXT("apogee")))
            Pin(-Direction*(Radius+P->GetNumberField(TEXT("apogee"))),Gold,TEXT("Ap"),4.,-16);
    }
    if (Impact) Pin(Triple(Path,Path.Num()-6),Warn,TEXT("Surface"),5,26);
    const auto& Parts=F->GetArrayField(TEXT("parts"));
    for (int J=0;J<=Parts.Num();++J) {
        if (Map.Body==J || !Flying(F,J)) continue;
        const auto Other=BodyOf(F,J);
        const auto R=Triple(Other->GetArrayField(TEXT("r")));
        Pin(R,Mist,(R-Triple(Path,1)).Size()>Radius*.09?
            (J?Other->GetStringField(TEXT("id")):FString(TEXT("Stack"))):FString(),4.,16);
    }
    const auto Name=Map.Body?P->GetStringField(TEXT("target")):
        (F->GetNumberField(TEXT("attached"))==48?FString(TEXT("Orbital module")):FString(TEXT("HLVM3")));
    Pin(Triple(Path,1),Paper,Name,8.,-26);
    const int Point=Map.Preview*7;
    if (Point) {
        const auto Selected=Map.Layer==2?Spin.RotateVector(Triple(Path,Point+4)):Triple(Path,Point+1);
        Pin(Selected,Gold,MapSoon(Path[Point]->AsNumber()),6.,34);
    }

    for (const auto& A:Pins) {
        Dot(A.Screen,A.Size,Ink);
        Dot(A.Screen,A.Size-1.5f,A.Colour);
        Box(A.Screen.X-1.5,A.Screen.Y-1.5,3,3,A.Colour);
    }
    // Reserve the selected target and cursor before assigning secondary
    // annotations. Reject overlap and favour clear space off the route.
    for (int Index=Pins.Num()-1;Index>=0;--Index) {
        const auto& A=Pins[Index];
        if (A.Caption.IsEmpty()) continue;
        float TX=0,TY=0;
        GetTextSize(A.Caption,TX,TY,GEngine->GetMediumFont(),S);
        const double Width=FMath::CeilToDouble(TX/S)+14.;
        double Best=1.e8;
        FVector2D Corner,Tip;
        for (int Dy:{A.Offset,-A.Offset,-46,46,-68,68}) for (int Side:{1,-1}) {
            const FVector2D End=A.Screen+FVector2D(Side*18,Dy);
            const double X=End.X-(Side<0?Width:0.),Y=End.Y-11;
            if (X<266 || X+Width>W-272 || Y<80 || Y+24>H-(Mode.Replay?167:100)) continue;
            bool Collision=false;
            for (const auto& B:Map.Labels) {
                if (X<B.X+B.W+4 && B.X<X+Width+4 && FMath::Abs(Y-B.Y)<27) Collision=true;
            }
            const auto Inside=[&](FVector2D V,double Buffer) {
                return V.X>X-Buffer && V.X<X+Width+Buffer && V.Y>Y-Buffer && V.Y<Y+23+Buffer;
            };
            for (const auto& B:Pins) if (Inside(B.Screen,B.Size+3)) Collision=true;
            if (Collision) continue;
            double Penalty=FMath::Abs(Dy)*.1;
            for (const auto& R:Route) if (Inside(R,3.)) Penalty+=2.;
            if (Penalty<Best) {
                Corner=FVector2D(X,Y);
                Tip=End;
                Best=Penalty;
            }
        }
        if (Best>=1.e8) continue;
        const auto Begin=A.Screen+(Tip-A.Screen).GetSafeNormal()*A.Size;
        Stroke(Begin,Tip,Ink,2.6f);
        Stroke(Begin,Tip,A.Colour,1.1f);
        Box(Corner.X,Corner.Y,Width,23,Ink);
        Text(Corner.X+7,Corner.Y+2,A.Caption,A.Colour,1.f);
        Map.Labels.Add({A.Caption,Corner.X,Corner.Y,Width});
    }
    const auto Phase=F->GetStringField(TEXT("phase"));
    const double MET=F->GetNumberField(TEXT("met")), Rate=F->GetNumberField(TEXT("rate"));
    const double Fraction=FMath::Clamp(F->GetNumberField(TEXT("turns")),0.,1.);
    const FString Clock=FString(MET<0?TEXT("T-"):TEXT("T+"))+MapTime(MET);
    const float Right=W-260;
    // Side rails leave both limbs unobstructed at the reference zoom.
    Box(16,16,238,435,Ink);
    Box(16,16,49,3,Gold);
    Text(32,34,TEXT("O R B I T A L     M A P"),Gold,1.13f);
    Text(32,65,Clock,Paper,1.56f);
    const auto Pace=F->GetBoolField(TEXT("paused"))?FString(TEXT("PAUSED")):
        F->GetBoolField(TEXT("hold"))?FString(TEXT("HOLD")):FString::Printf(TEXT("%.3g x"),Rate);
    Text(32,103,Phase.ToUpper()+TEXT("    /    ")+Pace,Failed?Warn:Ice);
    Text(32,143,Name,Paper,1.2);
    const auto Value=[&](int Index,const TCHAR* Label,const TCHAR* Key,double Factor,const TCHAR* Unit,int Precision,bool Blank=false) {
        const float Y=181.f+Index*42;
        Text(32,Y,Label,Mist);
        const auto Display=Blank || P->HasTypedField<EJson::Null>(Key)?FString(TEXT("--")):
            FString::Printf(TEXT("%.*f %s"),Precision,P->GetNumberField(Key)*Factor,Unit);
        Text(32,Y+16,Display,Paper,1.14);
    };
    Value(0,TEXT("Height above sphere"),TEXT("altitude"),.001,TEXT("km"),3);
    Value(1,TEXT("Inertial speed"),TEXT("speed"),1,TEXT("m/s"),1);
    Value(2,TEXT("Perigee"),TEXT("perigee"),.001,TEXT("km"),2,Held);
    Value(3,TEXT("Apogee"),TEXT("apogee"),.001,TEXT("km"),2,Held);
    Value(4,TEXT("Inclination"),TEXT("inclination"),180./UE_DOUBLE_PI,TEXT("deg"),2,Held);
    Value(5,TEXT("Period of current ellipse"),TEXT("period"),1./60,TEXT("min"),2,Held||Impact);
    Box(Right,16,244,410,Ink);
    Box(Right,16,49,3,Ice);
    Text(Right+16,34,TEXT("P R E D I C T I O N"),Ice,1.13);
    const auto Status=Held?TEXT("Awaiting release"):Impact?TEXT("Surface crossing"):
        P->GetStringField(TEXT("status"))==TEXT("limit")?TEXT("Two-hour horizon"):TEXT("One estimated period");
    Text(Right+16,66,Status,Impact?Warn:Paper,1.15);
    Text(Right+16,93,Held?FString(TEXT("Vehicle secured")):
        MapSoon(Path[Path.Num()-7]->AsNumber())+TEXT("   /   from now"),Mist);
    Text(Right+16,124,TEXT("Coast only   /   J2 and drag"),Paper);
    Text(Right+16,144,TEXT("No future burns or staging"),Mist);
    Text(Right+16,183,TEXT("LINE OF SIGHT"),Ice);
    for (int I=0;I<Sites.Num();++I) {
        const auto Site=Sites[I]->AsObject();
        const float Y=212+I*56;
        const bool Visible=Site->GetBoolField(TEXT("visible"));
        Text(Right+16,Y,Site->GetStringField(TEXT("name")),Paper,1.09);
        Text(Right+154,Y,Visible?TEXT("In view"):TEXT("Below"),Visible?Ice:Mist);
        FString Range=Held?TEXT("No flight estimate"):TEXT("No pass in forecast");
        for (const auto& Item:Windows) {
            const auto& Window=Item->AsArray();
            if (Window[0]->AsNumber()!=I) continue;
            const double Start=Window[1]->AsNumber(),End=Window[2]->AsNumber();
            Range=(Start==0?FString(TEXT("Now")):MapSoon(Start))+TEXT("   to   ")+MapSoon(End);
            break;
        }
        Text(Right+16,Y+22,Range,Mist);
    }
    Text(Right+16,328,TEXT("Geometric horizon only"),Mist);
    Text(Right+16,349,TEXT("SHAR site estimated"),Mist);
    Text(Right+16,386,Map.Follow?(Point?TEXT("Following preview"):TEXT("Following target")):TEXT("Earth fixed    /    Home"),Gold);
    if (!Map.Lost.IsEmpty()) Text(30,466,Map.Lost,Warn);
    const float X=W*.5-184;
    Box(X-10,14,388,56,Ink);
    Text(X,19,Certified?TEXT("ORBIT VERIFIED"):Failed?TEXT("INSERTION FAILED"):
        Testing?TEXT("VERIFYING COAST"):TEXT("ORBIT NOT YET VERIFIED"),Certified?Ice:Failed?Warn:Paper,1.09f);
    Text(X+273,19,FString::Printf(TEXT("%5.1f %%"),100*Fraction),Paper);
    Box(X,47,368,4,FLinearColor(.06,.1,.14));
    if (Fraction>0) Box(X,47,Fraction*368,4,Ice);
    if (Failed) Text(X,71,F->GetStringField(TEXT("cause")),Warn,1.08f);
    if (Mode.Replay) {
        Text(32,H-208,TEXT("D   Target     G   Layers     W / S   Preview"),Mist);
        Text(32,H-185,TEXT("L   Return to the camera"),Ice);
        return;
    }
    const float B=H-92;
    Box(16,B,W-32,78,Ink);
    const auto Key=[&](int XPos,FLinearColor C,const FString& Label) {
        Box(XPos,B+20,24,2,C);
        Text(XPos+33,B+11,Label,C);
    };
    Key(32,Sky,Map.Layer==1?TEXT("Flown arc"):TEXT("Flown track"));
    if (Map.Layer!=2) Key(183,Impact?Warn:Gold,TEXT("Coast"));
    if (Map.Layer!=1) Key(302,Ice,TEXT("Ground track"));
    const double T=Path[Point]->AsNumber(),Z=(Triple(Path,Point+1).Length()-Radius)*.001;
    const FString Inspect=Point?MapSoon(T)+FString::Printf(TEXT("    %.2f km"),Z):FString(TEXT("Now"));
    Text(513,B+11,TEXT("W / S   Preview     ")+Inspect,Paper);
    Text(W-266,B+11,TEXT("1 / 2 / 3   Rate    Space   Pause"),Mist);
    Text(32,B+44,TEXT("L   Return     D   Target     G   Layers     Home   Follow     Arrows or drag   Rotate     +/-   Zoom     I   Inspect     Tab   Hide"),Paper,1.04);
}

void ASitaraMode::ExerciseMap()
{
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (!PC || !Viewport || !PC->PlayerInput) {FPlatformMisc::RequestExit(false);return;}
    constexpr int Ticks[]={0,0,3950,3950,3950,3950,11000,18000,100000,100000,100000,100000,
        100000,100000,100000,100000,100000,178000,100000,100000,178000,178000,178000,178000};
    const FKey Keys[]={EKeys::L,EKeys::L,EKeys::Y,EKeys::Y,EKeys::Y,EKeys::L,EKeys::Invalid,
        EKeys::Invalid,EKeys::Invalid,EKeys::W,EKeys::Right,EKeys::Equals,EKeys::G,EKeys::G,EKeys::Home,
        EKeys::I,EKeys::I,EKeys::Invalid,EKeys::Invalid,EKeys::G,EKeys::Invalid,EKeys::L,EKeys::L,EKeys::D};
    static_assert(UE_ARRAY_COUNT(Keys)==UE_ARRAY_COUNT(Ticks));
    constexpr int Frames=20;
    const int I=ProbeFrame/Frames, K=ProbeFrame%Frames;
    const auto Folder=FPaths::ProjectSavedDir()/TEXT("Screenshots");
    if (I>=UE_ARRAY_COUNT(Ticks)) {
        UE_LOG(LogTemp,Display,TEXT("SITARA orbital map complete"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    if (K==0) {
        IFileManager::Get().MakeDirectory(*Folder,true);
        if (I==22) {
            si_close(Session);
            Session=si_open(SI_ABI,si_scenario(),si_revision(),si_checksum(),271226,2,SI_CAP_TRAJECTORY|SI_CAP_REPLAY);
            LastEvent=0;
            Sync();
            Issue(SI_PITCH_FAULT,7.7);Issue(SI_CUTOFF,680);
        }
        if (I==2 || I==22) {Issue(SI_BOARD);Issue(SI_READY);Issue(SI_COUNT);}
        const auto File=Folder/TEXT("orbit-test.sitara");
        if (I==18) {
            TArray<uint8> Bytes;
            if (!FFileHelper::LoadFileToArray(Bytes,*File) ||
                si_restore(Session,reinterpret_cast<const char*>(Bytes.GetData()),Bytes.Num())!=SI_OK) {
                UE_LOG(LogTemp,Error,TEXT("SITARA map restore failed"));
            }
            LastEvent=0;
        }
        si_advance(Session,Ticks[I],0);
        Sync();
        if (I==8) {
            TArray<uint8> Bytes;
            const size_t Size=si_read(Session,SI_SAVE,0,nullptr,0);
            Bytes.SetNumUninitialized(static_cast<int32>(Size));
            if (Size && si_read(Session,SI_SAVE,0,reinterpret_cast<char*>(Bytes.GetData()),Size)==Size)
                FFileHelper::SaveArrayToFile(MakeArrayView(Bytes.GetData(),Bytes.Num()-1),*File);
        }
    }
    if (Keys[I].IsValid() && (K==2 || K==6)) {
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Keys[I],
            K==2?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    }
    Input(.05f);
    Present();
    if (K==Frames-6) {
        const auto Plan=Globe?Globe->Plan:FMapJson{};
        const auto Out=MakeShared<FJsonObject>();
        Out->SetObjectField(TEXT("state"),State);
        Out->SetNumberField(TEXT("view"),View);
        Out->SetBoolField(TEXT("study"),InStudy());
        if (Plan) {
            Out->SetObjectField(TEXT("forecast"),Plan);
            Out->SetNumberField(TEXT("preview"),Globe->Preview);
            Out->SetNumberField(TEXT("layer"),Globe->Layer);
            Out->SetNumberField(TEXT("yaw"),Globe->Yaw);
            Out->SetNumberField(TEXT("tilt"),Globe->Tilt);
            Out->SetNumberField(TEXT("focal"),Globe->Focal);
            Out->SetNumberField(TEXT("zoom"),Globe->Zoom);
            Out->SetBoolField(TEXT("follow"),Globe->Follow);
            Out->SetStringField(TEXT("lost"),Globe->Lost);
            FSamples Layout;
            for (const auto& Label:Globe->Labels) {
                auto Box=MakeShared<FJsonObject>();
                Box->SetStringField(TEXT("name"),Label.Label);
                Box->SetNumberField(TEXT("x"),Label.X);
                Box->SetNumberField(TEXT("y"),Label.Y);
                Box->SetNumberField(TEXT("width"),Label.W);
                Layout.Add(MakeShared<FJsonValueObject>(Box));
            }
            Out->SetArrayField(TEXT("labels"),Layout);
            Out->SetNumberField(TEXT("fov"),Camera->GetCameraComponent()->FieldOfView);
        }
        FString Data;
        auto Writer=TJsonWriterFactory<TCHAR,TCondensedJsonPrintPolicy<TCHAR>>::Create(&Data);
        FJsonSerializer::Serialize(Out,Writer);
        const auto File=Folder/FString::Printf(TEXT("orbit-%02d"),I);
        FFileHelper::SaveStringToFile(Data,*(File+TEXT(".json")),FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
        FScreenshotRequest::RequestScreenshot(File+TEXT(".png"),false,false);
        UE_LOG(LogTemp,Display,TEXT("SITARA orbit=%d %lld"),I,static_cast<long long>(si_tick(Session)));
    }
    ++ProbeFrame;
}
