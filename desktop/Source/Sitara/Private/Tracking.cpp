#include "SitaraMode.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"
#include "InputCoreTypes.h"
#include "InputKeyEventArgs.h"
#include "Misc/Paths.h"
#include "ProceduralMeshComponent.h"
#include "UnrealClient.h"
#include "sitara/api.h"

namespace {
struct FLens
{
    const TCHAR* Parent;
    const TCHAR* Prefix;
    const TCHAR* Label;
    double Vertical;
};
// The downward pairs use one square-pixel perspective. Rear mounts are fictional.
constexpr FLens FlightLenses[]={
    {TEXT("CY"),TEXT("CY.west"),TEXT("CY    /    WEST CROWN"),46.},
    {TEXT("CY"),TEXT("CY.east"),TEXT("CY    /    EAST CROWN"),46.},
    {TEXT("HS.1"),TEXT("HS.1.rear"),TEXT("HS.1    /    WEST BOOSTER"),66.},
    {TEXT("HS.2"),TEXT("HS.2.rear"),TEXT("HS.2    /    EAST BOOSTER"),66.}
};

static_assert(7+UE_ARRAY_COUNT(FlightLenses)==ASitaraMode::FirstStationView);

bool Airborne(const TSharedPtr<FJsonObject>& State, const FLens& Lens)
{
    for (const auto& Entry:State->GetArrayField(TEXT("parts"))) {
        const auto Part=Entry->AsObject();
        if (Part->GetStringField(TEXT("id"))==Lens.Parent)
            return !Part->HasField(TEXT("pending")) && Part->HasTypedField<EJson::Null>(TEXT("landed"));
    }
    return false;
}
}

FString ASitaraMode::FlightLabel() const
{
    return FlightView()?FString(FlightLenses[FlightView()-1].Label):FString();
}

bool ASitaraMode::DetachedReadings(double& Height,double& Speed,double& Range,double& Rate) const
{
    if (!FlightView() || !State) return false;
    const auto& Lens=FlightLenses[FlightView()-1];
    const auto V=[](const TSharedPtr<FJsonObject>& Body,const TCHAR* Field){
        const auto& A=Body->GetArrayField(Field);
        return FVector(A[0]->AsNumber(),A[1]->AsNumber(),A[2]->AsNumber());
    };
    for (const auto& Value:State->GetArrayField(TEXT("parts"))) {
        const auto Part=Value->AsObject();
        if (Part->GetStringField(TEXT("id"))!=Lens.Parent || Part->GetBoolField(TEXT("attached")) ||
            Part->HasField(TEXT("pending"))) continue;
        const FVector R=V(Part,TEXT("r")), D=R-V(State,TEXT("r")), Velocity=V(Part,TEXT("v"));
        Height=R.Length()-State->GetNumberField(TEXT("radius"));
        Speed=Velocity.Length();
        Range=D.Length();
        Rate=D.GetSafeNormal().Dot(Velocity-V(State,TEXT("v")));
        return true;
    }
    return false;
}

void ASitaraMode::CycleFlight()
{
    int Next=FlightView();
    bShowRig=false;
    EndNotice=0.;
    FlightZoom=1.;
    while (Next<UE_ARRAY_COUNT(FlightLenses) && !Airborne(State,FlightLenses[Next])) ++Next;
    View=Next<UE_ARRAY_COUNT(FlightLenses)?7+Next:0;
}

