#include "SitaraMode.h"
#include "sitara/plume.h"
#include "sitara/solar_beam.hpp"
#include "sitara/hall.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/DirectionalLight.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialParameterCollection.h"
#include "Materials/MaterialParameterCollectionInstance.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "ProceduralMeshComponent.h"
#include "Serialization/MemoryReader.h"
#include "sitara/data.hpp"

bool ASitaraMode::LoadLandscape()
{
    auto* Dome=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Planet.M_Planet"));
    auto* Site=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Site.M_Site"));
    auto* Shell=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    RailField=LoadObject<UMaterialParameterCollection>(nullptr,
        TEXT("/Game/SitaraGenerated/MPC_Rail.MPC_Rail"));
    if (!Dome || !Site || !Shell || !RailField ||
        !RailField->GetVectorParameterByName(TEXT("UpperDiffuse")) ||
        !RailField->GetVectorParameterByName(TEXT("LowerDiffuse"))) return false;
    // The first scene can precede compilation in a development game. Never
    // show fallback grey or black over the sky while waiting for its shaders.
    Dome->EnsureIsComplete();
    Site->EnsureIsComplete();
    Dome->SetForceMipLevelsToBeResident(true,true,0.f);
    Site->SetForceMipLevelsToBeResident(true,true,0.f);
    Sky=NewObject<UStaticMeshComponent>(Display);
    Sky->SetStaticMesh(Shell);
    Sky->SetMobility(EComponentMobility::Movable);
    Sky->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Sky->SetCastShadow(false);
    Sky->SetCanEverAffectNavigation(false);
    Sky->SetWorldScale3D(FVector(400000.));
    Planet=UMaterialInstanceDynamic::Create(Dome,Sky);
    Sky->SetMaterial(0,Planet);
    Sky->RegisterComponent();
    RainHaze=NewObject<UExponentialHeightFogComponent>(Display);
    RainHaze->SetMobility(EComponentMobility::Movable);
    RainHaze->SetFogDensity(0.f);
    RainHaze->SetFogHeightFalloff(.001f);
    // The room is a separate interior and the sky ray already integrates
    // distant precipitation. Only attenuate the local terrain and stack.
    RainHaze->SetStartDistance(3200.f);
    RainHaze->SetFogCutoffDistance(2700000.f);
    RainHaze->SetDirectionalInscatteringColor(FLinearColor::Black);
    RainHaze->RegisterComponent();

    const FString File=FPaths::ProjectContentDir()/TEXT("FlightData")/
                       (bLow?TEXT("shar-low.bin"):TEXT("shar.bin"));
    TArray<uint8> Raw;
    if (!FFileHelper::LoadFileToArray(Raw,*File)) return false;
    FMemoryReader Input(Raw,true);
    uint32 Magic=0,Version=0;
    int32 Width=0,Height=0;
    Input << Magic << Version << Width << Height;
    if (Magic!=0x4d454453u || Version!=1 || Width<2 || Height<2 || Width>1024 || Height>1024 ||
        Input.TotalSize()!=16+Width*Height*20) return false;
    TArray<FVector> V,N;
    TArray<FVector2D> UV;
    TArray<int32> Indices;
    V.Reserve(Width*Height);
    N.Reserve(Width*Height);
    UV.Reserve(Width*Height);
    Indices.Reserve((Width-1)*(Height-1)*6);
    for (int32 I=0;I<Width*Height;++I) {
        float E=0,Y=0,Z=0,U=0,T=0;
        Input << E << Y << Z << U << T;
        // Match site.ts. Coarse terrain relief stays beneath the separate apron liner.
        const bool Pit=FMath::Max(FMath::Abs(E),FMath::Abs(Y))<12.5f;
        const FVector P=FVector(Y,E,Pit?-28.f:Z)*100.;
        if (P.ContainsNaN() || U<0 || U>1 || T<0 || T>1) return false;
        V.Add(P);
        UV.Emplace(U,T);
    }
    if (Input.IsError()) return false;
    // The base grid remains intact for survey and canopy checks. SCUT
    // substitutes only the triangles that meet the First Pad trench.
    const FString CutFile=FPaths::ProjectContentDir()/TEXT("FlightData")/
                          (bLow?TEXT("cut-low.bin"):TEXT("cut.bin"));
    TArray<uint8> CutData;
    if (!FFileHelper::LoadFileToArray(CutData,*CutFile) || CutData.Num()<24) return false;
    FMemoryReader Repair(CutData,true);
    int32 W=0,H=0,Count=0,Extra=0;
    Repair << Magic << Version << W << H << Count << Extra;
    if (Magic!=0x54554353u || Version!=1 || W!=Width || H!=Height ||
        Count<=0 || Count>128 || Extra<=0 || Extra>3072 || Extra%3 ||
        Repair.TotalSize()!=24+Count*4+Extra*20) return false;
    TArray<int32> Skip;
    Skip.SetNumUninitialized(Count);
    for (int32& Id:Skip) Repair << Id;
    int32 Face=0,Removed=0;
    auto Emit=[&](int32 A,int32 B,int32 C) {
        if (Removed<Count && Skip[Removed]==Face) ++Removed;
        else Indices.Append({A,B,C});
        ++Face;
    };
    for (int32 Row=0;Row<Height;++Row) for (int32 Col=0;Col<Width;++Col) {
        const int32 I=Row*Width+Col;
        const FVector East=V[Col+1<Width?I+1:I]-V[Col?I-1:I];
        const FVector South=V[Row+1<Height?I+Width:I]-V[Row?I-Width:I];
        N.Add(FVector::CrossProduct(East,South).GetSafeNormal());
        if (Col+1<Width && Row+1<Height) {
            Emit(I,I+Width,I+1);
            Emit(I+1,I+Width,I+Width+1);
        }
    }
    if (Removed!=Count) return false;
    for (int32 I=0;I<Extra;++I) {
        float E=0,Y=0,Z=0,U=0,T=0;
        Repair << E << Y << Z << U << T;
        const FVector P=FVector(Y,E,Z)*100.;
        if (P.ContainsNaN() || U<0 || U>1 || T<0 || T>1) return false;
        Indices.Add(V.Add(P));
        UV.Emplace(U,T);
        if (I%3==2) {
            const int32 K=V.Num()-1;
            const FVector Normal=FVector::CrossProduct(V[K]-V[K-2],V[K-1]-V[K-2]).GetSafeNormal();
            if (Normal.Z<0.99) return false;
            N.Append({Normal,Normal,Normal});
        }
    }
    if (Repair.IsError()) return false;
    UE_LOG(LogTemp,Display,TEXT("SITARA First Pad trench removed=%d added=%d"),Removed,Extra/3);
    Ground=NewObject<UProceduralMeshComponent>(Display);
    Ground->SetMobility(EComponentMobility::Movable);
    Ground->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Ground->SetCanEverAffectNavigation(false);
    Ground->SetCastShadow(false);
    Ground->RegisterComponent();
    Ground->CreateMeshSection(0,V,Indices,N,UV,{},{},false);
    SiteSurface=UMaterialInstanceDynamic::Create(Site,Ground);
    Ground->SetMaterial(0,SiteSurface);
    UE_LOG(LogTemp,Display,TEXT("SITARA terrain=%dx%d faces=%d"),Width,Height,Indices.Num()/3);
    for (int Index=0;Index<4;++Index) {
        auto* Light=GetWorld()->SpawnActor<ADirectionalLight>();
        auto* Emitter=CastChecked<UDirectionalLightComponent>(Light->GetLightComponent());
        Emitter->SetMobility(EComponentMobility::Movable);
        Emitter->SetCastShadows(Index==0 || (Index==1 && !bLow));
        Emitter->SetDynamicShadowDistanceMovableLight(bLow?11500.f:24000.f);
        Emitter->SetDynamicShadowCascades(bLow?1:3);
        Illumination.Add(Light);
    }
    return LoadGrove();
}

