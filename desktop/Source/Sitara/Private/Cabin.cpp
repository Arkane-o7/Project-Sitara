#include "SitaraMode.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/PointLightComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/Canvas.h"
#include "Engine/CanvasRenderTarget2D.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "ProceduralMeshComponent.h"
#include "sitara/api.h"

bool ASitaraMode::LoadCabin()
{
    if (Covers.Num()!=2 || !Sockets.Contains(TEXT("CM.portL")) || !Sockets.Contains(TEXT("CM.portR")))
        return false;
    for (auto& Pair:Covers) {
        auto* Body=Meshes.FindRef(Pair.Key).Get();
        if (!Body) return false;
        Pair.Value->AttachToComponent(Body,FAttachmentTransformRules::SnapToTargetNotIncludingScale);
    }
    auto* Cabin=Meshes[TEXT("CM")].Get();
    auto* Base=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Readout.M_Readout"));
    if (!Base) return false;
    Base->EnsureIsComplete();
    PanelAtlas=UCanvasRenderTarget2D::CreateCanvasRenderTarget2D(this,UCanvasRenderTarget2D::StaticClass(),
        bLow?1152:1536,bLow?228:304);
    if (!PanelAtlas) return false;
    PanelAtlas->ClearColor=FLinearColor(.003f,.012f,.019f,1.f);
    PanelAtlas->OnCanvasRenderTargetUpdate.AddDynamic(this,&ASitaraMode::PaintInstruments);
    auto* Surface=UMaterialInstanceDynamic::Create(Base,Display);
    Surface->SetTextureParameterValue(TEXT("FlightCanvas"),PanelAtlas);
    Displays=NewObject<UProceduralMeshComponent>(Display);
    Displays->SetMobility(EComponentMobility::Movable);
    Displays->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Displays->SetCanEverAffectNavigation(false);
    Displays->SetCastShadow(false);
    Displays->SetupAttachment(Cabin);
    Displays->RegisterComponent();
    // Rack axes in local NEU. An observer looking south has east at left.
    const double A=.775;
    const FVector Up(FMath::Cos(A),0,FMath::Sin(A));
    const FVector Front(FMath::Sin(A),0,-FMath::Cos(A));
    const FVector Right(0,-1,0);
    TArray<FVector> V,N;
    TArray<FVector2D> UV;
    TArray<int32> Indices;
    for (int I=0;I<3;++I) {
        const FString S=FString::FromInt(I+1);
        if (!Sockets.Contains(TEXT("CM.eye")+S) || !Sockets.Contains(TEXT("CM.panel")+S)) return false;
        const FVector Centre=Sockets[TEXT("CM.panel")+S]+1.4*Up+2.58*Front;
        const int32 Start=V.Num();
        for (int Y=0;Y<=1;++Y) for (int X=0;X<=1;++X) {
            V.Add(Centre+Right*((X-.5)*39.25)+Up*((.5-Y)*23.23));
            N.Add(Front);
            UV.Add(FVector2D((X+I)/3.,Y));
        }
        Indices.Append({Start,Start+1,Start+2,Start+1,Start+3,Start+2});
    }
    Displays->CreateMeshSection(0,V,Indices,N,UV,{},{},false);
    Displays->SetMaterial(0,Surface);
    for (const int Side:{-1,1}) {
        auto* Light=NewObject<UPointLightComponent>(Display);
        Light->SetMobility(EComponentMobility::Movable);
        Light->SetIntensityUnits(ELightUnits::Candelas);
        Light->SetIntensity(1.8f);
        Light->SetAttenuationRadius(183.f);
        Light->SetLightColor(FLinearColor(.81f,.935f,1.f));
        Light->SetCastShadows(false);
        Light->SetupAttachment(Cabin);
        Light->SetRelativeLocation(FVector(68.,Side*46.,176.));
        Light->RegisterComponent();
        CabinLights.Add(Light);
    }
    return true;
}

