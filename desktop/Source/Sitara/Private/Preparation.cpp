#include "SitaraMode.h"
#include "SitaraCamera.h"
#include "Components/PointLightComponent.h"
#include "Components/SpotLightComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Dom/JsonObject.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "ProceduralMeshComponent.h"
#include "sitara/api.h"

// Read the same metre / wxyz poses as the browser. Only the client view,
// never the mission state, has a local origin below the terrain for the set.
namespace Fitting {
using Object=TSharedPtr<FJsonObject>;
FVector Cm(double East,double North,double Up) { return FVector(North,East,Up)*100.; }
FVector Vector(const Object& O,const TCHAR* Field) {
    const auto& A=O->GetArrayField(Field);
    return Cm(A[0]->AsNumber(),A[1]->AsNumber(),A[2]->AsNumber());
}
FQuat Turn(const Object& P) {
    const auto& A=P->GetArrayField(TEXT("q"));
    return FQuat(-A[2]->AsNumber(),-A[1]->AsNumber(),-A[3]->AsNumber(),A[0]->AsNumber());
}
FVector Studio(const FVector& Pad) {return Pad+FVector(0.,0.,-24000.);}
Object Trip(const Object& P) {
    return P->HasTypedField<EJson::Object>(TEXT("trip"))?P->GetObjectField(TEXT("trip")):nullptr;
}
bool Walking(const Object& T) {
    if (!T) return false;
    const auto Phase=T->GetStringField(TEXT("stage"));
    return Phase==TEXT("walk") || Phase==TEXT("deck");
}
bool CanStop(const Object& T) {
    return T && (T->GetStringField(TEXT("stage"))==TEXT("ride") || T->GetStringField(TEXT("stage"))==TEXT("walk"));
}
int Next(const Object& P,const Object& S,const Object& T) {
    if (T) return T->GetStringField(TEXT("stage"))==TEXT("deck") ||
        (T->GetStringField(TEXT("stage"))==TEXT("parked") && T->GetNumberField(TEXT("door"))>=1.)?5:0;
    if (P->GetBoolField(TEXT("ready"))) return 5;
    return P->GetBoolField(TEXT("delegate"))?0:int(S->GetNumberField(TEXT("next")));
}
bool FaultAllowed(const Object& P,const Object& S) {
    const auto Step=S->GetStringField(TEXT("step"));
    return !P->GetBoolField(TEXT("delegate")) && !S->GetBoolField(TEXT("ringFault")) &&
        (Step==TEXT("change") || Step==TEXT("donning") || Step==TEXT("gloves") ||
        Step==TEXT("closing") || Step==TEXT("test"));
}
}

bool ASitaraMode::Preparing() const {
    return State && State->HasTypedField<EJson::Object>(TEXT("prep")) &&
        int(State->GetNumberField(TEXT("role")))==SI_PILOT && !Study && !Globe && !Title;
}

bool ASitaraMode::CanPrepare() const {
    if (!State || Replay || Title || Study || Globe || bOnFoot || bInCabin || bShowRig ||
        State->GetStringField(TEXT("phase"))!=TEXT("pad") || State->GetBoolField(TEXT("boarded")) ||
        int(State->GetNumberField(TEXT("role")))!=SI_PILOT || State->HasTypedField<EJson::Object>(TEXT("prep")) ||
        InField() || AtYard()) return false;
    const auto Access=State->GetObjectField(TEXT("access"));
    return !Access->HasField(TEXT("suited")) && Access->GetBoolField(TEXT("sealed")) &&
        Access->GetNumberField(TEXT("heading"))<0. && Fitting::Vector(Access,TEXT("feet")).Equals(FVector(425.,0.,0.),.001);
}