bool ASitaraMode::LoadGrove()
{
    auto* Leaves=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Grove.M_Grove"));
    if (!Leaves) return false;
    const FString File=FPaths::ProjectContentDir()/TEXT("FlightData")/
                       (bLow?TEXT("stands-low.bin"):TEXT("stands.bin"));
    TArray<uint8> Raw;
    if (!FFileHelper::LoadFileToArray(Raw,*File) || Raw.Num()<16) return false;
    FMemoryReader Input(Raw,true);
    uint32 Magic=0,Version=0;
    int32 Count=0,Stride=0;
    Input << Magic << Version << Count << Stride;
    if (Magic!=0x524f4653u || Version!=1 || Count<1 || Count>24000 || Stride!=28 ||
        Input.TotalSize()!=16+Count*Stride) return false;
    // Three two-sided cards per clump. The last projects the same crown
    // from above to avoid a disappearing forest during ascent.
    TArray<FVector> V,N;
    TArray<FVector2D> UV;
    TArray<FColor> Colour;
    TArray<int32> Indices;
    V.Reserve(12*Count);
    N.Reserve(12*Count);
    UV.Reserve(12*Count);
    Colour.Reserve(12*Count);
    Indices.Reserve(18*Count);
    for (int32 I=0;I<Count;++I) {
        float E=0,Y=0,Z=0,W=0,H=0,CrownYaw=0;
        uint8 R=0,G=0,B=0,Shape=0;
        Input << E << Y << Z << W << H << CrownYaw << R << G << B << Shape;
        const FVector P=FVector(Y,E,Z)*100.;
        if (P.ContainsNaN() || P.SizeSquared()>1.6e11 || !(W>1 && W<30 && H>1 && H<32) ||
            !(CrownYaw>=0 && CrownYaw<6.284) || Shape>3) return false;
        const FVector A=FVector(FMath::Sin(CrownYaw),FMath::Cos(CrownYaw),0.)*(50.*W);
        const FVector D=FVector(A.Y,-A.X,0.);
        const FVector Rise(0.,0.,H*50.);
        auto Card=[&](FVector Mid,FVector Side,FVector Top,bool bCap) {
            const int32 K=V.Num();
            V.Append({Mid-Side+Top,Mid+Side+Top,Mid+Side-Top,Mid-Side-Top});
            const double U=.25*Shape,T=bCap?.5:0.;
            UV.Append({FVector2D(U,T),FVector2D(U+.25,T),FVector2D(U+.25,T+.5),FVector2D(U,T+.5)});
            for (int32 J=0;J<4;++J) {
                const FVector Radial=V[K+J]-Mid;
                N.Add((FVector::UpVector+FVector(Radial.X,Radial.Y,0.)*(.012/W)).GetSafeNormal());
                Colour.Emplace(R,G,B,255);
            }
            Indices.Append({K,K+1,K+2,K,K+2,K+3});
        };
        Card(P+Rise,A,Rise,false);
        Card(P+Rise,D,Rise,false);
        Card(P+Rise*1.26,A,-D,true);
    }
    if (Input.IsError()) return false;
    Leaves->EnsureIsComplete();
    Leaves->SetForceMipLevelsToBeResident(true,true,0.f);
    Grove=NewObject<UProceduralMeshComponent>(Display);
    Grove->SetMobility(EComponentMobility::Movable);
    Grove->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Grove->SetCanEverAffectNavigation(false);
    Grove->SetCastShadow(!bLow);
    Grove->RegisterComponent();
    Grove->CreateMeshSection(0,V,Indices,N,UV,Colour,{},false);
    Grove->SetMaterial(0,Leaves);
    UE_LOG(LogTemp,Display,TEXT("SITARA stands=%d faces=%d"),Count,Indices.Num()/3);
    return true;
}

