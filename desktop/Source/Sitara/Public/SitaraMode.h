#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "SitaraMode.generated.h"

class ACameraActor;
class ADirectionalLight;
class UMaterialInstanceDynamic;
class UProceduralMeshComponent;
class UStaticMeshComponent;
class UPointLightComponent;
struct si_session;
class FJsonObject;

UCLASS()
class SITARA_API ASitaraMode final : public AGameModeBase
{
    GENERATED_BODY()

public:
    ASitaraMode();
    virtual void StartPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
    TSharedPtr<FJsonObject> State;
    FString Feedback;
    bool bShowRig = false;
    bool bShowHud = true;
    bool bOnFoot = false;
    bool bCatchingUp = false;

private:
    UPROPERTY() TObjectPtr<ACameraActor> Camera;
    UPROPERTY() TObjectPtr<AActor> Display;
    UPROPERTY() TObjectPtr<UStaticMeshComponent> GaugePoint;
    UPROPERTY() TObjectPtr<UStaticMeshComponent> Sky;
    UPROPERTY() TObjectPtr<UProceduralMeshComponent> Ground;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> Planet;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> SiteSurface;
    UPROPERTY() TArray<TObjectPtr<ADirectionalLight>> Illumination;
    bool LoadLandscape();
    void Environment(const FVector& Eye,const FVector& Pad,const FVector& Center,const FVector& Sun);
    UPROPERTY() TArray<TObjectPtr<UPointLightComponent>> WorkLights;
    UPROPERTY() TMap<FString,TObjectPtr<UProceduralMeshComponent>> Meshes;
    TMap<FString,FVector> Pivots;
    TMap<FString,FVector> Sockets;
    si_session* Session = nullptr;
    double Budget = 0;
    double Azimuth = 194;
    double Elevation = -14;
    double Zoom = 1;
    double Heading = 0;
    double Pitch = -5;
    int32 View = 0;
    int32 ProbeFrame = 0;
    uint32 LastEvent = 0;
    bool bProbe = false;
    bool bKeys = false;
    bool bWalkProof = false;
    bool bSurvey = false;
    void Survey();
    void SurveyCamera(int Index,const FVector& Center,const FVector& Sun,
                      const FVector& Pad,FVector& Eye,FVector& Aim,FVector& Horizon,double& Fov);
    bool bLow = false;
    bool LoadPack(const FString& Pack);
    void Sync();
    void Present();
    void Input(float Seconds);
    void Probe();
    void ExerciseControls();
    void ExerciseRoute();
    void WalkInput(APlayerController* PC,float Seconds);
    bool Issue(uint32 Action,double Value = 0);
};

UCLASS()
class SITARA_API ASitaraHUD final : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
};
