#include "SitaraMode.h"
#include "Dom/JsonObject.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "sitara/api.h"

bool ASitaraMode::InField() const
{
    return State && State->HasTypedField<EJson::Object>(TEXT("field"));
}

void ASitaraMode::FaceMark()
{
    const auto Survey=State->GetObjectField(TEXT("field"));
    const auto& Feet=Survey->GetArrayField(TEXT("feet"));
    const auto& Target=Survey->GetArrayField(TEXT("target"));
    const auto Delta=[&](int I){return Target[I]->AsNumber()-Feet[I]->AsNumber();};
    Heading=FMath::RadiansToDegrees(FMath::Atan2(Delta(0),Delta(1)));
    Pitch=FMath::RadiansToDegrees(FMath::Clamp(
        FMath::Atan2(Delta(2)-1.64,Survey->GetNumberField(TEXT("plan")))+.14,-.5,.35));
}

bool ASitaraMode::FieldInput(APlayerController* PC,float Seconds)
{
    if (Replay || !State || AtYard() || AtDesk()) return false;
    const auto Hit=[PC](FKey Key){return PC->WasInputKeyJustPressed(Key);};
    const bool Toggle=Hit(EKeys::E) || Hit(EKeys::Gamepad_RightThumbstick);
    const bool Paused=State->GetBoolField(TEXT("paused"));
    const auto Visit=[this](int Number) {
        if (!Issue(SI_FIELD,Number)) return;
        bDirected=bInCabin=bShowRig=false;
        bOnFoot=true;
        CutTo(0);
        FaceMark();
    };
    if (!InField()) {
        if (!Toggle || !CanVisit()) return false;
        Visit(FirstView()?4:1);
        return true;
    }
    if (Hit(EKeys::Tab)) bShowHud=!bShowHud;
    if (Hit(EKeys::SpaceBar) || Hit(EKeys::Gamepad_Special_Right)) {
        if (!Paused && State->GetObjectField(TEXT("field"))->GetNumberField(TEXT("heading"))>=0)
            Issue(SI_WALK,-1);
        Issue(Paused?SI_RESUME:SI_PAUSE);
        return true;
    }
    const bool Desk=Hit(EKeys::K) || Hit(EKeys::Gamepad_LeftShoulder);
    if (Desk || Toggle || Hit(EKeys::C) || Hit(EKeys::V) || Hit(EKeys::Gamepad_FaceButton_Right)) {
        if (Issue(Desk?SI_FIELD:SI_ROLE,Desk?0.:double(SI_PILOT))) {
            bOnFoot=false;
            Heading=0;Pitch=-5;
            CutTo(0);
        }
        return true;
    }
    const FKey Slots[]={EKeys::One,EKeys::Two,EKeys::Three,EKeys::Four,EKeys::Five,EKeys::Six};
    for (int I=0;I<UE_ARRAY_COUNT(Slots);++I) if (Hit(Slots[I])) {
        Visit(I+1);
        return true;
    }
    const bool Next=Hit(EKeys::Gamepad_RightShoulder);
    if (!Paused && (Next || Hit(EKeys::F) || Hit(EKeys::Enter) || Hit(EKeys::Gamepad_FaceButton_Bottom))) {
        const auto Survey=State->GetObjectField(TEXT("field"));
        const int I=int(Survey->GetNumberField(TEXT("station")));
        const int Logged=int(Survey->GetNumberField(TEXT("logged")));
        if (!Next && Survey->GetNumberField(TEXT("gap"))<=1.2 && !(Logged & (1<<(I-1)))) {
            if (Survey->GetNumberField(TEXT("heading"))>=0) Issue(SI_WALK,-1);
            Issue(SI_USE);
        } else {
            int N=I%6;
            for (int J=0;J<6 && (Logged&(1<<N));++J) N=(N+1)%6;
            Visit(N+1);
        }
        return true;
    }
    WalkInput(PC,Seconds);
    return true;
}

