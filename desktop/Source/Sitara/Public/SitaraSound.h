#pragma once
#include "CoreMinimal.h"
#include "Components/SynthComponent.h"
#include "SitaraSound.generated.h"

struct FSitaraFeed;

// All UObject access stays on the game thread. The audio thread owns its
// generator and can drain the last frame safely after this component stops.
UCLASS()
class SITARA_API USitaraSound final : public USynthComponent
{
    GENERATED_BODY()
public:
    USitaraSound(const FObjectInitializer& Initializer);
    TSharedPtr<FSitaraFeed,ESPMode::ThreadSafe> Feed;
protected:
    virtual bool Init(int32& Rate) override;
    virtual ISoundGeneratorPtr CreateSoundGenerator(const FSoundGeneratorInitParams& Params) override;
};