void ASitaraMode::FlightCamera(FVector& Eye,FVector& Aim,FVector& Horizon,double& Fov)
{
    const auto& Lens=FlightLenses[FlightView()-1];
    const auto* Mesh=Meshes.FindRef(Lens.Parent).Get();
    const FString Key=Lens.Prefix;
    const auto* Origin=Sockets.Find(Key+TEXT("Eye"));
    const auto* Target=Sockets.Find(Key+TEXT("Look"));
    const auto* Above=Sockets.Find(Key+TEXT("Up"));
    if (!Origin || !Target || !Above || !Mesh) {
        View=0;
        Feedback=TEXT("Camera socket missing. Rebuild the vehicle data.");
        return;
    }
    if (!Airborne(State,Lens)) {
        EndNotice=FPlatformTime::Seconds()+4.;
        View=0;
        return;
    }
    // Both detached and joined meshes have already received their solver transforms.
    const FTransform& Transform=Mesh->GetComponentTransform();
    Eye=Transform.TransformPosition(*Origin);
    Aim=Transform.TransformPosition(*Target);
    Horizon=Transform.TransformVectorNoScale(*Above-*Origin).GetSafeNormal();
    int32 W=0,H=0;
    GetWorld()->GetFirstPlayerController()->GetViewportSize(W,H);
    const double Aspect=(W && H)?double(W)/H:16./9.;
    const double V=FMath::Min(99.,Lens.Vertical*FlightZoom);
    Fov=2.*FMath::RadiansToDegrees(FMath::Atan(Aspect*FMath::Tan(FMath::DegreesToRadians(V*.5))));
}

void ASitaraMode::ExerciseTrack()
{
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (!PC || !Viewport || !PC->PlayerInput) {
        UE_LOG(LogTemp,Error,TEXT("SITARA tracking input missing"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    // Hold the simulated tick during each readback. Input goes through the actual controller.
    constexpr int Ticks[]={0,1200,2800,3500,3800,3900,3919,3919,3920,3921,3925,3930,3940,3960,3960,3960,3980,3980,3980,4020,4020,4020,4100,4700,8000,11000,11000,15500,18000,18000,18000};
    constexpr char Keys[]="y--yyyyy------yy-ycyyy----y--yy";
    static_assert(UE_ARRAY_COUNT(Keys)==UE_ARRAY_COUNT(Ticks)+1);
    constexpr int Frames=18;
    const int Index=ProbeFrame/Frames, Step=ProbeFrame%Frames;
    if (Index>=UE_ARRAY_COUNT(Ticks)) {
        UE_LOG(LogTemp,Display,TEXT("SITARA tracking complete"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    if (Step==0) {
        bShowHud=Index==0 || Index==15 || Index==24 || Index==25 || Index==30;
        if (Index==0) {Issue(SI_BOARD); Issue(SI_READY); Issue(SI_COUNT);}
        si_advance(Session,Ticks[Index],0);
        Sync();
    }
    if (Keys[Index]!='-' && (Step==2 || Step==5)) {
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        const FKey& Key=Keys[Index]=='y'?EKeys::Y:EKeys::C;
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Key,
            Step==2?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    }
    Input(.05f);
    Present();
    if (Step==Frames-6) {
        const FVector R=Camera->GetActorLocation()*.01;
        const FVector A=Camera->GetActorForwardVector(), U=Camera->GetActorUpVector();
        int32 W=0,H=0;
        PC->GetViewportSize(W,H);
        UE_LOG(LogTemp,Display,TEXT("SITARA track=%d %lld %d %d %d %d %.8f %.8f %.8f %.8f %.10f %.10f %.10f %.10f %.10f %.10f"),
            Index,static_cast<long long>(si_tick(Session)),View,TrackEnded(),W,H,
            Camera->GetCameraComponent()->FieldOfView,R.Y,R.X,R.Z,A.Y,A.X,A.Z,U.Y,U.X,U.Z);
        double Z=0,V=0,D=0,Rate=0;
        if (DetachedReadings(Z,V,D,Rate))
            UE_LOG(LogTemp,Display,TEXT("SITARA detached=%d %.6f %.6f %.6f %.6f"),Index,Z,V,D,Rate);
        const FString File=FPaths::ProjectSavedDir()/TEXT("Screenshots")/FString::Printf(TEXT("track-%02d.png"),Index);
        IFileManager::Get().MakeDirectory(*FPaths::GetPath(File),true);
        FScreenshotRequest::RequestScreenshot(File,false,false);
    }
    ++ProbeFrame;
}