void ASitaraHUD::DrawField(ASitaraMode& Mode)
{
    const auto Survey=Mode.State->GetObjectField(TEXT("field"));
    const int Station=int(Survey->GetNumberField(TEXT("station")));
    const int Flags=int(Survey->GetNumberField(TEXT("logged")));
    const bool First=Station>=4;
    const float K=FMath::Clamp(FMath::Min(Canvas->SizeX/1280.f,Canvas->SizeY/720.f),.78f,2.5f);
    const float W=Canvas->SizeX/K,H=Canvas->SizeY/K;
    const FLinearColor Ink(.88,.93,1),Amber(1.,.46,.12),Green(.16,.82,.52),Dim(.62,.76,.87),Panel(.005,.016,.033,.91);
    const auto Label=[&](double X,double Y,const FString& S,FLinearColor Tone,double Scale=1.1){
        DrawText(S,Tone,X*K,Y*K,GEngine->GetMediumFont(),K*Scale,false);
    };
    const auto Box=[&](double X,double Y,double Width,double Height,FLinearColor Tone){
        DrawRect(Tone,X*K,Y*K,Width*K,Height*K);
    };
    const auto Line=[&](FVector2D A,FVector2D B,FLinearColor Tone,double Width=1.5){
        DrawLine(K*A.X,K*A.Y,K*B.X,K*B.Y,Tone,K*Width);
    };
    Box(22,24,298,218,Panel);
    Box(22,24,58,3,Amber);
    Label(40,43,First?TEXT("FIRST PAD     /     ENGINEER"):TEXT("SECOND PAD     /     ENGINEER"),Amber);
    double X0=1.e6,X1=-1.e6,Y0=1.e6,Y1=-1.e6;
    const auto& Areas=Survey->GetArrayField(TEXT("areas"));
    for (const auto& A:Areas) {
        const auto& R=A->AsArray();
        X0=FMath::Min(X0,R[0]->AsNumber());Y0=FMath::Min(Y0,R[1]->AsNumber());
        X1=FMath::Max(X1,R[2]->AsNumber());Y1=FMath::Max(Y1,R[3]->AsNumber());
    }
    const double M=FMath::Min(253./(X1-X0),103./(Y1-Y0));
    const auto MapPoint=[&](double X,double Y){
        return FVector2D(171.+(X-(X0+X1)*.5)*M,135.-(Y-(Y0+Y1)*.5)*M);
    };
    const auto Plot=[&](const TArray<TSharedPtr<FJsonValue>>& V){
        return MapPoint(V[0]->AsNumber(),V[1]->AsNumber());
    };
    for (const auto& A:Areas) {
        const auto& R=A->AsArray();
        const auto P=Plot(R),Q=MapPoint(R[2]->AsNumber(),R[3]->AsNumber());
        Box(P.X,Q.Y,Q.X-P.X,P.Y-Q.Y,FLinearColor(.037,.10,.16,1.));
    }
    const auto& Marks=Survey->GetArrayField(TEXT("stops"));
    int Count=0;
    for (int I=0;I<Marks.Num();++I) {
        const bool Logged=(Flags&(1<<I))!=0;
        if (Logged) ++Count;
        if ((I>=3)!=First) continue;
        const auto Item=Marks[I]->AsObject();
        const auto P=Plot(Item->GetArrayField(TEXT("stand"))),T=Plot(Item->GetArrayField(TEXT("target")));
        const auto Tone=Logged?Green:Amber;
        Box(T.X-4,T.Y-1,8,2,Tone);Box(T.X-1,T.Y-4,2,8,Tone);
        for(int J=0;J<16;++J){
            const auto Edge=[&](int Index) {
                const double A=Index*UE_DOUBLE_PI/8.;
                return P+FVector2D(FMath::Cos(A),FMath::Sin(A))*10.;
            };
            Line(Edge(J),Edge(J+1),Tone);
        }
        Label(P.X+(First?-4.:12.),P.Y-(First?(P.Y>165.?29.:-10.):9.),FString::FromInt(I+1),Tone);
    }
    const auto Feet=Plot(Survey->GetArrayField(TEXT("feet")));
    const auto Target=Plot(Survey->GetArrayField(TEXT("target")));
    Line(Feet,Target,Amber);
    const double Angle=FMath::DegreesToRadians(Mode.FieldHeading());
    const FVector2D Nose(FMath::Sin(Angle),-FMath::Cos(Angle)),Wing(-Nose.Y,Nose.X);
    Line(Feet+Nose*8.,Feet-Nose*5.+Wing*5.,Ink,2.8);
    Line(Feet+Nose*8.,Feet-Nose*5.-Wing*5.,Ink,2.8);
    Label(40,207,FString::Printf(TEXT("%d / 6 logged    Model estimates"),Count),Dim);
    const double Gap=Survey->GetNumberField(TEXT("gap"));
    double Reading=0;
    const bool Saved=Survey->TryGetNumberField(TEXT("recorded"),Reading);
    const bool Near=Gap<=1.20;
    const bool Paused=Mode.State->GetBoolField(TEXT("paused"));
    const FString Datum=Near?FString::Printf(TEXT("%.2f m horizontal    %s"),
        Saved?Reading:Survey->GetNumberField(TEXT("plan")),Saved?TEXT("Logged"):TEXT("Estimate")):
        FString::Printf(TEXT("%.1f m to point %d"),Gap,Station);
    Box(W-347,H-165,324,140,Panel);Box(W-347,H-165,3,140,Amber);
    Label(W-325,H-147,FString::Printf(TEXT("0%d    %s"),Station,*Survey->GetStringField(TEXT("name")).ToUpper()),Amber);
    Label(W-325,H-115,Datum,Ink,1.27);
    Label(W-325,H-80,Paused?TEXT("Space   Resume"):Near&&!Saved?TEXT("F   Log range"):TEXT("F   Next point"),Amber);
    Label(W-325,H-54,TEXT("1-6   Travel     C   Crew     K   Desk"),Ink);
    Box(22,H-101,484,76,Panel);
    Label(39,H-86,TEXT("WASD   Walk     Arrows   Look     Home   Face point"),Ink);
    Label(39,H-56,Mode.Feedback.IsEmpty()?Mode.SoundCaption:Mode.Feedback,Dim,1.);
}
