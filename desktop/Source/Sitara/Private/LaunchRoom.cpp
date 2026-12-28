#include "LaunchRoom.h"
#include "RecoveryWatch.h"
#include "ControlReadout.h"
#include "SitaraMode.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/SceneCaptureComponent2D.h"
#include "Dom/JsonObject.h"
#include "Engine/CanvasRenderTarget2D.h"
#include "Engine/World.h"
#include "Engine/GameViewportClient.h"
#include "SceneViewExtension.h"
#include "UnrealClient.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "Materials/MaterialInterface.h"
#include "ProceduralMeshComponent.h"
#include "sitara/api.h"

// Temporal reconstruction reuses the previous numbers on animated console
// textures. Use the engine's spatial fallback in the room viewport only.
// Leave the optical capture, exterior views and the user's settings alone.
class FControlDisplayFilter final : public FWorldSceneViewExtension {
    TWeakObjectPtr<ASitaraMode> Mode;
public:
    FControlDisplayFilter(const FAutoRegister& Register,ASitaraMode& Owner)
        : FWorldSceneViewExtension(Register,Owner.GetWorld()),Mode(&Owner) {}
    void SetupViewFamily(FSceneViewFamily& Family) override {
        auto* Owner=Mode.Get();
        if (!Owner || !Owner->InRoom()) return;
        const auto* Game=Owner->GetWorld()->GetGameViewport();
        if (Game && Game->Viewport==Family.RenderTarget)
            Family.EngineShowFlags.SetTemporalAA(false);
    }
};

bool FSitaraRoom::Assemble(ASitaraMode& Owner,bool Low,UCanvasRenderTarget2D* Atlas) {
    bLow=Low;
    const double Start=FPlatformTime::Seconds();
    auto* Finish=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Gallery.M_Gallery"));
    auto* Readout=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Readout.M_Readout"));
    auto* Floor=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Rigging.M_Rigging"));
    if (!Finish || !Readout || !Floor) return false;
    Finish->EnsureIsComplete();
    Readout->EnsureIsComplete();
    Floor->EnsureIsComplete();
    const double Loaded=FPlatformTime::Seconds();
    if (!Read(Finish)) return false;
    const double Built=FPlatformTime::Seconds();
    UE_LOG(LogTemp,Display,TEXT("SITARA room material ms=%.2f prototype ms=%.2f"),
        (Loaded-Start)*1000.,(Built-Loaded)*1000.);

    // A separate local set, outside the flight scene. This origin cannot be
    // used for navigation, tracing the site, propagation or sound delay.
    Stage=Owner.GetWorld()->SpawnActor<AActor>();
    if (!Stage) return false;
    auto* Origin=NewObject<USceneComponent>(Stage);
    Stage->SetRootComponent(Origin);
    Origin->RegisterComponent();
    Stage->SetActorLocation(FVector(111300.,-29300.,-312000.));
    Stage->SetActorHiddenInGame(true);
    Place();
    Contact(Floor);

    auto* Target=NewObject<UTextureRenderTarget2D>(Stage);
    Target->ClearColor=FLinearColor::Black;
    Target->InitCustomFormat(bLow?320:640,bLow?240:480,PF_FloatRGBA,true);
    Target->UpdateResourceImmediate(true);
    Lens=NewObject<USceneCaptureComponent2D>(&Owner);
    Lens->TextureTarget=Target;
    Lens->CaptureSource=SCS_SceneColorHDR;
    Lens->bCaptureEveryFrame=false;
    Lens->bCaptureOnMovement=false;
    Lens->HiddenActors.Add(Stage);
    Lens->RegisterComponent();
    Displays(Readout,Atlas,Target);
    DisplayFilter=FSceneViewExtensions::NewExtension<FControlDisplayFilter>(Owner);
    UE_LOG(LogTemp,Display,TEXT("SITARA room desks=%d chairs=%d operators=%d tracker=%dx%d"),
        Desks.Num(),Chairs.Num(),Heads[0].Seats.Num()+Heads[1].Seats.Num()+Heads[2].Seats.Num(),
        Target->SizeX,Target->SizeY);
    return true;
}