void ASitaraMode::UpdateCabin()
{
    const auto Access=State->GetObjectField(TEXT("access"));
    for (auto& Pair:Covers) {
        const auto& Travel=Access->GetArrayField(Pair.Key==TEXT("CM") ? TEXT("inner"):TEXT("outer"));
        Pair.Value->SetRelativeLocation(FVector(Travel[1]->AsNumber(),Travel[0]->AsNumber(),Travel[2]->AsNumber())*100.);
        Pair.Value->SetVisibility(Meshes[Pair.Key]->IsVisible());
    }
    const bool Inside=State->GetObjectField(TEXT("habitat"))->GetBoolField(TEXT("powered")) &&
        !InStudy() && !AtDesk() && !bShowRig && (bInCabin || !Access->GetBoolField(TEXT("sealed")));
    for (const auto& Light:CabinLights) Light->SetVisibility(Inside);
    Displays->SetVisibility(Inside);
    const int64 Now=si_tick(Session);
    // Keep a single texture for the three screens. Update at 10 Hz of
    // simulated time or immediately for command and flight events.
    if (Inside && (LastPanelTick<0 || FMath::Abs(Now-LastPanelTick)>=2 || LastPanelEvent!=LastEvent)) {
        LastPanelTick=Now;
        LastPanelEvent=LastEvent;
        PanelAtlas->FastUpdateResource();
    }
}

void ASitaraMode::PaintInstruments(UCanvas* Context,int32 Width,int32 Height)
{
    if (!Context || !State) return;
    const auto Access=State->GetObjectField(TEXT("access"));
    const int Restraints=static_cast<int>(Access->GetNumberField(TEXT("restraints")));
    const bool Sealed=Access->GetBoolField(TEXT("sealed"));
    const bool Active=State->GetBoolField(TEXT("checked"));
    const bool Frozen=State->GetBoolField(TEXT("paused"));
    const bool Held=State->GetBoolField(TEXT("hold"));
    const auto White=FLinearColor(.95f,1.35f,1.52f);
    const auto Green=FLinearColor(.15f,1.34f,.87f);
    const auto Amber=FLinearColor(1.62f,.69f,.15f);
    const auto Muted=FLinearColor(.26f,.51f,.65f);
    const auto Rail=FLinearColor(.052f,.16f,.22f);
    const auto Phase=State->GetStringField(TEXT("phase")).ToUpper();
    const auto Cabin=State->GetObjectField(TEXT("habitat"));
    const bool Free=!State->HasTypedField<EJson::Null>(TEXT("releaseTick")) && Phase!=TEXT("ASCENT");
    const auto Air=[&](const TCHAR* Field){return Cabin->GetNumberField(Field);};
    const float K=Height/304.f;
    for (int Station=0;Station<3;++Station) {
        const double L=Station*Width/3.;
        auto Point=[L,K](double X,double Y) { return FVector2D(L+K*X,K*Y); };
        auto Text=[&](int X,int Y,const FString& Line,FLinearColor Ink,double Size=1.55) {
            Context->K2_DrawText(GEngine->GetMediumFont(),Line,Point(X,Y),FVector2D(K*Size),Ink,0.,
                FLinearColor::Transparent,FVector2D::ZeroVector,false,false,false);
        };
        auto Bar=[&](int X,int Y,int End,FLinearColor Ink,float Thick=2.f) {
            Context->K2_DrawLine(Point(X,Y),Point(End,Y),K*Thick,Ink);
        };
        const bool Focus=Station+1==static_cast<int>(State->GetNumberField(TEXT("crew")));
        const FString Name=Station==0?TEXT("01    FLIGHT"):Station==1?TEXT("02    CREW"):TEXT("03    VEHICLE");
        Text(22,13,Name,Focus?Amber:Muted,1.51);
        Text(290,13,FString::Printf(TEXT("T %+.1f s"),State->GetNumberField(TEXT("met"))),White);
        Bar(20,54,492,Rail);
        Bar(20,54,77,Focus?Amber:Muted,4);
        if (Station==1 && Free) {
            Text(22,70,TEXT("O2 kPa"),Muted);
            Text(222,67,FString::Printf(TEXT("%.2f"),Air(TEXT("o2Pa"))*.001),White,1.9);
            Text(22,120,TEXT("CO2 Pa"),Muted);
            Text(222,117,FString::Printf(TEXT("%.1f"),Air(TEXT("co2Pa"))),int(Air(TEXT("alarms")))&8?Amber:White,1.9);
            Text(22,180,TEXT("TEMP C"),Muted);
            Text(222,177,FString::Printf(TEXT("%.1f"),Air(TEXT("kelvin"))-273.15),White,1.9);
        } else if (Station==1 || (Phase==TEXT("PAD") && Focus)) {
            Text(22,70,TEXT("ACCESS"),Muted);
            Text(223,67,Sealed?TEXT("SEALED"):(Access->GetNumberField(TEXT("door"))==0?
                TEXT("OPEN"):TEXT("MOVING")),Sealed?Green:Amber,1.9);
            Text(22,120,TEXT("RESTRAINTS"),Muted);
            for (int I=0;I<3;++I) {
                const bool Latched=(Restraints&(1<<I))!=0;
                Text(222+I*90,117,FString::Printf(TEXT("%d"),I+1),Latched?Green:Amber,1.9);
                Bar(222+I*90,158,280+I*90,Latched?Green:Amber,5);
            }
            Text(22,186,TEXT("POLL"),Muted);
            Text(223,183,Active?TEXT("READY"):TEXT("PENDING"),Active?Green:Amber,1.9);
        }
        else {
            auto Metric=[&](int Y,const TCHAR* Code,const FString& Value) {
                Text(22,Y+4,Code,Muted,1.45);
                Text(204,Y,Value,White,1.92);
            };
            if (Station==0) {
                Metric(67,TEXT("ALT km"),FString::Printf(TEXT("%.3f"),State->GetNumberField(TEXT("altitude"))*.001));
                Metric(121,TEXT("ECI m/s"),FString::Printf(TEXT("%.1f"),State->GetNumberField(TEXT("speed"))));
                Metric(175,TEXT("VERT m/s"),FString::Printf(TEXT("%+.1f"),State->GetNumberField(TEXT("vertical"))));
            } else {
                Metric(67,TEXT("MASS t"),FString::Printf(TEXT("%.2f"),State->GetNumberField(TEXT("mass"))*.001));
                Metric(121,TEXT("LOAD g"),FString::Printf(TEXT("%.2f"),State->GetNumberField(TEXT("proper"))/9.80665));
                Metric(175,TEXT("Q kPa"),FString::Printf(TEXT("%.3f"),State->GetNumberField(TEXT("dynamic"))*.001));
            }
        }
        Bar(20,235,492,Rail);
        Text(22,250,Frozen?TEXT("PAUSED"):Held?TEXT("HOLD"):Phase,Frozen||Held?Amber:White,1.72);
        const double Arm=State->GetNumberField(TEXT("arm")),Umb=State->GetNumberField(TEXT("umbilical"));
        const FString Stroke=Umb==1?TEXT("BOTH CLEAR"):Umb>0?FString::Printf(TEXT("UMB %d%%"),int(100*Umb)):
            Arm==1?TEXT("ARM CLEAR"):Arm>0?FString::Printf(TEXT("ARM %d%%"),int(100*Arm)):TEXT("ARM IN");
        if (Free) {
            const bool Warn=Air(TEXT("alarms"))>0;
            Text(300,252,Warn?TEXT("CAUTION"):FString::Printf(TEXT("BAT %.0f%%"),100*Air(TEXT("charge"))),
                Warn?Amber:Green,1.42);
        } else Text(300,252,Stroke,Muted,1.42);
    }
}

