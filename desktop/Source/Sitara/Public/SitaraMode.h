#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "SitaraMode.generated.h"

class ACameraActor;
class ADirectionalLight;
class UMaterialInstanceDynamic;
class UMaterialInterface;
class UProceduralMeshComponent;
class UStaticMeshComponent;
class UCanvasRenderTarget2D;
class UPointLightComponent;
class USitaraSound;
struct si_session;
struct si_loader;
struct FSitaraStudy;
struct FSitaraRun;
struct FSitaraPlume;
struct FSitaraFabric;
struct FSitaraWater;
struct FSitaraMap;
struct FSitaraFiles;
struct FSitaraReplay;
struct FSitaraTitle;
struct FSitaraCheckpointQueue;
class FJsonObject;

UCLASS()
class SITARA_API ASitaraMode final : public AGameModeBase
{
    GENERATED_BODY()

public:
    ASitaraMode();
    FString ProductName,PanelName;
    virtual void StartPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
    TSharedPtr<FJsonObject> State;
    FString Feedback;
    bool bShowRig = false;
    bool bShowHud = true;
    bool bSteady = false;
    bool bDirected = false;
    bool bOnFoot = false;
    bool bCatchingUp = false;
    bool bInCabin = false;
    int32 Port = 0;
    int32 ServiceView() const { return !bShowRig && !bOnFoot && !bInCabin && View>=3 && View<=6 ? View-2 : 0; }
    int32 FlightView() const { return !bShowRig && !bOnFoot && !bInCabin && View>=7 ? View-6 : 0; }
    FString FlightLabel() const;
    bool DetachedReadings(double& Height,double& Speed,double& Range,double& Rate) const;
    bool TrackEnded() const { return FPlatformTime::Seconds()<EndNotice; }
    TSharedPtr<FSitaraStudy> Study;
    TSharedPtr<FSitaraMap> Globe;
    TSharedPtr<FSitaraFiles> Files;
    TSharedPtr<FSitaraReplay> Replay;
    double ObserverRate() const;
    TSharedPtr<FSitaraTitle> Title;
    bool InStudy() const;
    bool bMuted=false, bCaptions=true, bMixOpen=false;
    int32 MixRow=0;
    double Levels[10]={.74,1.,1.,.84,1.,.82,.88,0.,0.,0.};
    FString SoundCaption;
    bool HasAudio() const;
    bool AtDesk() const;
    bool bReturnDesk=false;
    int32 ReturnRow=0, ReturnDial=-1, ReturnConfirm=-1;
    double ReturnValue=0, ConfirmValue=0;
    bool bGuide=false;
    int32 GuideRow=0, GuideAxis=1;
    bool bRadio=false;
    int32 RadioRoute=0;
    bool bSystems=false, bBreakerGuard=false;
    int32 CircuitRow=0;
    int32 SelectedCircuit() const;
    FString SystemAlert() const;
    bool bScrubPrompt=false;
    int32 Channel=6;
    int32 Cursor=0;
    TSharedPtr<FJsonObject> FrozenPlot;

private:
    friend struct FSitaraStudy;
    UPROPERTY() TArray<TObjectPtr<UProceduralMeshComponent>> StudyCopies;
    UPROPERTY() TObjectPtr<UMaterialInterface> StudyOutline;
    UPROPERTY() TObjectPtr<UMaterialInterface> StudyBackground;
    TMap<FString,TArray<FString>> Layers;
    bool bStudyProof = false;
    void ExerciseStudy();
    void ToggleStudy();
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
    UPROPERTY() TArray<TObjectPtr<UPointLightComponent>> WellLights;
    UPROPERTY() TObjectPtr<class USpotLightComponent> TransferLight;
    UPROPERTY() TObjectPtr<UProceduralMeshComponent> Vapour;
    UPROPERTY() TObjectPtr<UPointLightComponent> ExhaustLight;
    UPROPERTY() TArray<TObjectPtr<UPointLightComponent>> EjectionLights;
    TSharedPtr<FSitaraPlume> Plume;
    UPROPERTY() TObjectPtr<UProceduralMeshComponent> Canopies;
    TSharedPtr<FSitaraFabric> Fabric;
    UPROPERTY() TObjectPtr<UProceduralMeshComponent> Ocean;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> SeaSurface;
    TSharedPtr<FSitaraWater> WaterView;
    bool LoadWater();
    void UpdateWater(const FVector& Eye);
    double WaterAtOrigin=0.;
    bool LoadFabric();
    void UpdateFabric(const FVector& Eye,double Fov);
    bool bDescentProof=false;
    bool bRescueProof=false;
    bool bFollowingRescue=false;
    void ExerciseDescent();
    bool LoadPlume();
    void UpdatePlume(const FVector& Eye,const FVector& Pad,const FQuat& Attitude);
    UPROPERTY() TObjectPtr<USitaraSound> Speaker;
    bool bDeskProof=false;
    int64 DeskFork=-1;
    bool SystemsInput(APlayerController* PC);
    bool ReturnInput(APlayerController* PC);
    bool GuideInput(APlayerController* PC);
    bool RadioInput(APlayerController* PC);
    bool DeskInput(APlayerController* PC);
    void ExerciseDesk();
    bool bSoundProof=false;
    void StartAudio();
    void UpdateAudio(const FVector& Eye,const FVector& Pad);
    void SoundProof();
    bool MixInput(APlayerController* PC);
    bool bLaunchProof=false;
    void LaunchProof();
    UPROPERTY() TMap<FString,TObjectPtr<UProceduralMeshComponent>> Meshes;
    UPROPERTY() TMap<FString,TObjectPtr<UProceduralMeshComponent>> Covers;
    UPROPERTY() TMap<FString,TObjectPtr<UProceduralMeshComponent>> Wings;
    UPROPERTY() TMap<FString,TObjectPtr<UProceduralMeshComponent>> Grids;
    TArray<FString> WingOrder,GridOrder;
    void UpdatePanels();
    void ReportPanels(FJsonObject& Out,bool Escape) const;
    UPROPERTY() TArray<TObjectPtr<UPointLightComponent>> CabinLights;
    UPROPERTY() TObjectPtr<UCanvasRenderTarget2D> PanelAtlas;
    UPROPERTY() TObjectPtr<UProceduralMeshComponent> Displays;
    UFUNCTION() void PaintInstruments(UCanvas* Context,int32 Width,int32 Height);
    bool LoadCabin();
    void UpdateCabin();
    void Cockpit(FVector& Eye,FVector& Aim,FVector& Horizon,double& Fov);
    void CabinInput(APlayerController* PC,float Seconds);
    int64 LastPanelTick = -1;
    uint32 LastPanelEvent = 0;
    double Pan = 0;
    double Nod = 0;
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
    bool bTrackProof=false;
    bool bMapProof=false;
    FString TestLibrary;
    bool CameraInput(APlayerController* PC);
    int PreferredShot() const;
    bool ClearPath(const FVector& Eye,const FVector& Aim,const FVector& Center) const;
    void CutTo(int Shot);
    void GradeShot(bool Enabled);
    bool bAppliedGrade=false;
    TSharedPtr<FSitaraRun> Demo;
    bool StartDemo(int32 Cadence);
    void DemoFrame();
    void StepFlight(float DeltaSeconds,int64 Limit=MAX_int64,double* TimeSpent=nullptr);
    bool bCameraProof=false;
    int32 CameraStep=0,CameraCaptures=0;
    TArray<FString> CameraPlan;
    void ExerciseCamera();
    bool bEscapeProof=false;
    bool bInlandProof=false;
    void ExerciseEscape();
    bool bTitleProof=false;
    void ExerciseTitle();
    void OpenTitle(bool Suspended);
    void ShowCheckpoints();
    void Preserve();
    void CheckWrites(bool Wait);
    TSharedPtr<FSitaraCheckpointQueue> CheckpointQueue;
    void CloseTitle();
    void TitleInput(double Seconds);
    void TitleCamera(const FQuat& SiteInv,const FVector& Center,FVector& Eye,FVector& Aim,FVector& Horizon,double& Fov);
    bool PrepareLatest(si_loader*& Job,FString& Error);
    bool FreshMission(FString& Error);
    bool bReplayProof=false;
    void ExerciseReplay();
    void OpenReplay();
    void CloseReplay();
    bool ReplayInput(APlayerController* PC,float Seconds);
    void SetReplayMouse(bool Enable);
    void SeekReplay(int64 Target,bool bJump);
    uint32 NextBranchId() const;
    void ForkReplay();
    void PlayReplay(double Seconds);
    bool bResetReceiver=false;
    bool FileInput(APlayerController* PC);
    FString FlightFolder() const;
    bool WriteRecording(FString& Status,const si_session* Original=nullptr) const;
    void ReplaceFlight(si_session* Next);
    void ExerciseFiles();
    int32 ReportPage() const;
    bool MapInput(APlayerController* PC,float Seconds);
    void MapCamera(const FQuat& SiteInv,const FVector& Center,FVector& Eye,FVector& Aim,FVector& Horizon,double& Fov);
    void ExerciseMap();
    double EndNotice=0.;
    double FlightZoom=1.;
    void FlightCamera(FVector& Eye,FVector& Aim,FVector& Horizon,double& Fov);
    void CycleFlight();
    void ExerciseTrack();
    double ServiceAzimuth=0, ServiceTilt=0, ServiceZoom=1;
    int32 ProbeFrame = 0;
    uint32 LastEvent = 0;
    bool bProbe = false;
    bool bKeys = false;
    bool bWalkProof = false;
    bool bSurvey = false;
    bool bCabinProof = false;
    void CabinCapture(int Index);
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
    void DrawReturn(ASitaraMode& Mode);
    void DrawGuide(ASitaraMode& Mode);
    void DrawRadio(ASitaraMode& Mode);
    void DrawSystems(ASitaraMode& Mode);
    void DrawDesk(ASitaraMode& Mode);
    void DrawMap(ASitaraMode& Mode);
    void DrawFiles(ASitaraMode& Mode);
    void DrawReplay(ASitaraMode& Mode);
    void DrawTitle(ASitaraMode& Mode);
};