FString ASitaraMode::PreparationLens() const {
    static const TCHAR* Bays[]={TEXT("Fitting"),TEXT("Gauge"),TEXT("Side"),TEXT("Room")};
    static const TCHAR* Road[]={TEXT("Approach"),TEXT("Front seat"),TEXT("Crew"),TEXT("Follow"),TEXT("Port"),TEXT("Starboard")};
    const auto Trip=Fitting::Trip(State->GetObjectField(TEXT("prep")));
    if (Fitting::Walking(Trip)) return TEXT("On foot");
    return Trip?Road[PreparationView%6]:Bays[PreparationView%4];
}

bool ASitaraMode::PreparationInput(APlayerController* PC,float Seconds) {
    if (!State || Replay) return false;
    const auto Press=[PC](FKey Key){return PC->WasInputKeyJustPressed(Key);};
    const auto Reset=[this](){PreparationYaw=PreparationTilt=0.; PreparationZoom=1.;};
    const bool Paused=State->GetBoolField(TEXT("paused"));
    if (!Preparing()) {
        if (!Press(EKeys::A) || !CanPrepare()) return false;
        if (!Paused && Issue(SI_PREPARE,0)) {
            bDirected=bShowRig=bOnFoot=bInCabin=false;
            PreparationView=View=0;
            Reset();
        }
        return true;
    }
    const auto P=State->GetObjectField(TEXT("prep"));
    const auto T=Fitting::Trip(P);
    const int32 Seat=int32(State->GetNumberField(TEXT("crew")));
    const auto S=P->GetArrayField(TEXT("crew"))[Seat-1]->AsObject();
    const bool Ready=P->GetBoolField(TEXT("ready"));
    const bool Delegate=P->GetBoolField(TEXT("delegate"));
    if (Press(EKeys::Tab)) bShowHud=!bShowHud;
    if (Press(EKeys::C) || Press(EKeys::Gamepad_RightShoulder)) {
        if (!Fitting::Walking(T)) PreparationView=(PreparationView+1)%(T?6:4);
        Reset();
    }
    const auto Axis=[PC](FKey Plus,FKey Minus) {
        return double(PC->IsInputKeyDown(Plus))-double(PC->IsInputKeyDown(Minus));
    };
    PreparationYaw=FMath::Clamp(PreparationYaw+Seconds*Axis(EKeys::Right,EKeys::Left),-1.22,1.22);
    PreparationTilt=FMath::Clamp(PreparationTilt+Seconds*.73*Axis(EKeys::Up,EKeys::Down),-.68,.68);
    PreparationZoom=FMath::Clamp(PreparationZoom*FMath::Exp(Seconds*Axis(EKeys::Hyphen,EKeys::Equals)),.58,1.22);
    if (Press(EKeys::Home)) Reset();
    if (Press(EKeys::SpaceBar) || Press(EKeys::Gamepad_Special_Right)) {
        Issue(Paused?SI_RESUME:SI_PAUSE);
        return true;
    }
    if (Paused) return true;
    if (Press(EKeys::One)) Issue(SI_RATE,1);
    else if (Press(EKeys::Two)) Issue(SI_RATE,10);
    else if (Press(EKeys::Three)) Issue(SI_RATE,1000);
    else if (Press(EKeys::BackSpace)) {
        if (Issue(SI_PREPARE,9)) {PreparationView=0;Reset();}
    } else if (!T && Press(EKeys::Q)) Issue(SI_CREW,1+Seat%3);
    else if (!Ready && Press(EKeys::D)) Issue(SI_PREPARE,Delegate?7:6);
    else if (Press(EKeys::O) && Fitting::FaultAllowed(P,S)) Issue(SI_SUIT_FAULT,Seat);
    else if (Press(EKeys::H)) {
        if (Fitting::CanStop(T)) Issue(SI_PREPARE,T->GetBoolField(TEXT("hold"))?11:10);
        else if (!T && !Delegate && S->GetStringField(TEXT("step"))==TEXT("charging")) Issue(SI_PREPARE,8);
    } else if (Press(EKeys::Enter) || Press(EKeys::Gamepad_FaceButton_Bottom)) {
        const int Order=Fitting::Next(P,S,T);
        if (Order && Issue(SI_PREPARE,Order) && Order==5) {
            PreparationView=0;
            Reset();
            if (T && T->GetStringField(TEXT("stage"))==TEXT("deck")) {
                bOnFoot=true; Heading=0.; Pitch=-5.;
            }
        }
    }
    return true;
}