void FSitaraRoom::Show(bool On) {
    if (bVisible==On) return;
    bVisible=On;
    Stage->SetActorHiddenInGame(!On);
    NextFeed=NextPose=-1;
    Signature.Reset();
}

void FSitaraRoom::Focus(int32 View) {
    Seat=View;
    Pan=Elevation=0.;
    Zoom=1.;
    Gallery->SetVisibility(Seat!=11);
}

bool ASitaraMode::OpenRoom() {
    if (!Room) {
        const double Start=FPlatformTime::Seconds();
        RoomAtlas=UCanvasRenderTarget2D::CreateCanvasRenderTarget2D(this,UCanvasRenderTarget2D::StaticClass(),
            bLow?960:1536,bLow?900:1440);
        auto Staging=MakeShared<FSitaraRoom>();
        if (!RoomAtlas || !Staging->Assemble(*this,bLow,RoomAtlas)) {
            Feedback=TEXT("Missing control room. Rebuild the desktop data and materials.");
            RoomAtlas=nullptr;
            return false;
        }
        Room=Staging;
        RoomAtlas->ClearColor=FLinearColor(.003,.007,.018,1.);
        RoomAtlas->OnCanvasRenderTargetUpdate.AddDynamic(this,&ASitaraMode::PaintRoom);
        UE_LOG(LogTemp,Display,TEXT("SITARA room setup ms=%.2f"),1000.*(FPlatformTime::Seconds()-Start));
    }
    Room->Focus(0);
    return true;
}

bool ASitaraMode::InRoom() const {
    return bRoom && Room && AtDesk() && !Title && !Globe && !Study;
}

FString ASitaraMode::RoomLabel() const {
    const TCHAR* Names[]={TEXT("Gallery"),TEXT("Aisle"),TEXT("Director"),TEXT("Vehicle"),TEXT("Wall"),
                          TEXT("Front"),TEXT("Crew systems"),TEXT("Weather"),TEXT("Dynamics"),TEXT("Communications"),
                          TEXT("Recovery"),TEXT("Reference"),TEXT("Search plot")};
    return InRoom()?FString(Names[Room->Seat]):FString();
}

void ASitaraMode::RoomInput(APlayerController* PC,float Seconds) {
    const auto Hit=[PC](FKey Key){return PC->WasInputKeyJustPressed(Key);};
    if (Hit(EKeys::L) || Hit(EKeys::Gamepad_DPad_Right)) Room->Focus((Room->Seat+1)%11);
    if (Hit(EKeys::J) || Hit(EKeys::Gamepad_DPad_Left)) Room->Focus((Room->Seat+10)%11);
    if (Hit(EKeys::Home)) Room->Focus(Room->Seat);
    if (Hit(EKeys::MouseScrollUp) || Hit(EKeys::Equals) || Hit(EKeys::Gamepad_DPad_Up))
        Room->Zoom=FMath::Min(3.,Room->Zoom*1.12);
    if (Hit(EKeys::MouseScrollDown) || Hit(EKeys::Hyphen) || Hit(EKeys::Gamepad_DPad_Down))
        Room->Zoom=FMath::Max(.7,Room->Zoom/1.12);
    const auto Axis=[&](FKey Down,FKey Up,FKey Stick){
        const float Analog=PC->GetInputAnalogKeyState(Stick);
        return Seconds*(52.*(int(PC->IsInputKeyDown(Up))-int(PC->IsInputKeyDown(Down)))+
            (FMath::Abs(Analog)>.16?67.*Analog:0.))/Room->Zoom;
    };
    Room->Pan+=Axis(EKeys::Left,EKeys::Right,EKeys::Gamepad_RightX);
    Room->Elevation+=Axis(EKeys::Down,EKeys::Up,EKeys::Gamepad_RightY);
    if (PC->IsInputKeyDown(EKeys::LeftMouseButton)) {
        float X=0,Y=0;
        PC->GetInputMouseDelta(X,Y);
        Room->Pan+=X*.21/Room->Zoom;
        Room->Elevation-=Y*.21/Room->Zoom;
    }
    Room->Elevation=FMath::Clamp(Room->Elevation,-55.,60.);
}

