#include "SitaraMode.h"
#include "Dom/JsonObject.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "sitara/api.h"

void ASitaraMode::WalkInput(APlayerController* PC,float Seconds)
{
    if (State->GetBoolField(TEXT("boarded"))) return;
    const auto Access=State->GetObjectField(TEXT("access"));
    const auto Walker=InField()?State->GetObjectField(TEXT("field")):Access;
    const double Previous=Walker->GetNumberField(TEXT("heading"));
    const bool Paused=State->GetBoolField(TEXT("paused"));
    if (!bOnFoot || bShowRig) {
        if (Previous>=0 && !Paused) Issue(SI_WALK,-1);
        return;
    }
    auto Axis=[PC](FKey Positive,FKey Negative,FKey Stick) {
        const float Value=PC->GetInputAnalogKeyState(Stick);
        return (PC->IsInputKeyDown(Positive)?1.:0.)-(PC->IsInputKeyDown(Negative)?1.:0.)
             + (FMath::Abs(Value)>.16 ? Value : 0.);
    };
    float X=0,Y=0;
    PC->GetInputMouseDelta(X,Y);
    Heading+=X*.16+Seconds*94*Axis(EKeys::Right,EKeys::Left,EKeys::Gamepad_RightX);
    Pitch=FMath::Clamp(Pitch-Y*.16+Seconds*72*Axis(EKeys::Up,EKeys::Down,EKeys::Gamepad_RightY),-84.,87.);
    if (PC->WasInputKeyJustPressed(EKeys::T) || PC->WasInputKeyJustPressed(EKeys::Gamepad_FaceButton_Top)) {
        Heading+=180;
        Pitch=-5;
    }
    if (PC->WasInputKeyJustPressed(EKeys::Home)) {
        if (InField()) FaceMark();
        else {Heading=0;Pitch=-5;}
    }
    Heading=FMath::UnwindDegrees(Heading);
    if (Paused || Access->GetNumberField(TEXT("direction"))!=0) return;
    if (PC->WasInputKeyJustPressed(EKeys::F) || PC->WasInputKeyJustPressed(EKeys::Gamepad_FaceButton_Bottom)) {
        Issue(SI_USE);
        return;
    }
    if (!Access->GetBoolField(TEXT("sealed"))) return;
    const double Forward=Axis(EKeys::W,EKeys::S,EKeys::Gamepad_LeftY);
    const double Side=Axis(EKeys::D,EKeys::A,EKeys::Gamepad_LeftX);
    double Next=-1;
    if (FMath::Abs(Forward)+FMath::Abs(Side)>.16) {
        const double Degrees=Heading+FMath::RadiansToDegrees(FMath::Atan2(Side,Forward));
        Next=FMath::Fmod(FMath::RoundToDouble(Degrees*2)*.5+720.,360.);
    }
    if (Next!=Previous) Issue(SI_WALK,Next);
}