void ASitaraMode::Environment(const FVector& Eye,const FVector& Pad,const FVector& Center,const FVector& Sun)
{
    const FVector Up=(Eye-Center).GetSafeNormal();
    const double H=FVector::Distance(Eye,Center)*.01-sitara::data::radius;
    const double Range=FVector::Distance(Pad,Eye)*.01;
    // A fixed lens can remain at the launch site with the ship far away.
    // The solar direction is shared. Its elevation and occlusion are local.
    const bool DistantSite=Range<27000. && H<6000. &&
        (Eye.SizeSquared()>1.e12 || State->GetNumberField(TEXT("altitude"))>10000.);
    const FVector SubjectUp=DistantSite?Up:(-Center).GetSafeNormal();
    const double SolarAngle=FVector::DotProduct(SubjectUp,Sun);
    const double Day=FMath::SmoothStep(-.22,.15,SolarAngle);
    const double Air=FMath::Exp(-FMath::Max(0.,DistantSite?H:State->GetNumberField(TEXT("altitude")))/12000.);
    const double Local=DistantSite?0.:1.-FMath::SmoothStep(220.,1550.,Pad.Size()*.01);
    auto* Back=InStudy()?StudyBackground.Get():static_cast<UMaterialInterface*>(Planet.Get());
    if (Sky->GetMaterial(0)!=Back) Sky->SetMaterial(0,Back);
    Sky->SetVisibility(!bShowRig || InStudy());
    Sky->SetWorldLocation(Eye);
    Grove->SetWorldLocation(Pad);
    Grove->SetVisibility(!bShowRig && !InStudy() && Range<5100.);
    Ground->SetWorldLocation(Pad);
    Ground->SetVisibility(!bShowRig && !InStudy() && Range<27000.);
    // The directional work bank reaches the whole field. Leave a fraction
    // of the indirect return at night and release the mask in sunlight.
    SiteSurface->SetScalarParameterValue(TEXT("Spill"),Local*(1.-Day)*.85);
    auto Set=[this](const TCHAR* Key,FVector Value) {
        Planet->SetVectorParameterValue(Key,FLinearColor(Value.X,Value.Y,Value.Z));
    };
    Set(TEXT("Radial"),Up);
    Set(TEXT("Solar"),Sun);
    Set(TEXT("Observer"),FVector(H*.001,sitara::data::radius*.001,bLow?7.:16.));
    Set(TEXT("Geo"),FVector(sitara::data::latitude,sitara::data::longitude,
        FMath::Max(0.,FMath::Log2(FMath::Max(H,1.)/8000000.))));
    // UV runs east and south. The cloud deck moves in the core's ENU frame.
    const auto& Deck=State->GetArrayField(TEXT("cloudDeck"));
    const double Span=UE_TWO_PI*(sitara::data::radius+Deck[2]->AsNumber());
    Set(TEXT("Flow"),FVector(-Deck[0]->AsNumber()/(Span*FMath::Cos(sitara::data::latitude)),
                            2.*Deck[1]->AsNumber()/Span,1.));
    FVector Cell(0.);
    double Column=0.,Rain=0.;
    if (State->HasTypedField<EJson::Object>(TEXT("storm"))) {
        const auto Storm=State->GetObjectField(TEXT("storm"));
        const double Age=State->GetNumberField(TEXT("world"))-.05*FCString::Atod(*Storm->GetStringField(TEXT("onset")));
        const double Weight=FMath::SmoothStep(0.,6.,Age)*(1.-FMath::SmoothStep(8500.,13000.,Storm->GetNumberField(TEXT("distance"))));
        Cell=FVector(Storm->GetNumberField(TEXT("east"))*.001,Storm->GetNumberField(TEXT("north"))*.001,Weight);
        Column=Storm->GetNumberField(TEXT("overcast"));
        if (!InStudy() && !bShowRig && Range<27000.)
            Rain=Storm->GetNumberField(AtDesk()?TEXT("lensExtinction"):TEXT("extinction"));
    }
    Set(TEXT("Storm"),Cell);
    // Match the slanted sea-level column in web/src/coastal-air.ts.
    // The remote planet and the last terrain triangles share one veil.
    const double Shore=InStudy() || bShowRig ? 0. :
        (1.-FMath::SmoothStep(6400.,19500.,Range))*(1.-FMath::SmoothStep(2500.,8800.,H));
    const double Z=FMath::Max(0.,H)/980.;
    const double Mean=Z>1.e-5?(1.-FMath::Exp(-Z))/Z:1.;
    const double SunLevel=FMath::SmoothStep(-.16,.17,FVector::DotProduct(Up,Sun));
    const double Haze=(.000060+.000095*SunLevel+.000118*(1.-SunLevel)*Shore)*Mean*Shore;
    const auto NightColour=FLinearColor::FromSRGBColor(FColor(51,71,103));
    const auto DayColour=FLinearColor::FromSRGBColor(FColor(155,195,226));
    const auto Marine=FLinearColor::FromSRGBColor(FColor(167,183,191));
    const auto Tint=FMath::Lerp(FMath::Lerp(NightColour,DayColour,float(SunLevel)),
        Marine,float(.64*SunLevel*Shore))*float(1.-.61*Column);
    Set(TEXT("Airlight"),FVector(Tint.R,Tint.G,Tint.B));
    Set(TEXT("Coastal"),FVector(Haze*1000.,Shore*(.024+.29*SunLevel)*(1.-Column),0.));
    if (Rain+Haze>0.) {
        RainHaze->SetWorldLocation(Pad);
        RainHaze->SetStartDistance(Rain>0.?3200.f:6000.f);
        RainHaze->SetFogInscatteringColor(Tint);
    }
    // UE 5.9 converts density to 1/1000 cm. At zero slope the shader
    // integrates with ln(2) and then exp2. Match natural extinction / m.
    RainHaze->SetFogDensity(float(10.*(Rain+Haze)/(UE_LN2*UE_LN2)));
    const double Attenuation=1.-.57*Column;
    // Both end structures extend beyond the single Low cascade at
    // 115 m. Move its far limit only near the relevant site.
    const FQuat ServiceRail(FVector::UpVector,-State->GetNumberField(TEXT("railYaw")));
    const auto ToFacility=[&](const TCHAR* Name,double Up) {
        const auto* SitePivot=Pivots.Find(Name);
        return SitePivot?FVector::Distance(Eye,Pad+ServiceRail.RotateVector(*SitePivot)+FVector(0,0,Up))*.01:1.e6;
    };
    const double MobileRange=ToFacility(TEXT("FLP.MST"),3800.);
    LightStandards(Pad,ServiceRail,MobileRange,Sun.Z);
    if (bLow) {
        const float ShadowRange=FMath::Min(MobileRange,ToFacility(TEXT("FLP.PIF"),3300.))<170.?19200.f:11500.f;
        auto* Emitter=CastChecked<UDirectionalLightComponent>(Illumination[0]->GetLightComponent());
        if (Emitter->DynamicShadowDistanceMovableLight!=ShadowRange)
            Emitter->SetDynamicShadowDistanceMovableLight(ShadowRange);
    }
    auto Light=[this](int Index,FRotator Facing,FLinearColor Colour,float Intensity) {
        ADirectionalLight* Source=Illumination[Index];
        auto* Component=Source->GetLightComponent();
        Component->SetVisibility(Intensity>.001f);
        Component->SetIntensity(Intensity);
        Component->SetLightColor(Colour);
        Source->SetActorRotation(Facing);
    };
    const double Interior=LightBay(Eye,Pad);
    // SVAB diffuse allowance and the open-air ground return use the
    // projected solid angle of each hemisphere. Two directional sectors
    // left vertical objects black at some wheel and truss orientations.
    // This site is in a fixed ENU frame. The up axis is world Z.
    // The Second Pad directional flood approximation cannot illuminate
    // the separate service enclosure more than a kilometre away.
    const double Tower=AtYard()?si_pad_fill(Pad.Size()*.01):FMath::SmoothStep(205.,350.,MobileRange);
    const double Track=(InStudy() || bShowRig)?0.:1.-Tower;
    const double Reflected=double(SI_H_BOUNCE)/SI_H_LUX_PER_UNIT;
    if (Track>0. || bRailLit) {
        const double SkyStrength=Attenuation*(.28+Air*(.69+.83*Day)+.4);
        // Meter the exterior against the same diffuse reference used in
        // the hall. Use the actual aperture rather than a time-dependent
        // auto-exposure so that a seek produces the identical EV.
        auto& Meter=Camera->GetCameraComponent()->PostProcessSettings;
        if (!bRailLit) RailBias=Meter.AutoExposureBias;
        const double EV=FMath::Log2(FMath::Max(1.,SkyStrength/Reflected));
        Meter.bOverride_AutoExposureBias=Track>0.;
        // Retain the metered night exposure under the First Pad work
        // lamps. The hall and Second Pad use their own exposure paths.
        const double Night=AtYard()?0.:1.-FMath::SmoothStep(-.105,.035,Sun.Z);
        const double Correction=FMath::Lerp(Day*EV,1.16,Night);
        Meter.AutoExposureBias=RailBias-float(Track*(1.-Interior)*Correction);
        const float Energy=float(Track*FMath::Lerp(SkyStrength,Reflected,Interior));
        const auto Upper=FLinearColor::FromSRGBColor(FColor(188,217,255));
        const auto Lower=FLinearColor::FromSRGBColor(FColor(122,103,92));
        auto* Lighting=GetWorld()->GetParameterCollectionInstance(RailField);
        Lighting->SetVectorParameterValue(TEXT("UpperDiffuse"),
            Energy*FMath::Lerp(Upper,FLinearColor(1.f,.957f,.89f),float(Interior)));
        Lighting->SetVectorParameterValue(TEXT("LowerDiffuse"),
            Energy*FMath::Lerp(Lower,FLinearColor(.84f,.79f,.72f),float(Interior)));
        bRailLit=Track>0.;
    }
    // While the intact shroud covers both ports the cabin has no view
    // of the pad flood or the Sun. Low has no shadow map on the work bank.
    // Use only the fitted practicals and a short diffuse wall return.
    const bool Enclosed=bInCabin && (int32(State->GetNumberField(TEXT("attached")))&64) &&
        State->GetObjectField(TEXT("access"))->GetBoolField(TEXT("sealed"));
    if (Enclosed && !InStudy() && !AtDesk() && !bShowRig) {
        Light(0,FRotator::ZeroRotator,FLinearColor::Black,0.f);
        Light(1,FRotator::ZeroRotator,FLinearColor::Black,0.f);
        Light(2,FRotator(-46,-53,0),FLinearColor(.83f,.91f,1.f),.40f);
        Light(3,FRotator(18,136,0),FLinearColor(1.f,.92f,.79f),.24f);
        return;
    }
    if (Preparing() && !State->GetObjectField(TEXT("prep"))->HasField(TEXT("trip"))) {
        // The fitting room has no outdoor apertures. Low has no second
        // directional shadow map, so a pad flood also lit the opaque set.
        // Keep the ceiling lamps and a weak diffuse wall return on both tiers.
        Light(0,FRotator::ZeroRotator,FLinearColor::Black,0.f);
        Light(1,FRotator::ZeroRotator,FLinearColor::Black,0.f);
        Light(2,FRotator(-38,-56,0),FLinearColor(.8f,.9f,1.f),.55f);
        Light(3,FRotator(22,127,0),FLinearColor(.78f,.76f,.72f),.34f);
        return;
    }
    if (InStudy()) {
        Light(0,FRotator(-36,35,0),FLinearColor(1,.92f,.81f),2.65f);
        Light(1,FRotator(-18,216,0),FLinearColor(.64f,.81f,1),1.72f);
        Light(2,FRotator(27,-80,0),FLinearColor(.45f,.68f,.96f),1.42f);
        Light(3,(-Eye+FVector(0,0,2570)).Rotation(),FLinearColor(.85f,.92f,1),.85f);
        return;
    }
    if (bShowRig) {
        Light(0,FRotator(-28,35,0),FLinearColor(1,.84f,.69f),5.f);
        Light(1,FRotator(-45,216,0),FLinearColor(.48f,.66f,1),2.1f);
        Light(2,FRotator(18,-80,0),FLinearColor(.45f,.63f,.96f),1.8f);
        Light(3,FRotator::ZeroRotator,FLinearColor::Black,0);
        return;
    }
    const double Limb=sitara::data::radius/(sitara::data::radius+FMath::Max(0.,H));
    const bool Visible=DistantSite?SolarAngle>=-FMath::Sqrt(FMath::Max(0.,1.-Limb*Limb)):
                                   State->GetBoolField(TEXT("sunlit"));
    const double Redden=Air*(1.-Day);
    // Relative photographic exposure. Separate launch tower floods,
    // downward skylight and reflected earthshine from the direct beam.
    const double SubjectHeight=State->GetNumberField(TEXT("altitude"));
    const double Curved=DistantSite?0.:FMath::SmoothStep(14000.,25000.,SubjectHeight);
    FLinearColor Transmission=Visible?FLinearColor::White:FLinearColor::Black;
    if (Curved>0.) {
        const auto Beam=sitara::solarBeam(sitara::data::radius,SubjectHeight,SolarAngle,
                                          State->GetNumberField(TEXT("sunAU")));
        Transmission=FMath::Lerp(Transmission,FLinearColor(Beam[0],Beam[1],Beam[2]),float(Curved));
    }
    const float Strength=Transmission.R;
    const FLinearColor DirectTint=FLinearColor(1,.955-.4*Redden,.89-.62*Redden)*Transmission;
    Light(0,(-Sun).Rotation(),Strength>0.f?DirectTint/Strength:FLinearColor::Black,
          5.2f*Strength*FMath::Exp(-3.2*Column));
    Light(1,FRotator(-19,38,0),FLinearColor(1,.734,.494),Local*Tower*(3.42-1.7*Day));
    // Two broad sectors of sky and ground reflection. At dawn the
    // direct solar lamp is still off. Weight the indirect pair toward
    // the bright horizon as exposure adapts outside the floodlit pad.
    const double Dusk=si_twilight(SolarAngle)*Air*(1.-Local);
    const FVector EastSky=(Sun-SubjectUp*SolarAngle).GetSafeNormal();
    const FVector Cross=FVector::CrossProduct(SubjectUp,EastSky);
    const auto Dome=FMath::Lerp(SubjectUp+FVector(.49,.62,0),
        SubjectUp*.61+EastSky*.65+Cross*.79,FMath::Min(1.,1.6*Dusk));
    const auto Bounce=FMath::Lerp(-SubjectUp-FVector(.14,.34,0),
        -SubjectUp*.33-EastSky*.89+Cross*.48,FMath::Min(1.,1.6*Dusk));
    // Normalise the overlap of both broad sectors near the horizon.
    const double Response=Attenuation*(1.-.655*FMath::Min(1.,1.6*Dusk));
    // Replace blue sky fill with light scattered by the cream interior.
    const auto Fill=[&](FLinearColor SkyTint,FLinearColor Wall) {
        return SkyTint*(1.f-float(Interior))+Wall*float(Interior);
    };
    Light(2,(-Dome).Rotation(),Fill(FLinearColor(.43,.63,1.),FLinearColor(1.,.957,.89)),
          (1.-Track)*FMath::Lerp(Response*(.16+Air*(.55+1.35*Day)+.88*Dusk),Reflected,Interior));
    Light(3,(-Bounce).Rotation(),Fill(FLinearColor(.54,.71,1.),FLinearColor(.84,.79,.72)),
          (1.-Track)*FMath::Lerp(Response*(.16+.30*Local+Day*.81+.61*Dusk),Reflected*.51,Interior));
}