void FSitaraRoom::Frame(double Aspect,FVector& Eye,FVector& Aim,FVector& Horizon,double& Fov) {
    FVector Here(-1764.,-18.,448.),There(-540.,0.,199.);
    double Vertical=53.;
    if (Seat==1) { Here=FVector(-1371,-442,162);There=FVector(-1130,40,126);Vertical=55.; }
    if (Seat==2 || Seat==3 || Seat==6 || Seat==7 || Seat==8 || Seat==9 || Seat==10 || Seat==12) {
        const int32 Chair=Seat==2?65:Seat==6?24:Seat==7?28:Seat==8?30:Seat==9?32:(Seat==10 || Seat==12)?35:26;
        const FVector P=Chairs[Chair];
        Here=P+FVector(9.9,0,123.8);
        There=P+FVector(125,Chair%2?-14:14,123);
        Vertical=64.;
        if (Seat==12) {
            There=Desks[Chair/2]+Points.FindChecked(TEXT("MCC.Console.TV"));
            Vertical=2.*FMath::RadiansToDegrees(FMath::Atan(FMath::Max(32./Aspect,32.)/FVector::Dist(Here,There)));
        } else if (Aspect<1.16) {
            There=Desks[Chair/2]+Points.FindChecked(Seat==10?TEXT("MCC.Console.Right"):TEXT("MCC.Console.Left"));
            Vertical=FMath::Max(62.,2.*FMath::RadiansToDegrees(FMath::Atan(31.8/FVector::Dist2D(Here,There)/Aspect)));
        }
    }
    if (Seat==4) { Here=FVector(-860,5,236);There=FVector(0,5,398);Vertical=56.; }
    if (Seat==5) { Here=FVector(-304,416,179);There=FVector(-1025,-82,124);Vertical=48.; }
    FQuat Orientation=(There-Here).Rotation().Quaternion()*FRotator(0,Pan,0).Quaternion()*
        FRotator(Elevation,0,0).Quaternion();
    double Half=FMath::Tan(FMath::DegreesToRadians(Vertical*.5))*Aspect/Zoom;
    if (Seat==11) {
        // Test-only G49 camera. Centre-crop a wider framebuffer for comparison.
        Here=FVector(-2259.059,-8.982,855.705);
        Orientation=FRotator(FMath::RadiansToDegrees(-.29286),FMath::RadiansToDegrees(.03389),
            FMath::RadiansToDegrees(-.02353)).Quaternion();
        Half=FMath::Max(315.5,210.*Aspect)/283.01506;
    }
    Fov=2.*FMath::RadiansToDegrees(FMath::Atan(Half));
    Eye=Stage->GetActorLocation()+Here;
    Aim=Eye+Orientation.GetForwardVector()*300.;
    Horizon=Orientation.GetUpVector();
}