void ASitaraMode::PlacePreparation(const FVector& Pad,const FQuat& Rail) {
    using Fitting::Cm;
    const bool Live=Preparing();
    if (!Live && PreparationParts.IsEmpty()) return;
    PreparationParts.Reset();
    const auto P=Live?State->GetObjectField(TEXT("prep")):nullptr;
    const auto T=P?Fitting::Trip(P):nullptr;
    const bool Night=T && !State->GetBoolField(TEXT("sunlit"));
    for (const auto& Pair:ClearShields) {
        auto* Suit=Meshes.FindChecked(Pair.Key).Get();
        const int32 Section=RescueLensSection.FindChecked(Pair.Key);
        if (Suit->IsMeshSectionVisible(Section)==Live) Suit->SetMeshSectionVisible(Section,!Live);
        if (!Live) Pair.Value->SetVisibility(false);
    }
    if (!Live || T) for (const auto& Light:FittingLights) Light->SetVisibility(false);
    if (!T && ShuttleCeiling) ShuttleCeiling->SetVisibility(false);
    if (!Night) for (const auto& Light:ShuttleBeams) Light->SetVisibility(false);
    if (!Live) return;
    const FVector Origin=T?Pad:Fitting::Studio(Pad);
    const FQuat Frame=T?Rail:FQuat::Identity;
    for (const auto& Value:P->GetArrayField(TEXT("rig"))) {
        const auto Pose=Value->AsObject();
        const FString Id=Pose->GetStringField(TEXT("id"));
        auto* Mesh=Meshes.FindRef(Id).Get();
        if (!ensureMsgf(Mesh,TEXT("Rebuild desktop data. Missing %s"),*Id)) continue;
        PreparationParts.Add(Id);
        const FVector Position=Origin+Frame.RotateVector(Fitting::Vector(Pose,TEXT("r")));
        const FQuat Orientation=Frame*Fitting::Turn(Pose);
        Mesh->SetWorldLocationAndRotation(Position,Orientation);
        Mesh->SetVisibility(true);
        if (auto* Shield=ClearShields.FindRef(Id).Get()) {
            const int32 Seat=FCString::Atoi(*Id.Right(1))-1;
            const double Angle=T?-72.*UE_PI/180.:
                P->GetArrayField(TEXT("crew"))[Seat]->AsObject()->GetNumberField(TEXT("visor"));
            const FVector Hinge=Cm(0.,.615,.025);
            const FQuat PitchUp(FVector::RightVector,-Angle);
            Shield->SetWorldLocationAndRotation(Position+Orientation.RotateVector(Hinge-PitchUp.RotateVector(Hinge)),
                Orientation*PitchUp);
            Shield->SetVisibility(true);
        }
    }
    for (const auto& Pair:ClearShields)
        if (!PreparationParts.Contains(Pair.Key)) Pair.Value->SetVisibility(false);
    const auto Lamp=[this](double Candela,float Range,FLinearColor Color,bool Shadows){
        auto* Source=NewObject<UPointLightComponent>(Display);
        Source->SetMobility(EComponentMobility::Movable);
        Source->SetIntensityUnits(ELightUnits::Candelas);
        Source->SetIntensity(float(Candela));
        Source->SetAttenuationRadius(Range);
        Source->SetSourceRadius(10.f);
        Source->SetLightColor(Color);
        Source->SetCastShadows(Shadows);
        Source->RegisterComponent();
        return Source;
    };
    if (!T) {
        if (FittingLights.IsEmpty()) {
            for (int32 I=0;I<3;++I)
                FittingLights.Add(Lamp(16.,410.f,FLinearColor(.84f,.93f,1.f),!bLow));
            FittingLights.Add(Lamp(7.1,430.f,FLinearColor(.53f,.79f,1.f),false));
            FittingLights.Add(Lamp(4.2,490.f,FLinearColor(1.f,.84f,.7f),false));
        }
        const double Centre=(PreparationView==3?0.:State->GetNumberField(TEXT("crew"))-2.)*2.4;
        for (int32 I=0;I<3;++I) FittingLights[I]->SetWorldLocation(Origin+Cm(2.4*(I-1)-.53,-.64,2.76));
        FittingLights[3]->SetWorldLocation(Origin+Cm(Centre+.48,1.56,2.));
        FittingLights[4]->SetWorldLocation(Origin+Cm(Centre+1.72,-.775,1.38));
        for (const auto& Light:FittingLights) Light->SetVisibility(true);
        return;
    }
    const auto* Van=Meshes.FindRef(TEXT("REC.Van")).Get();
    if (!Van) return;
    const auto At=[Van](FVector Local){return Van->GetComponentTransform().TransformPosition(Local);};
    const bool Brake=T->GetBoolField(TEXT("brake"));
    for (const auto& Pair:ShuttleLamps) {
        const bool Beam=Pair.Key==TEXT("beam"), Stop=Pair.Key==TEXT("stop");
        const auto Color=Beam?FLinearColor(1.f,.85f,.6f):FLinearColor(.824f,.008f,.004f);
        const float Power=Stop?(Brake?5.2f:0.f):Night?(Beam?3.8f:1.2f):0.f;
        Pair.Value->SetVectorParameterValue(TEXT("LampRadiance"),Color*Power);
    }
    if (!bLow) {
        if (!ShuttleCeiling) ShuttleCeiling=Lamp(1.56,245.f,FLinearColor(1.f,.84f,.64f),false);
        ShuttleCeiling->SetWorldLocation(At(Cm(-.046,1.439,2.248)));
        ShuttleCeiling->SetVisibility(true);
    }
    if (!Night) return;
    for (int32 I=0;I<(bLow?1:2);++I) {
        if (!ShuttleBeams.IsValidIndex(I)) {
            auto* Beam=NewObject<USpotLightComponent>(Display);
            Beam->SetMobility(EComponentMobility::Movable);
            Beam->SetLightColor(FLinearColor(1.f,.85f,.66f));
            Beam->SetIntensityUnits(ELightUnits::Candelas);
            Beam->SetIntensity(bLow?680.f:439.f);
            Beam->SetAttenuationRadius(2300.f);
            Beam->SetInnerConeAngle(6.35f);
            Beam->SetOuterConeAngle(bLow?13.29f:11.57f);
            Beam->SetCastShadows(false);
            Beam->RegisterComponent();
            ShuttleBeams.Add(Beam);
        }
        const double X=bLow?0.:(I==0?-.713:.713);
        const FVector Source=At(Cm(X,4.461,.684));
        ShuttleBeams[I]->SetWorldLocationAndRotation(Source,(At(Cm(X*1.36,10.54,-.713))-Source).Rotation());
        ShuttleBeams[I]->SetVisibility(true);
    }
}