namespace {
constexpr const TCHAR* FirstStations[]={TEXT("P9"),TEXT("P10"),TEXT("C60"),TEXT("M2"),TEXT("M1"),TEXT("M14"),
    TEXT("U38"),TEXT("U23"),TEXT("U24"),TEXT("N25"),TEXT("N19"),TEXT("U38")};
static_assert(UE_ARRAY_COUNT(FirstStations)==ASitaraMode::VisitCount+5);
}

bool ASitaraMode::HasFirstLenses() const
{
    if (!Pivots.Contains(TEXT("FLP.Light")) || !StandardGlass ||
        !Sockets.Contains(TEXT("FLP.Light.Aim"))) return false;
    for (int I=1;I<=3;++I)
        if (!Sockets.Contains(FString::Printf(TEXT("FLP.Light.Bank%d"),I))) return false;
    if (!Pivots.Contains(TEXT("FLP.Rail")) || !Sockets.Contains(TEXT("FLP.MST.Park")) ||
        !Pivots.Contains(TEXT("FLP.Fixed")) || !Pivots.Contains(TEXT("FLP.Mobile")) ||
        !Pivots.Contains(TEXT("FLP.Trench"))) return false;
    for (const TCHAR* Station:FirstStations) {
        const FString Key=FString(TEXT("FLP.Rail."))+Station;
        for (const TCHAR* Point:{TEXT("Eye"),TEXT("Look"),TEXT("Up"),TEXT("Edge")})
            if (!Sockets.Contains(Key+Point)) return false;
    }
    return true;
}