void ASitaraMode::RoomCamera(FVector& Eye,FVector& Aim,FVector& Horizon,double& Fov) {
    if (!Room) return;
    Room->Show(InRoom());
    if (!Room->bVisible) return;
    const auto Range=State->GetObjectField(TEXT("range"));
    const bool Link=Range->GetBoolField(TEXT("contact"));
    const auto Optics=Range->GetObjectField(TEXT("optical"));
    const bool Picture=Optics->GetBoolField(TEXT("visible"));
    const double Time=State->GetNumberField(TEXT("world"));
    const int64 Sample=FMath::FloorToInt64(Time*(bLow?5.:10.));
    if (Room->bPicture!=Picture) {
        Room->bPicture=Picture;
        Room->Optical->SetVisibility(Picture);
        Room->NoView->SetVisibility(!Picture);
        Room->NextFeed=-1;
    }
    if (Picture && Sample!=Room->NextFeed) {
        // Use the same live tracking solution as the flat desk, reframed
        // for a 4:3 monitor with no caption strip. No second pilot or replay.
        Room->Lens->SetWorldLocationAndRotation(Eye,FRotationMatrix::MakeFromXZ(Aim-Eye,Horizon).Rotator());
        Room->Lens->FOVAngle=Fov;
        Room->Lens->CaptureSceneDeferred();
        ++Room->Captures;
        Room->NextFeed=Sample;
    }
    Room->Move(Time);
    const auto Packet=Range->HasTypedField<EJson::Object>(TEXT("packet"))?
        Range->GetObjectField(TEXT("packet"))->GetStringField(TEXT("tick")):FString(TEXT("-"));
    const auto Track=Range->GetObjectField(TEXT("tracking"));
    const auto TrackStamp=Track->HasTypedField<EJson::Object>(TEXT("sample"))?
        Track->GetObjectField(TEXT("sample"))->GetStringField(TEXT("tick")):FString(TEXT("-"));
    const auto Net=State->GetObjectField(TEXT("network"));
    const auto RadioStamp=[&](const TCHAR* PacketKey) {
        return Net->HasTypedField<EJson::Object>(PacketKey)?
            Net->GetObjectField(PacketKey)->GetStringField(TEXT("tick")):FString(TEXT("-"));
    };
    const auto RadioKey=FString::Printf(TEXT("%s/%s/%s/%d/%d/%d/%d/%d/"),
        *Net->GetStringField(TEXT("stage")),*RadioStamp(TEXT("latest")),*RadioStamp(TEXT("report")),
        int(Net->GetNumberField(TEXT("station"))),int(Net->GetNumberField(TEXT("missed"))),
        Net->GetBoolField(TEXT("active")),Net->GetBoolField(TEXT("fresh")),int(Net->GetNumberField(TEXT("route"))));
    const SitaraControl::FRecoveryWatch Search(State);
    const int32 Role=int32(State->GetNumberField(TEXT("role")));
    if (Room->Seat==12 && (Picture || !Search.Chart || Role!=SI_RECOVERY)) Room->Focus(10);
    if (Role==SI_RECOVERY) {
        const auto Order=Search.Selected(RecoveryOrder);
        RecoveryOrder=Order?Order->GetStringField(TEXT("label")):FString();
    }
    const auto Status=FString::FromInt(Role)+TEXT("/")+Search.Signature()+RadioKey+TrackStamp+(Track->GetBoolField(TEXT("fresh"))?TEXT("+"):TEXT("-"))+FString::Printf(TEXT("%s/%d/%d/%d/%d/%d/%d/%d/%d/%d/%d/%d/%d/%s/%s/%s"),
        *Packet,int(Time),int(State->GetNumberField(TEXT("sequence"))),int(State->GetNumberField(TEXT("branch"))),
        int(Range->GetNumberField(TEXT("approved"))),int(Range->GetNumberField(TEXT("answered"))),
        Range->GetBoolField(TEXT("active")),Range->GetBoolField(TEXT("fresh")),Link,
        Range->GetBoolField(TEXT("veto")),Range->GetBoolField(TEXT("crewVeto")),
        Range->GetBoolField(TEXT("weatherVeto")),State->GetBoolField(TEXT("hold")),*State->GetStringField(TEXT("phase")),
        *Optics->GetStringField(TEXT("state")),*SitaraControl::ClockText(State->GetNumberField(TEXT("met"))));
    if (Status!=Room->Signature) {
        Room->Signature=Status;
        RoomAtlas->FastUpdateResource();
    }
    int W=0,H=0;
    GetWorld()->GetFirstPlayerController()->GetViewportSize(W,H);
    Room->Frame(H>0?double(W)/H:16./9.,Eye,Aim,Horizon,Fov);
}
