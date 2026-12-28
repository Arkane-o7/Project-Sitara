#pragma once
#include "CoreMinimal.h"

class UStaticMesh;
class UInstancedStaticMeshComponent;
class UProceduralMeshComponent;
class USceneCaptureComponent2D;
class UCanvasRenderTarget2D;
class UTextureRenderTarget2D;
class UMaterialInterface;
class AActor;
class FWorldSceneViewExtension;
class ASitaraMode;

// Room coordinates are in centimetres, +X toward the projection wall, +Y right.
// Registered components live on Stage. None enter the flight mesh/part map.
struct FSitaraRoom {
    struct Group {
        UInstancedStaticMeshComponent* Mesh=nullptr;
        TArray<int32> Seats;
        TArray<FTransform> Poses;
    };
    AActor* Stage=nullptr;
    UInstancedStaticMeshComponent* Gallery=nullptr;
    USceneCaptureComponent2D* Lens=nullptr;
    UProceduralMeshComponent *Optical=nullptr,*NoView=nullptr;
    TMap<FString,FVector> Points;
    TMap<FString,UStaticMesh*> Shapes;
    TArray<FVector> Desks,Chairs;
    Group Heads[3];
    TSharedPtr<FWorldSceneViewExtension,ESPMode::ThreadSafe> DisplayFilter;
    bool bVisible=false,bPicture=false,bLow=false;
    int32 Seat=0;
    int64 NextPose=-1,NextFeed=-1;
    int32 Captures=0,Updates=0;
    FString Signature,Packet,Mission,UTC,TrackTick;
    FString NetStage,NetTick,ReplyTick,NetAge,ReplyAge;
    FString FixEpoch,FixSource,ApproachTick;
    double SearchRadius=-1.,SeaLevel=0.,BoatToFix=-1.,PlotStep=0.;
    int32 OnShip=0;
    bool bPlotHeld=false;
    int32 Receiver=0;
    double ReplyPa=-1.;
    double Deviation{};
    bool bFresh=false;
    double Pan=0.,Elevation=0.,Zoom=1.;

    bool Assemble(ASitaraMode& Owner,bool Low,UCanvasRenderTarget2D* Atlas);
    bool Read(UMaterialInterface* Finish);
    void Place();
    void Displays(UMaterialInterface* Readout,UCanvasRenderTarget2D* Atlas,UTextureRenderTarget2D* Feed);
    void Contact(UMaterialInterface* Floor);
    void Move(double Time);
    void Focus(int32 View);
    void Show(bool On);
    void Frame(double Aspect,FVector& Eye,FVector& Aim,FVector& Horizon,double& Fov);
};