// The same four socket translations define this lens in both clients.
// Rotate the authored points once. The regional terrain remains north-up.
void ASitaraMode::FirstLens(int Index,const FVector& Pad,FVector& Eye,
    FVector& Aim,FVector& Horizon,double& Fov) const
{
    const FQuat Rail(FVector::UpVector,-State->GetNumberField(TEXT("railYaw")));
    const FString Key=FString(TEXT("FLP.Rail."))+FirstStations[Index];
    const FVector Base=Pivots.FindChecked(TEXT("FLP.Rail"));
    const auto Point=[&](const TCHAR* Part) {
        return Pad+Rail.RotateVector(Base+Sockets.FindChecked(Key+Part));
    };
    Eye=Point(TEXT("Eye"));
    Aim=Point(TEXT("Look"));
    Horizon=(Point(TEXT("Up"))-Eye).GetSafeNormal();
    Fov=2.*FMath::RadiansToDegrees(FMath::Atan2(
        FVector::Distance(Point(TEXT("Edge")),Aim),FVector::Distance(Eye,Aim)));
}

// Repeatable photometric and geographical review views. Only the camera is
// positioned for a comparison. The real flight state and solar clock run on.
void ASitaraMode::SurveyCamera(int Index,const FVector& Center,const FVector& Sun,
    const FVector& Pad,FVector& Eye,FVector& Aim,FVector& Horizon,double& Fov)
{
    Horizon=FVector::UpVector;
    if (Index>=19) {
        FirstLens(FMath::Clamp(Index-19,0,int(UE_ARRAY_COUNT(FirstStations))-1),Pad,Eye,Aim,Horizon,Fov);
        return;
    }
    if (Index>=9) {
        // G34 P20, P21 and G15 m625. See tools/pad_survey.py. Same
        // optical centre and horizontal field with a 16:9 vertical crop.
        struct FSiteLens { FVector Eye,Look,Up; double Angle; };
        const FSiteLens Lenses[]={
            {FVector(-189.44721,188.92173,95.61515),FVector(0.69161173,-0.70535435,-0.15539774),FVector(0.10701569,-0.11270389,0.98784891),68.513453},
            {FVector(-116.2936,116.79235,16.16413),FVector(0.70601784,-0.70712158,-0.03895995),FVector(0.02889035,-0.02620935,0.99923892),60.344796},
            {FVector(-130.00152,118.43332,-3.87508),FVector(0.70504407,-0.60866696,0.36391949),FVector(-0.2709978,0.2429775,0.93140868),71.282158},
            // R12 registration, gate, changeover and integration floor.
            {FVector(16.0365452,-92.4865408,45.9347689),FVector(-0.8542355,-0.5113849,-0.0936333),FVector(-0.0848475,-0.0405538,0.9955683),31.514701},
            {FVector(-1061.4412112,-308.7452202,27.975),FVector(0.6385393,-0.7688477,0.0337751),FVector(0,0,1),67},
            {FVector(-1658.9220704,-242.8992172,139),FVector(0.9018378,-0.2966375,-0.3141573),FVector(0,0,1),61},
            {FVector(-945.8950744,-433.1401167,-6.025),FVector(0.6021751,-0.4823578,0.636173),FVector(0,0,1),88}
        };
        const auto& Lens=Lenses[Index>=15?Index-12:(Index-9)%3];
        Eye=Pad+Lens.Eye*100.;
        Aim=Eye+Lens.Look*10000.;
        Horizon=Lens.Up;
        Fov=Lens.Angle;
    } else if (Index==0) {
        Eye=Pad+FVector(0,3600,1100);
        Aim=Eye+FVector(-35,100,0);
        Fov=75;
    } else if (Index==1) {
        Eye=Pad+FVector(-13200,2560,-310);
        Aim=Pad+FVector(0,0,2550);
        Fov=52;
    } else if (Index==2 || Index==6) {
        Aim=Pad+FVector(72467,24876,-800);
        Eye=Aim+FVector(0,0,248000);
        Horizon=FVector::ForwardVector;
        Fov=68;
    } else if (Index==3 || Index==7) {
        Aim=Pad+FVector(100000,-540000,-1400);
        Eye=Aim+FVector(0,0,2650000);
        Horizon=FVector::ForwardVector;
        Fov=72;
    } else if (Index==4) {
        // Match an ISS photograph's 170 mm focal length on a 36 mm sensor.
        // The actual sub-spacecraft point of that photograph is not assumed.
        const double R=sitara::data::radius;
        const double Dip=FMath::Acos(R/(R+400000.))-FMath::DegreesToRadians(.25);
        Horizon=(FVector::UpVector-Sun*Sun.Z).GetSafeNormal()*FMath::Cos(Dip)-Sun*FMath::Sin(Dip);
        Eye=Center+Horizon*((R+400000.)*100.);
        Aim=Eye+Sun*100000.;
        Fov=2.*FMath::RadiansToDegrees(FMath::Atan(18./170.));
    } else {
        Eye=Center+FVector(0,0,1900000000.);
        Aim=Center;
        Horizon=FVector::ForwardVector;
        Fov=76;
    }
}