void ASitaraMode::Cockpit(FVector& Eye,FVector& Aim,FVector& Horizon,double& Fov)
{
    const auto& Transform=Meshes[TEXT("CM")]->GetComponentTransform();
    if (CrewLens) {
        // Vehicle east, north, up in metres, as in web/src/cabin-lens.ts.
        // The local transform expects north/east/up in cm about the CM pivot.
        const double Side=(CrewLens==3 || CrewLens==5)?-1.:1.;
        const auto Local=[&](double E,double N,double Z) {
            return FVector(N,E,Z)*100.-Pivots.FindChecked(TEXT("CM"));
        };
        const bool Wide=CrewLens==1, Profile=CrewLens>=5;
        const double Across=CrewLens==2?0.:Side;
        const FVector From=Wide?Local(0,.31,38.93):Profile?Local(.074*Side,.238,38.155):
            Local(.48*Across,.268,38.651);
        const FVector To=Wide?Local(0,.447,37.986):Profile?Local(.8464*Side,.39096,38.0902):
            Local(.68*Across,.536,38.003);
        const FRotator Look=(To-From).Rotation();
        const FVector Ray=FRotator(FMath::Clamp(Look.Pitch+Nod,-89.,89.),Look.Yaw+Pan,0).Vector();
        Eye=Transform.TransformPosition(From);
        Aim=Eye+Transform.TransformVectorNoScale(Ray)*100.;
        Horizon=Transform.TransformVectorNoScale(Profile?FVector::UpVector:FVector(.877,0.,.48));
        const double Vertical=Wide?59.:Profile?43.:42.;
        Fov=2.*FMath::RadiansToDegrees(FMath::Atan(FMath::Tan(FMath::DegreesToRadians(Vertical*.5))*16./9.));
        return;
    }
    const FString Seat=FString::FromInt(static_cast<int>(State->GetNumberField(TEXT("crew"))));
    const FVector From=Sockets[Port==0?TEXT("CM.eye")+Seat:FString(Port<0?TEXT("CM.portL"):TEXT("CM.portR"))];
    const FVector Toward=Port==0?Sockets[TEXT("CM.panel")+Seat]-From:FVector(0,100*Port,0);
    const FRotator Look=Toward.Rotation();
    Eye=Transform.TransformPosition(From);
    Aim=Eye+Transform.TransformVectorNoScale(FRotator(FMath::Clamp(Look.Pitch+Nod,-84.,84.),Look.Yaw+Pan,0).Vector())*100.;
    Horizon=Transform.GetUnitAxis(EAxis::Z);
    Fov=Port?86.:79.;
}