void ASitaraMode::PreparationCamera(const FVector& Pad,const FQuat& Rail,FVector& Eye,FVector& Aim,
                                   FVector& Horizon,double& Fov) {
    using Fitting::Cm;
    int32 Width=0,Height=0;
    GetWorld()->GetFirstPlayerController()->GetViewportSize(Width,Height);
    const double Aspect=Width>0 && Height>0?double(Width)/Height:16./9.;
    const bool Hud=bShowHud && !Replay && !bMixOpen;
    const double Free=Hud?.71:1.;
    const auto P=State->GetObjectField(TEXT("prep"));
    const auto T=Fitting::Trip(P);
    auto* Optics=CastChecked<USitaraOptics>(Camera->GetCameraComponent());
    Optics->CloseLensCm=T?1.8f:1.6f;
    Optics->Shift=FVector2D(0.,Hud?-.064:0.);
    Horizon=FVector::UpVector;
    double Span=1.;
    double Roll=0.;
    const bool Walk=Fitting::Walking(T);
    const bool Inside=T && (Walk || PreparationView==1 || PreparationView==2);
    if (!T) {
        const FVector Origin=Fitting::Studio(Pad);
        const double X=2.4*(State->GetNumberField(TEXT("crew"))-2.);
        const bool Dial=PreparationView==1,Side=PreparationView==2,Wide=PreparationView==3;
        const bool Reference=Side && !Hud && X<0.;
        Aim=Origin+(Reference?Cm(X,.054,.46):Wide?Cm(0.,0.,.82):Dial?Cm(X-.565,.655,.979):
            Cm(X,Side?.07:0.,Side?.546:.637));
        const FVector Tripod=Reference?Aim+Cm(-2.40302,.16849,.07229):Origin+
            (Wide?Cm(-.42,-3.96,1.93):Dial?Cm(X-.76,-.149,1.143):
            Side?Cm(X-1.694,-.079,.89):Cm(X-1.42,-1.476,1.46));
        const FVector Offset=Tripod-Aim;
        auto Orbit=Offset.Rotation();
        const double Limit=Dial?10.:Wide?13.:Side?22.:40.;
        Orbit.Yaw+=FMath::Clamp(FMath::RadiansToDegrees(PreparationYaw),-Limit,Limit);
        Orbit.Pitch=FMath::Clamp(Orbit.Pitch-FMath::RadiansToDegrees(PreparationTilt),
            Wide?6.:-2.,Wide?19.:Dial?28.:56.);
        Eye=Aim+Orbit.Vector()*Offset.Size();
        Span=Reference?2.41*418./751.7:Wide?FMath::Max(3.97/Free,7.14/Aspect):
            Dial?FMath::Max(.52/Free,.548/Aspect):FMath::Max(1.38/Free,1.69/Aspect);
        if (Reference) {
            Roll=.04032;
            Optics->Shift=FVector2D(.0682/Aspect,.1102);
        }
    } else if (Walk) {
        Eye=Pad+Rail.RotateVector(Fitting::Vector(T,TEXT("feet")))+FVector(0.,0.,156.);
        Aim=Eye+Rail.RotateVector(Fitting::Vector(T,TEXT("look"))).GetSafeNormal()*100.;
        Span=FMath::Max(1.19/Free,1.44/Aspect);
    } else {
        const FQuat Yaw=Rail*FQuat(FVector::UpVector,T->GetNumberField(TEXT("heading")));
        const FVector Origin=Pad+Rail.RotateVector(Fitting::Vector(T,TEXT("rear")));
        const auto At=[&](FVector V){return Origin+Yaw.RotateVector(V);};
        if (Inside) {
            const bool Front=PreparationView==1;
            Eye=At(Front?Cm(-.434,2.658,1.616):Cm(-.165,2.479,1.813));
            Aim=At(Front?Cm(-.434,13.,1.78):Cm(.07,.83,1.348));
            Span=FMath::Max(1.36/Free,1.95/Aspect);
        } else {
            Aim=At(Cm(0.,1.70,1.30));
            const double Distance=T->GetNumberField(TEXT("distance"));
            const double Ease=1.-FMath::SmoothStep(0.,13.,T->GetNumberField(TEXT("length"))-Distance);
            const bool Follow=PreparationView==3;
            double Angle=Follow?-2.64:-.92-.629*Ease;
            double LensHeightAngle=Follow?.292:.184;
            double Range=Follow?10.4:8.38;
            Span=FMath::Max((Follow?6.5:4.69)/Free,(Follow?8.1:7.06)/Aspect);
            if (PreparationView>=4) {
                // Pinhole estimates G134, G133. Retain the reference scale
                // while approaching the near-camera route beside the trees.
                const bool PortSide=PreparationView==4;
                const double Initial=PortSide?37.8829:36.3893;
                const double U=FMath::SmoothStep(3.,15.,Distance);
                Angle=PortSide?-.4928:.5446;
                LensHeightAngle=PortSide?.2729:.14;
                Roll=PortSide?.0646:-.0567;
                Range=FMath::Lerp(Initial,8.21,U);
                const double H=PortSide?497.:469.;
                const double Scale=FMath::Min(Free/H,Aspect/704.);
                Span=Initial*(1.+.29*U)/(4600.*Scale);
                Optics->Shift.X=2.*(352.-(PortSide?373.20:337.01))*Scale/Aspect;
                Optics->Shift.Y+=2.*((PortSide?233.34:220.15)-H*.5)*Scale;
            }
            Angle-=PreparationYaw;
            LensHeightAngle=FMath::Clamp(LensHeightAngle-PreparationTilt,.025,1.37);
            Eye=Aim+Yaw.RotateVector(Cm(FMath::Sin(Angle)*FMath::Cos(LensHeightAngle),
                FMath::Cos(Angle)*FMath::Cos(LensHeightAngle),FMath::Sin(LensHeightAngle))*Range);
        }
    }
    if (Inside) {
        FRotator Look=(Aim-Eye).Rotation();
        Look.Yaw+=FMath::RadiansToDegrees(PreparationYaw);
        Look.Pitch=FMath::Clamp(Look.Pitch+FMath::RadiansToDegrees(PreparationTilt),-82.,82.);
        Aim=Eye+Look.Vector()*100.;
    }
    if (Roll!=0.) Horizon=FQuat((Aim-Eye).GetSafeNormal(),Roll).RotateVector(Horizon);
    const double Depth=Inside?1.:.01*FVector::Distance(Eye,Aim);
    Fov=FMath::Clamp(2.*FMath::RadiansToDegrees(FMath::Atan(.5*Span*Aspect*PreparationZoom/Depth)),2.,152.);
}

