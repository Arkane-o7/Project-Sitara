#pragma once
#include "CoreMinimal.h"

class ASitaraMode;
class UProceduralMeshComponent;
struct si_slice;

struct FStudyPose
{
    int32 Mode=1;
    int32 Index=0;
    int32 Layer=0;
    bool bSolo=false;
    bool bFilter=false;
    FVector Normal=FVector(-1,0,0);
    double Offset=0;
    double Spread=.72;
    double Azimuth=197;
    double Elevation=8;
    double Zoom=1;
    FVector Pan=FVector::ZeroVector;
};

struct FStudyPart
{
    FString Id,Label,Evidence;
    TArray<FString> Layers;
    FBox Bounds=FBox(ForceInit);
    bool bAttached=true;
    bool bLanded=false;
    bool bPending=false;
    bool bSuspended=false;
    double Mass=0,Store=0,Flow=0;
};

struct FStudyPiece
{
    UProceduralMeshComponent *Source=nullptr,*Copy=nullptr;
    FString Surface;
    int32 Index=0,Slot=0,Previous=1,Caps=0;
    bool bChild=false,bGhost=false;
    double Area=0;
    si_slice* Cutter=nullptr;
};

// Owned only while inspection is open. The actor owns the transient mesh
// components and the real assembly continues to follow the solver.
struct FSitaraStudy
{
    ~FSitaraStudy();
    bool Start(ASitaraMode& Owner);
    void Input(ASitaraMode& Owner,APlayerController* PC,float Seconds);
    void View(ASitaraMode& Owner,FVector& Eye,FVector& Aim,FVector& Up,double& Fov);
    int32 Pick(const FVector& Eye,const FVector& Direction) const;
    FStudyPose Pose;
    TArray<FStudyPart> Parts;
    TArray<FStudyPiece> Pieces;
    TArray<FStudyPose> Undo;
    TSet<int32> Shown;
    FString Warning;
    int32 Caps=0;
    double Area=0,Plane=0,Gap=0;
    double LastMs=0;
    bool bDirty=true;
    double Travel=-1,Deployment=-1,Tracking=0,FinTravel=-1;
    FBox ServiceBounds=FBox(ForceInit),EscapeBounds=FBox(ForceInit);
    FVector2D Pointer=FVector2D::ZeroVector;
    bool bPressed=false;
    bool bSliding=false;
    double Limit() const;
    double ScaleMetres=1.;
    double ScaleFraction=.1;

    void Remember();
    void Select(int32 Index);
    void Snap(FVector Normal);
    void SetMode(int32 Mode);
    void Refresh(ASitaraMode& Owner);
    FVector Shift(int32 Index) const;
    FBox Bounds() const;
    FString LayerName() const;
};
