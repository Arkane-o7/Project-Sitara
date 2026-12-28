#include "SitaraMode.h"
#include "Components/SpotLightComponent.h"
#include "Dom/JsonObject.h"
#include "GameFramework/Actor.h"
#include "sitara/hall.h"

namespace {
FVector FromBayENU(const double* P){return FVector(P[1],P[0],P[2])*100.;}
}

void ASitaraMode::BuildBayLights() {
    const auto* Data=si_hall_lights(bLow);
    for (int I=0;I<si_hall_count(bLow);++I) {
        const auto* Source=Data+I*SI_H_STEP;
        auto* Lamp=NewObject<USpotLightComponent>(Display);
        Lamp->SetMobility(EComponentMobility::Movable);
        Lamp->SetIntensityUnits(ELightUnits::Candelas);
        Lamp->SetOuterConeAngle(float(Source[SI_H_OUTER]));
        Lamp->SetInnerConeAngle(float(Source[SI_H_INNER]));
        Lamp->SetAttenuationRadius(float(Source[SI_H_RADIUS]*100.));
        Lamp->SetLightColor(FLinearColor(.896f,.965f,1.f));
        Lamp->SetSourceRadius(17.f);
        Lamp->SetCastShadows(!bLow && I==4);
        Lamp->SetVisibility(false);
        Lamp->RegisterComponent();
        Lamp->SetWorldRotation((FromBayENU(Source+SI_H_FOCUS)-FromBayENU(Source+SI_H_AT)).Rotation());
        BayLights.Add(Lamp);
    }
}

double ASitaraMode::LightBay(const FVector& Eye,const FVector& Pad) {
    // The table is already aligned with the launch meridian. A second
    // rotation by rail yaw would put it outside the building.
    const FVector P=(Eye-Pad)*.01;
    const double Fade=(bShowRig || InStudy() || Globe || Title)?0.:si_hall_fade(P.Y,P.X,P.Z);
    const auto* Data=si_hall_lights(bLow);
    for(int I=0;I<BayLights.Num();++I) {
        const auto* Source=Data+I*SI_H_STEP;
        auto* Lamp=BayLights[I].Get();
        Lamp->SetVisibility(Fade>0.);
        if (Fade>0.) {
            Lamp->SetWorldLocation(Pad+FromBayENU(Source+SI_H_AT));
            Lamp->SetIntensity(float(Source[SI_H_CD]*Fade/SI_H_LUX_PER_UNIT));
        }
    }
    if (Fade<=0.) return 0.;
    const double Gate=AtYard()?State->GetObjectField(TEXT("yard"))->GetNumberField(TEXT("gate")):0.;
    return si_hall_cover(P.Y,P.X,P.Z,Gate);
}
