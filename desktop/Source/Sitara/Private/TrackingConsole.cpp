#include "SitaraMode.h"
#include "ControlReadout.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Texture2D.h"

// A geographic window around the SHAR pass. All moving points, the
// reference, the horizon and the conditional coast come from the receiver.
void ASitaraHUD::DrawTracking(ASitaraMode& Mode) {
    using namespace SitaraControl;
    const auto& State=Mode.State;
    const auto Range=State->GetObjectField(TEXT("range"));
    const auto Channel=Range->GetObjectField(TEXT("tracking"));
    const auto Point=SubReport(Channel,TEXT("sample")),Ref=SubReport(Point,TEXT("offset"));
    const auto End=SubReport(Channel,TEXT("projection"));
    const auto ModeName=Channel->GetStringField(TEXT("forecast"));
    const auto& TrackingRows=Channel->GetArrayField(TEXT("plot"));
    const int32 Body=int32(Channel->GetNumberField(TEXT("body")));
    const bool Live=Channel->GetBoolField(TEXT("fresh"));
    const double Scale=FMath::Min(Canvas->SizeX/1280.,Canvas->SizeY/720.);
    const double W=Canvas->SizeX/Scale,H=Canvas->SizeY/Scale;
    const double Left=.257*W,Right=W-Left,Bottom=H-226.,Pitch=(Bottom-189.)/5.;
    const auto Paper=FLinearColor(.83,.895,.93),Dim=FLinearColor(.41,.57,.69),
        Amber=FLinearColor(1,.515,.13),Mint=FLinearColor(.118,.855,.59),
        Blue=FLinearColor(.236,.707,.949),Ink=FLinearColor(.003,.008,.015),
        Rule=FLinearColor(.035,.077,.111);
    const auto Tint=Live?Mint:Amber;
    const auto Label=[&](double X,double Y,const FString& Value,FLinearColor Color,double Size=1.,bool Align=false) {
        float L=0,D=0;
        const float Font=Size*Scale*1.06;
        if (Align) GetTextSize(Value,L,D,GEngine->GetMediumFont(),Font);
        DrawText(Value,Color,X*Scale-L,Y*Scale,GEngine->GetMediumFont(),Font);
    };
    const auto Box=[&](double X,double Y,double L,double D,FLinearColor Color) {
        DrawRect(Color,X*Scale,Y*Scale,L*Scale,D*Scale);
    };
    const auto Line=[&](FVector2D A,FVector2D B,FLinearColor C,double Weight=1.) {
        DrawLine(A.X*Scale,A.Y*Scale,B.X*Scale,B.Y*Scale,C,Weight*Scale);
    };
    const auto Number=[](const Report& Source,const TCHAR* Key,double Factor,int Precision) {
        double V=0.;
        if (!Source || !Source->TryGetNumberField(Key,V)) return FString(TEXT("—"));
        return FString::Printf(TEXT("%.*f"),Precision,V*Factor);
    };
    const double Limit=Channel->GetNumberField(TEXT("limit")),Speed=Channel->GetNumberField(TEXT("speedLimit"));
    Label(24,143,TEXT("ASCENT PLAN"),Dim);
    Label(Left-18,143,Ref?TEXT("ERROR"):TEXT("NO MATCH"),Blue,.95,true);
    const double TickTime=Point?.05*FCString::Atod(*Point->GetStringField(TEXT("tick"))):0.;
    Label(Right+19,143,Mode.bTrackOrbit?TEXT("ORBIT"):TEXT("FIX"),Dim);
    const auto Age=Point?FString::Printf(TEXT("%s   %.2f s"),Live?TEXT("LIVE"):TEXT("STALE"),
        State->GetNumberField(TEXT("world"))-TickTime):FString(TEXT("WAIT"));
    Label(W-24,143,Age,Tint,.98,true);
    const TCHAR* Axes[]={TEXT("Radial"),TEXT("Transverse"),TEXT("Normal"),TEXT("Position"),TEXT("Velocity")};
    const TCHAR* Keys[]={TEXT("radial"),TEXT("transverse"),TEXT("normal"),TEXT("distance"),TEXT("deltaV")};
    const FString Meaning[]={TEXT("Out from Earth"),TEXT("In the orbital plane"),TEXT("Across the plane"),
        FString::Printf(TEXT("Test limit %.0f m"),Limit),FString::Printf(TEXT("Test limit %.0f m/s"),Speed)};
    const TCHAR* Names[]={TEXT("Altitude"),TEXT("Plan altitude"),TEXT("Inertial speed"),TEXT("Plan speed"),TEXT("Source epoch")};
    const TCHAR* Units[]={TEXT("km"),TEXT("km"),TEXT("m/s"),TEXT("m/s"),TEXT("s")};
    const TCHAR* Orbit[]={TEXT("Perigee"),TEXT("Apogee"),TEXT("Inclination"),TEXT("Period"),TEXT("Surface crossing")};
    const TCHAR* OrbitUnits[]={TEXT("km"),TEXT("km"),TEXT("deg"),TEXT("min"),TEXT("")};
    const FString FixValues[]={Number(Point,TEXT("altitude"),.001,3),Number(Ref,TEXT("altitude"),.001,3),
        Number(Point,TEXT("speed"),1.,2),Number(Ref,TEXT("speed"),1.,2),
        Point?FString::Printf(TEXT("%.2f"),TickTime):FString(TEXT("—"))};
    const FString OrbitValues[]={Number(Point,TEXT("perigee"),.001,2),Number(Point,TEXT("apogee"),.001,2),
        Number(Point,TEXT("inclination"),1.,3),Number(Point,TEXT("period"),1./60.,2),
        !Point?TEXT("—"):Point->GetBoolField(TEXT("intersects"))?TEXT("Yes"):TEXT("No")};
    for (int I=0;I<5;++I) {
        const double Y=178.+Pitch*I;
        Box(24,Y-4,Left-42,1,Rule);
        Label(24,Y+5,Axes[I],Paper,1.10);
        Label(24,Y+28,Meaning[I],Dim,.96);
        const bool Over=Ref && I>=3 && Ref->GetNumberField(Keys[I])>(I==4?Speed:Limit);
        const auto Value=Ref?Number(Ref,Keys[I],1.,I==4?2:1)+(I==4?TEXT(" m/s"):TEXT(" m")):FString(TEXT("—"));
        Label(Left-18,Y+5,Value,!Live?Dim:Over?Amber:Blue,1.02,true);
        Box(Right+19,Y-4,Left-43,1,Rule);
        Label(Right+19,Y+3,Mode.bTrackOrbit?Orbit[I]:Names[I],Dim,.95);
        Label(Right+19,Y+21,Mode.bTrackOrbit?OrbitValues[I]:FixValues[I],Live?Paper:Dim,1.38);
        Label(W-24,Y+24,Mode.bTrackOrbit?OrbitUnits[I]:Units[I],Live?Blue:Dim,1.07,true);
    }

    // Reuse the existing December day texture, already resident for Earth.
    if (!TrackDay) TrackDay=LoadObject<UTexture2D>(nullptr,TEXT("/Game/SitaraGenerated/T_Day.T_Day"));
    const auto& XYZ=State->GetArrayField(TEXT("origin"));
    const FVector Origin(XYZ[0]->AsNumber(),XYZ[1]->AsNumber(),XYZ[2]->AsNumber());
    const double BaseLat=FMath::RadiansToDegrees(FMath::Asin(Origin.Z/Origin.Size()));
    const double BaseLon=FMath::UnwindDegrees(FMath::RadiansToDegrees(FMath::Atan2(Origin.Y,Origin.X)-State->GetNumberField(TEXT("rotation"))));
    const double Lat=Point?Point->GetNumberField(TEXT("latitude")):BaseLat;
    const double Lon=Point?Point->GetNumberField(TEXT("longitude")):BaseLon;
    constexpr double Top=162.;
    const double Across=Right-Left,Down=Bottom-Top-36.,Aspect=Across/Down;
    const double Width=FMath::Max(FMath::Max(10.,6.*Aspect),
        FMath::Max(FMath::Abs(Lon-BaseLon)*1.45,FMath::Abs(Lat-BaseLat)*Aspect*1.7));
    const double Height=Width/Aspect,Step=Across/Width;
    const double West=.5*(BaseLon+Lon-Width),North=.5*(BaseLat+Lat+Height);
    const auto Location=[&](double East,double Latitude) {
        return FVector2D(Left+(East-West)*Step,Top+(North-Latitude)*Step);
    };
    Box(Left,126,Across,Bottom-126,Ink);
    if (TrackDay) DrawTexture(TrackDay,Left*Scale,Top*Scale,Across*Scale,Down*Scale,
        (West+180.)/360.,(90.-North)/180.,Width/360.,Height/180.,FLinearColor(.63,.69,.77,1.));
    const int Grid=Step>55.?1:Step>26.?2:5;
    // The HUD line primitive writes its RGB even at low alpha. Set
    // the actual line luminance against the ocean rather than its tint.
    const auto GridInk=FLinearColor(.015,.025,.04);
    for (int I=Grid*FMath::CeilToInt(West/Grid);I<West+Width;I+=Grid) {
        const auto A=Location(I,North);
        Line(A,A+FVector2D(0.,Down),GridInk);
        if (A.X>Left+24 && A.X<Right-28) Label(A.X-10,Top+8,FString::FromInt(I)+TEXT(" E"),Dim,.82);
    }
    for (int I=Grid*FMath::FloorToInt(North/Grid);I>North-Height;I-=Grid) {
        const auto A=Location(West,I);
        Line(A,A+FVector2D(Across,0.),GridInk);
        if (A.Y>Top+24. && A.Y<Bottom-48.) Label(Left+8,A.Y-17,FString::FromInt(FMath::Abs(I))+(I<0?TEXT(" S"):TEXT(" N")),Dim,.82);
    }
    const FVector2D Pad=Location(BaseLon,BaseLat);
    Box(Pad.X-3,Pad.Y-3,6,6,Paper);
    Label(Pad.X-10,Pad.Y-9,TEXT("SHAR"),Paper,.94,true);
    Label(Left+15,135,FString(TEXT("GROUND TRACK    /    "))+Tracks[Body],Blue,1.03);
    if (Point) {
        Label(Right-16,135,FString::Printf(TEXT("%.4f %s      %.4f %s"),FMath::Abs(Lat),Lat>=0?TEXT("N"):TEXT("S"),
            FMath::Abs(Lon),Lon>=0?TEXT("E"):TEXT("W")),Paper,1.,true);
        for (int I=1;I<TrackingRows.Num();++I) {
            const auto& A=TrackingRows[I-1]->AsArray();
            const auto& B=TrackingRows[I]->AsArray();
            if (B[0]->AsNumber()-A[0]->AsNumber()>10 || FMath::Abs(A[2]->AsNumber()-B[2]->AsNumber())>180.e6) continue;
            Line(Location(A[2]->AsNumber()*1.e-6,A[1]->AsNumber()*1.e-6),
                Location(B[2]->AsNumber()*1.e-6,B[1]->AsNumber()*1.e-6),Tint,2.);
        }
        const auto Here=Location(Lon,Lat);
        if (End) {
            const auto To=Location(End->GetNumberField(TEXT("longitude")),End->GetNumberField(TEXT("latitude")));
            const double Dist=(To-Here).Size();
            for (double D=0.;D<Dist;D+=9.)
                Line(Here+(To-Here)*(D/Dist),Here+(To-Here)*FMath::Min(1.,(D+5.)/Dist),Amber,1.6);
            Box(To.X-4,To.Y-4,8,8,Amber);
            Box(To.X-2,To.Y-2,4,4,Ink);
        }
        const auto Ring=[&](int I) {return Here+FVector2D(FMath::Cos(UE_DOUBLE_PI*I/12.),FMath::Sin(UE_DOUBLE_PI*I/12.))*11.;};
        for (int I=0;I<24;++I) Line(Ring(I),Ring(I+1),Tint,1.4);
        Box(Here.X-3,Here.Y-3,6,6,Tint);
        const FString TargetText=FString(Tracks[Body])+(Live?TEXT(""):TEXT("   LAST"));
        float LabelWidth=0,LabelHeight=0;
        GetTextSize(TargetText,LabelWidth,LabelHeight,GEngine->GetMediumFont(),.96*Scale*1.06);
        const double Card=LabelWidth/Scale+12.,X=FMath::Min(Right-Card-6.,Here.X+12.);
        Box(X,Here.Y-32.,Card,23.,Ink);
        Label(X+6.,Here.Y-30.,TargetText,Tint,.96);
    }
    const auto Note=End?FString::Printf(TEXT("+30 s coast     %.2f km"),End->GetNumberField(TEXT("altitude"))*.001):
        !Point?FString(TEXT("Ideal SHAR fixes. Waiting for release.")):!Live?FString(TEXT("Projection expired")):
        ModeName==TEXT("powered")?FString(TEXT("Thrust. No coast forecast.")):ModeName==TEXT("surface")?
        FString(TEXT("Surface within 30 s")):FString(TEXT("No coast model for this configuration"));
    Label(Left+16,Bottom-27,Note,Amber);
    Label(Right-16,Bottom-27,TrackDay?TEXT("SHAR   /   IDEAL FIX"):TEXT("BASE MAP MISSING"),TrackDay?Dim:Amber,.93,true);
}
