#include "SitaraMode.h"
#include "Components/SpotLightComponent.h"
#include "Dom/JsonObject.h"
#include "GameFramework/Actor.h"
#include "Materials/MaterialInstanceDynamic.h"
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


// First Pad work standards. A single light represents each bank. The
// fixture glass uses the same daylight fade even when the beam is culled.
void ASitaraMode::BuildStandards() {
    for (int I=0;I<3;++I) {
        auto* Lamp=NewObject<USpotLightComponent>(Display);
        Lamp->SetMobility(EComponentMobility::Movable);
        Lamp->SetIntensityUnits(ELightUnits::Candelas);
        Lamp->SetOuterConeAngle(19.f);
        Lamp->SetInnerConeAngle(11.21f);
        Lamp->SetAttenuationRadius(18000.f);
        Lamp->SetLightColor(FLinearColor(1.f,.644f,.287f));
        Lamp->SetSourceRadius(38.f);
        Lamp->SetCastShadows(!bLow && I==2);
        Lamp->SetVisibility(false);
        Lamp->RegisterComponent();
        StandardLights.Add(Lamp);
    }
}

void ASitaraMode::LightStandards(const FVector& Pad,const FQuat& Rail,double Range,double SiteSun) {
    if (!StandardGlass || StandardLights.Num()!=3) return;
    const double Power=1.-FMath::SmoothStep(-.105,.035,SiteSun);
    const double Fade=(bShowRig || InStudy() || Globe || Title)?0.:
                       Power*(1.-FMath::SmoothStep(640.,1050.,Range));
    StandardGlass->SetVectorParameterValue(TEXT("LampRadiance"),StandardRadiance*float(Power));
    const FVector Base=Pivots.FindChecked(TEXT("FLP.Light"));
    const FVector Target=Sockets.FindChecked(TEXT("FLP.Light.Aim"));
    const double Source[]={11700.,10400.,26700.};
    for (int I=0;I<3;++I) {
        auto* Lamp=StandardLights[I].Get();
        Lamp->SetVisibility(Fade>0.);
        if (Fade<=0.) continue;
        const FVector Point=Sockets.FindChecked(FString::Printf(TEXT("FLP.Light.Bank%d"),I+1));
        Lamp->SetWorldLocationAndRotation(Pad+Rail.RotateVector(Base+Point),
                                          Rail.RotateVector(Target-Point).Rotation());
        Lamp->SetIntensity(float(Source[I]*Fade));
    }
}