void ASitaraMode::CabinInput(APlayerController* PC,float Seconds)
{
    auto Pressed=[PC](FKey Key,FKey PadKey) {
        return PC->WasInputKeyJustPressed(Key) || PC->WasInputKeyJustPressed(PadKey);
    };
    if (Pressed(EKeys::O,EKeys::Gamepad_FaceButton_Left)) Issue(SI_HATCH);
    if (!State->GetBoolField(TEXT("boarded"))) return;
    if (Pressed(EKeys::B,EKeys::Gamepad_FaceButton_Top)) Issue(SI_RESTRAIN);
    const auto Cut=[&]() {
        Pan=Nod=0;
        bResetReceiver=true;
        if (PC->PlayerCameraManager) PC->PlayerCameraManager->SetGameCameraCutThisFrame();
    };
    if (Pressed(EKeys::Q,EKeys::Gamepad_LeftShoulder)) {
        Issue(SI_CREW,1+static_cast<int>(State->GetNumberField(TEXT("crew")))%3);
        Cut();
        Port=CrewLens=0;
    }
    if (Pressed(EKeys::X,EKeys::Gamepad_FaceButton_Right)) {
        const bool Shift=PC->IsInputKeyDown(EKeys::LeftShift) || PC->IsInputKeyDown(EKeys::RightShift);
        const bool Portrait=Shift && PC->WasInputKeyJustPressed(EKeys::X);
        const int32 Previous=bInCabin?CrewLens:0;
        bInCabin=Portrait || !bInCabin || Port!=0 || Previous!=0;
        bShowRig=false;
        Cut();
        Port=0;
        CrewLens=Portrait?1+Previous%6:0;
    }
    if (Pressed(EKeys::Z,EKeys::Gamepad_DPad_Right)) {
        bInCabin=true;
        bShowRig=false;
        Cut();
        CrewLens=0;
        Port=Port==0?1:Port==1?-1:0;
    }
    if (!bInCabin || bShowRig) return;
    float X=0,Y=0;
    if (PC->IsInputKeyDown(EKeys::LeftMouseButton)) PC->GetInputMouseDelta(X,Y);
    const float DX=PC->GetInputAnalogKeyState(EKeys::Gamepad_RightX);
    const float DY=PC->GetInputAnalogKeyState(EKeys::Gamepad_RightY);
    Pan=FMath::Clamp(Pan+.16*X+Seconds*82*((PC->IsInputKeyDown(EKeys::Right)?1.:0.)-
        (PC->IsInputKeyDown(EKeys::Left)?1.:0.)+(FMath::Abs(DX)>.16?DX:0.f)),-135.,135.);
    Nod=FMath::Clamp(Nod-.16*Y+Seconds*64*((PC->IsInputKeyDown(EKeys::Up)?1.:0.)-
        (PC->IsInputKeyDown(EKeys::Down)?1.:0.)+(FMath::Abs(DY)>.16?DY:0.f)),-110.,62.);
    if (PC->WasInputKeyJustPressed(EKeys::Home)) Pan=Nod=0;
}