namespace Fitting {
FString Status(const Object& S) {
    const auto Step=S->GetStringField(TEXT("step"));
    const auto Result=S->GetStringField(TEXT("outcome"));
    if (Step==TEXT("change")) return TEXT("Changing room");
    if (Step==TEXT("donning")) return TEXT("Fitting suit");
    if (Step==TEXT("gloves")) return TEXT("Glove rings");
    if (Step==TEXT("closing")) return TEXT("Sealing");
    if (Step==TEXT("test")) return Result==TEXT("stopped")?TEXT("Test stopped"):TEXT("Test ready");
    if (Step==TEXT("charging")) return TEXT("Filling");
    if (Step==TEXT("relief")) return Result==TEXT("pass")?TEXT("Pass   /   venting"):
        Result==TEXT("leak")?TEXT("Leak   /   venting"):TEXT("Venting");
    if (Step==TEXT("refit")) return TEXT("Leak detected");
    if (Step==TEXT("fan")) return TEXT("Test passed");
    if (Step==TEXT("starting")) return TEXT("Connecting");
    if (Step==TEXT("portable")) return TEXT("Ready");
    return Step;
}
}

void ASitaraHUD::DrawPreparation(ASitaraMode& Mode) {
    const auto State=Mode.State;
    const auto P=State->GetObjectField(TEXT("prep"));
    const auto T=Fitting::Trip(P);
    const auto& Suits=P->GetArrayField(TEXT("crew"));
    const int32 Slot=int32(State->GetNumberField(TEXT("crew")))-1;
    const auto S=Suits[Slot]->AsObject();
    const auto Step=S->GetStringField(TEXT("step"));
    const auto Assist=P->GetBoolField(TEXT("delegate"));
    const bool Paused=State->GetBoolField(TEXT("paused"));
    const float Scale=FMath::Min(Canvas->SizeX/1120.f,Canvas->SizeY/636.f);
    const float W=Canvas->SizeX/Scale,H=Canvas->SizeY/Scale;
    const FLinearColor White(.9f,.95f,1.f),Sub(.55f,.7f,.8f),Gold(1.f,.51f,.19f),Green(.29f,.94f,.76f);
    const FLinearColor Ink(.005f,.015f,.028f,.945f),Rule(.09f,.16f,.22f),Hot(1.f,.29f,.2f);
    const auto Label=[this,Scale](float X,float Y,const FString& Value,FLinearColor C,float Size=1.f,float Width=0.f) {
        auto* Font=GEngine->GetMediumFont();
        float L=0.f,D=0.f;
        GetTextSize(Value,L,D,Font,1.f);
        const float Fit=Width>0.f && L>0.f?FMath::Min(Size,Width/L):Size;
        DrawText(Value,C,X*Scale,Y*Scale,Font,Scale*Fit);
    };
    const auto Bar=[&](float X,float Y,float L,float Depth,FLinearColor C){
        DrawRect(C,X*Scale,Y*Scale,L*Scale,Depth*Scale);
    };
    Bar(0,0,W,57,Ink);
    Bar(0,H-115,W,115,Ink);
    Label(22,9,T?TEXT("TRANSFER   /   SLP"):TEXT("SUIT ROOM   /   03"),Gold,1.04f);
    Label(22,32,T?TEXT("Estimated route"):TEXT("Analogue rehearsal"),Sub,.97f);
    const bool Ready=P->GetBoolField(TEXT("ready"));
    const int Action=Fitting::Next(P,S,T);
    FString Title,Data,Next,Controls;
    double Progress=S->GetNumberField(TEXT("fraction"));
    FLinearColor Accent=Green;
    if (!T) {
        for (int32 I=0;I<3;++I) {
            const auto Suit=Suits[I]->AsObject();
            const float Width=(W-461.f)/3.f,X=211.f+I*Width;
            Bar(X-12,10,1,37,Rule);
            if (I==Slot) Bar(X-12,54,Width,3,Gold);
            Label(X,8,FString::Printf(TEXT("0%d   /   %s"),I+1,
                Suit->GetBoolField(TEXT("assisted"))?TEXT("Assisted"):TEXT("You")),I==Slot?Gold:Sub,.93f);
            Label(X,29,Fitting::Status(Suit),White,1.16f,Width-20.f);
        }
        const bool Fault=S->GetBoolField(TEXT("ringFault"));
        if (Fault || Step==TEXT("refit")) Accent=Hot;
        Title=Ready?TEXT("Crew ready"):Fitting::Status(S);
        const double Pressure=S->GetNumberField(TEXT("pressurePa"))*.001;
        const bool Measured=S->HasTypedField<EJson::Number>(TEXT("fillSeconds"));
        Data=FString::Printf(TEXT("Seat 0%d    /    +%.2f kPa"),Slot+1,Pressure);
        if (Measured) Data+=FString::Printf(TEXT("    /    %.2f s"),S->GetNumberField(TEXT("fillSeconds")));
        if (Fault) Data+=TEXT("    /    Loose ring");
        static const TCHAR* Orders[]={TEXT(""),TEXT("Put on suit"),TEXT("Fit glove rings"),
            TEXT("Start pressure test"),TEXT("Connect portable fan"),TEXT("Join the van")};
        if (Action) Next=TEXT("Enter    ")+FString(Orders[Action]);
        else if (Step==TEXT("charging") || Step==TEXT("test")) {
            Next=FString::Printf(TEXT("+%.2f to +%.2f kPa in %.0f s"),
                .001*P->GetNumberField(TEXT("startPa")),.001*P->GetNumberField(TEXT("goalPa")),
                P->GetNumberField(TEXT("windowSeconds")));
        } else if (Step==TEXT("relief")) Next=TEXT("Venting to room pressure");
        else if (Step==TEXT("portable")) Next=TEXT("Waiting for the team");
        else Next=Assist?TEXT("Crew preparing automatically"):TEXT("Fitting in progress");
        if (Step==TEXT("refit") && Action) Next=TEXT("Enter    Reseat glove rings");
        Controls=TEXT("Q  Next seat");
        if (!Ready) Controls+=Assist?TEXT("      D  Take over"):TEXT("      D  Delegate");
        if (Fitting::FaultAllowed(P,S)) Controls+=TEXT("      O  Add leak");
        if (!Assist && Step==TEXT("charging")) Controls+=TEXT("      H  Stop test");
    } else {
        const auto Stage=T->GetStringField(TEXT("stage"));
        const bool Held=T->GetBoolField(TEXT("hold"));
        const double Travel=T->GetNumberField(TEXT("distance")),Length=T->GetNumberField(TEXT("length"));
        const double Speed=T->GetNumberField(TEXT("speed"));
        const double Door=T->GetNumberField(TEXT("door"));
        Label(218,9,TEXT("SECOND LAUNCH PAD"),White,1.1f);
        Label(218,32,TEXT("Final approach and service stairs"),Sub);
        if (Stage==TEXT("ride")) {
            Title=!Held?TEXT("Approach"):Speed>0.?TEXT("Braking"):TEXT("Stopped");
            Progress=Travel/Length;
            Data=FString::Printf(TEXT("%.1f m/s    /    %.1f m to the apron"),Speed,Length-Travel);
            Next=Held?TEXT("H    Resume the drive"):TEXT("H    Ask the driver to stop");
        } else if (Stage==TEXT("parked")) {
            Title=TEXT("At the apron");
            Progress=Door;
            Data=FString::Printf(TEXT("Side door    /    %.0f%% open"),Door*100.);
            Next=Action?TEXT("Enter    Leave the van"):TEXT("Wait for the door to open");
        } else {
            const auto Feet=Fitting::Vector(T,TEXT("feet"));
            Progress=T->GetNumberField(TEXT("progress"));
            Title=Stage==TEXT("deck")?TEXT("Launch deck"):Held?TEXT("Guide waiting"):
                Feet.Y<-1000.?TEXT("On the apron"):TEXT("Service stairs");
            Data=FString::Printf(TEXT("Route    /    %.0f%%    /    %+.2f m from deck"),100.*Progress,.01*Feet.Z);
            Next=Action?TEXT("Enter    Walk to the lift"):Held?TEXT("H    Follow the guide"):TEXT("H    Stop here");
        }
        Controls=Fitting::Walking(T)?TEXT("Arrows  Look around"):TEXT("C  Change camera     Arrows  Look");
        if (Held) Accent=Gold;
    }
    Label(W-224,8,Paused?TEXT("PAUSED"):Mode.PreparationLens(),Paused?Gold:White,1.09f,201);
    Label(W-224,31,Paused?TEXT("Space   Resume"):TEXT("Space   Pause     Tab   Hide"),Sub,.96f,202);
    Bar(0,H-115,W,3,Rule);
    Bar(0,H-115,float(FMath::Clamp(Progress,0.,1.)*W),3,Accent);
    Label(24,H-101,Title,White,1.62f,440);
    Label(24,H-65,Data,Accent,1.15f,475);
    Label(24,H-29,Controls,Sub,1.f,485);
    Label(W-555,H-98,Paused?TEXT("Space    Resume"):Next,Paused?Sub:Gold,1.37f,531);
    Label(W-555,H-63,Mode.Feedback.IsEmpty()?TEXT("1 / 2 / 3   Rate       K   Mission control       Backspace   Skip to pad"):
        Mode.Feedback,Mode.Feedback.IsEmpty()?White:Hot,1.f,531);
    Label(W-555,H-29,T?TEXT("+ / -   Zoom      Home   Reset view"):
        TEXT("C   Camera       Arrows   Look       + / -   Zoom       Home   Reset"),Sub,1.f,531);
}
