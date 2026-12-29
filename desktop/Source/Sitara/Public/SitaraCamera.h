#pragma once

#include "CoreMinimal.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "SitaraCamera.generated.h"

UCLASS()
class SITARA_API USitaraOptics final : public UCameraComponent
{
    GENERATED_BODY()
public:
    FVector2D Shift=FVector2D::ZeroVector;
    float CloseLensCm=-1.f;
    virtual void GetCameraView(float DeltaSeconds,FMinimalViewInfo& Result) override;
};

// The camera manager queries the camera component directly. Shift its
// principal point so the globe stays circular beside the title.
UCLASS()
class SITARA_API ASitaraCamera final : public ACameraActor
{
    GENERATED_BODY()
public:
    explicit ASitaraCamera(const FObjectInitializer& Init);
};
