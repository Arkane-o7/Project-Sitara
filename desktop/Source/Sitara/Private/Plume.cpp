#include "SitaraMode.h"
#include "GroundVent.h"
#include "Camera/CameraActor.h"
#include "Components/PointLightComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/GameViewportClient.h"
#include "Materials/MaterialInterface.h"
#include "ProceduralMeshComponent.h"
#include "UnrealClient.h"
#include "sitara/plume.h"
#include "sitara/api.h"

struct FSitaraPlume
{
    si_plume* Particles=si_plume_new();
    FVector Outlets[12]{}, Jets[12]{};
    FVector ServiceJets[16]{};
    FVector EscapeBells[13]{}, EscapeAxes[13]{};
    ~FSitaraPlume(){si_plume_free(Particles);}
    TArray<FVector> V;
    TArray<FVector2D> UV,Weight;
    TArray<FColor> Ink;
    TArray<int32> Triangles;
    int32 LastCount=0;
    void Submit(UProceduralMeshComponent* Mesh,int32 Count) {
        const int32 Size=Count<=128?128:Count<=512?512:Count<=1024?1024:SI_FX_LIMIT;
        const bool Grow=V.Num()!=Size*4;
        if (Grow) {
            V.SetNumZeroed(Size*4);
            Ink.SetNumZeroed(Size*4);
            UV.SetNumZeroed(Size*4);
            Weight.SetNumZeroed(Size*4);
            Triangles.Reset(Size*6);
            for (int32 I=0;I<Size*4;I+=4) Triangles.Append({I,I+1,I+2,I+2,I+3,I});
        }
        const float* Src=si_plume_vertices(Particles);
        for (int32 I=0;I<Count*4;++I,Src+=SI_FX_STRIDE) {
            V[I]=FVector(Src[1],Src[0],Src[2])*100.;
            UV[I]=FVector2D(Src[3],Src[4]);
            const float M=FMath::Max(.01f,FMath::Max3(Src[5],Src[6],Src[7]));
            Ink[I]=FLinearColor(Src[5]/M,Src[6]/M,Src[7]/M).ToFColor(false);
            Weight[I]=FVector2D(M,Src[8]);
        }
        for(int32 I=Count*4;I<FMath::Min(LastCount,Size)*4;++I) {
            V[I]=FVector::ZeroVector;Weight[I]=FVector2D::ZeroVector;
        }
        LastCount=Count;
        if (Grow) Mesh->CreateMeshSection(0,V,Triangles,{},UV,Weight,{},{},Ink,{},false);
        else Mesh->UpdateMeshSection(0,V,{},UV,Weight,{},{},Ink,{});
    }
};

bool ASitaraMode::LoadPlume()
{
    UMaterialInterface* Material=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Plume.M_Plume"));
    if(!Material)return false;
    Material->EnsureIsComplete();
    Plume=MakeShared<FSitaraPlume>();
    if(!Plume->Particles)return false;
    Vapour=NewObject<UProceduralMeshComponent>(Display);
    Vapour->SetMobility(EComponentMobility::Movable);
    Vapour->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Vapour->SetCastShadow(false);
    Vapour->SetMaterial(0,Material);
    Vapour->RegisterComponent();
    ExhaustLight=NewObject<UPointLightComponent>(Display);
    ExhaustLight->SetMobility(EComponentMobility::Movable);
    ExhaustLight->SetIntensityUnits(ELightUnits::Candelas);
    ExhaustLight->SetAttenuationRadius(9600.f);
    ExhaustLight->SetLightColor(FLinearColor(1.f,.322f,.077f));
    ExhaustLight->SetCastShadows(false);
    ExhaustLight->SetVisibility(false);
    ExhaustLight->RegisterComponent();
    for(int I=0;I<4;++I) {
        auto* Jet=NewObject<UPointLightComponent>(Display);
        Jet->SetMobility(EComponentMobility::Movable);
        Jet->SetIntensityUnits(ELightUnits::Candelas);
        Jet->SetAttenuationRadius(620.f);
        Jet->SetLightColor(FLinearColor(1.f,.391f,.097f));
        Jet->SetCastShadows(false);
        Jet->SetVisibility(false);
        Jet->RegisterComponent();
        EjectionLights.Add(Jet);
    }
    for(const TCHAR* Socket:{TEXT("CY.vent"),TEXT("SERVICE.spray0"),TEXT("SERVICE.spray1"),
        TEXT("MOUNT.spray2"),TEXT("MOUNT.spray3"),TEXT("SERVICE.ductW"),TEXT("SERVICE.ductE"),
        TEXT("HS.1.nozzle"),TEXT("HS.2.nozzle"),TEXT("LC.nozzle1"),TEXT("LC.nozzle2"),
        TEXT("CY.nozzle"),TEXT("SM.nozzle1"),TEXT("SM.nozzle2"),TEXT("SM.nozzle3"),
        TEXT("SM.nozzle4"),TEXT("SM.nozzle5")})if(!Sockets.Contains(Socket))return false;
    for(int I=0;I<16;++I) {
        const FVector* Tip=Sockets.Find(FString::Printf(TEXT("SM.jet%d"),I+1));
        if(!Tip)return false;
        Plume->ServiceJets[I]=*Tip;
    }
    for(int I=0;I<12;++I) {
        const FVector* Outlet=Sockets.Find(FString::Printf(TEXT("HS.%d.eject%d"),I/6+1,I%6));
        const FVector* End=Sockets.Find(FString::Printf(TEXT("HS.%d.stream%d"),I/6+1,I%6));
        if(!Outlet || !End || FMath::Abs((*End-*Outlet).Size()-100.)>.01)return false;
        Plume->Outlets[I]=*Outlet;
        Plume->Jets[I]=(*End-*Outlet).GetSafeNormal();
    }
    const TCHAR* Motors[]={TEXT("hem"),TEXT("lem"),TEXT("cjm")};
    for (int I=0;I<13;++I) {
        const FString Key=I==12?FString(TEXT("ES.pitch")):FString::Printf(TEXT("ES.%s%d"),Motors[I/4],I%4);
        const FVector* Bell=Sockets.Find(Key);
        const FVector* Tip=Sockets.Find(Key+TEXT("Axis"));
        if(!Bell || !Tip || FMath::Abs((*Tip-*Bell).Size()-100.)>.01)return false;
        Plume->EscapeBells[I]=*Bell;
        Plume->EscapeAxes[I]=(*Tip-*Bell).GetSafeNormal();
    }
    return true;
}

void ASitaraMode::UpdatePlume(const FVector& Eye,const FVector& Pad,const FQuat& Attitude)
{
    if(!Plume)return;
    if(bShowRig || Study || Globe || (bInCabin && !AtDesk())) {
        Vapour->SetVisibility(false);
        ExhaustLight->SetVisibility(false);
        for(auto& Jet:EjectionLights) Jet->SetVisibility(false);
        return;
    }
    si_plume* FX=Plume->Particles;
    double* P=si_plume_input(FX);
    auto Put=[P](int I,FVector A){P[I]=A.Y;P[I+1]=A.X;P[I+2]=A.Z;};
    Put(SI_FX_RIGHT,Camera->GetActorRightVector());
    Put(SI_FX_UP,Camera->GetActorUpVector());
    Put(SI_FX_PAD,(Pad-Eye)*.01);
    Put(SI_FX_AXIS,Attitude.RotateVector(-FVector::UpVector));
    const auto& Wind=State->GetArrayField(TEXT("padWind"));
    for(int I=0;I<3;++I)P[SI_FX_WIND+I]=Wind[I]->AsNumber();
    const FQuat Rail(FVector::UpVector,-State->GetNumberField(TEXT("railYaw")));
    Put(SI_FX_VENT,(Pad+Rail.RotateVector(Pivots[TEXT("CY")]+Sockets[TEXT("CY.vent")])-Eye)*.01);
    static const TCHAR* Fixtures[]={TEXT("SERVICE.spray0"),TEXT("SERVICE.spray1"),TEXT("MOUNT.spray2"),
        TEXT("MOUNT.spray3"),TEXT("SERVICE.ductW"),TEXT("SERVICE.ductE")};
    for(int I=0;I<6;++I) Put(SI_FX_BANK+I*3,(Pad+Rail.RotateVector(Sockets[Fixtures[I]])-Eye)*.01);
    static const TCHAR* Owners[]={TEXT("HS.1"),TEXT("HS.2"),TEXT("LC"),TEXT("LC"),TEXT("CY"),
        TEXT("SM"),TEXT("SM"),TEXT("SM"),TEXT("SM"),TEXT("SM")};
    static const TCHAR* Nozzles[]={TEXT("HS.1.nozzle"),TEXT("HS.2.nozzle"),TEXT("LC.nozzle1"),
        TEXT("LC.nozzle2"),TEXT("CY.nozzle"),TEXT("SM.nozzle1"),TEXT("SM.nozzle2"),
        TEXT("SM.nozzle3"),TEXT("SM.nozzle4"),TEXT("SM.nozzle5")};
    FVector Source=FVector::ZeroVector;
    for (int I=0;I<10;++I) {
        const FVector Outlet=Meshes[Owners[I]]->GetComponentTransform().TransformPosition(Sockets[Nozzles[I]]);
        Put(SI_FX_NOZZLE+I*3,(Outlet-Eye)*.01);
        if(I<2)Source+=Outlet*.5;
    }
    const auto& Parts=State->GetArrayField(TEXT("parts"));
    for(int I=0;I<5;++I) P[SI_FX_FLOW+I]=Parts[I]->AsObject()->GetNumberField(TEXT("flow"));
    // Crew capsule jets draw from a different tank after separation.
    FMemory::Memzero(P+SI_FX_RCS_TORQUE,sizeof(double)*(SI_FX_INPUT-SI_FX_RCS_TORQUE));
    if(Parts[4]->AsObject()->GetBoolField(TEXT("attached"))) {
        const auto Steering=State->GetObjectField(TEXT("steering"));
        const double Active=Steering->GetNumberField(TEXT("jets"));
        if(Active>0.) {
            const auto& Torque=Steering->GetArrayField(TEXT("torque"));
            for(int I=0;I<3;++I)P[SI_FX_RCS_TORQUE+I]=Torque[I]->AsNumber();
            P[SI_FX_RCS_COUNT]=Active;
            P[SI_FX_RCS_FLOW]=Steering->GetNumberField(TEXT("flow"));
            const FTransform& Service=Meshes[TEXT("SM")]->GetComponentTransform();
            for(int I=0;I<16;++I)
                Put(SI_FX_RCS_EXIT+3*I,(Service.TransformPosition(Plume->ServiceJets[I])-Eye)*.01);
        }
    }
    for (int I=0;I<2;++I) {
        const auto& Part=Parts[I]->AsObject();
        const FTransform& Body=Meshes[Owners[I]]->GetComponentTransform();
        const double Nose=Part->GetNumberField(TEXT("noseFlow"));
        const double Base=Part->GetNumberField(TEXT("baseFlow"));
        for(int J=0;J<6;++J) {
            const int K=I*6+J;
            const int Slot=SI_FX_EJECT+K*7;
            P[Slot+6]=J<3?Nose:Base;
            if (K%3==1) {
                auto& Light=EjectionLights[K/3];
                Light->SetVisibility(P[Slot+6]>0.);
                if (P[Slot+6]>0.) {
                    Light->SetAttenuationRadius(620.f);
                    Light->SetWorldLocation(Body.TransformPosition(Plume->Outlets[K]+Plume->Jets[K]*52.));
                    Light->SetIntensity(float(P[Slot+6]*.51));
                }
            }
            if (P[Slot+6]<=0.) continue;
            Put(Slot,(Body.TransformPosition(Plume->Outlets[K])-Eye)*.01);
            Put(Slot+3,Body.TransformVectorNoScale(Plume->Jets[K]));
        }
    }
    bool Held=false;
    Parts[0]->AsObject()->TryGetBoolField(TEXT("restrained"),Held);
    P[SI_FX_RESTRAINED]=Held?1.:0.;
    const auto Motor=State->HasTypedField<EJson::Object>(TEXT("escape"))?
        State->GetObjectField(TEXT("escape")):TSharedPtr<FJsonObject>();
    const double Loads[]={Motor?Motor->GetNumberField(TEXT("highEachN")):0.,
                          Motor?Motor->GetNumberField(TEXT("lowN")):0.,
                          Parts[6]->AsObject()->GetNumberField(TEXT("jettisonN")),
                          Motor?Motor->GetNumberField(TEXT("pitchN")):0.};
    const auto& Tower=Meshes[TEXT("ES")]->GetComponentTransform();
    int Burning=0;
    for(int I=0;I<13;++I) {
        const int Slot=SI_FX_ESCAPE+7*I;
        P[Slot+6]=Loads[I/4];
        if(P[Slot+6]<=0.)continue;
        Burning++;
        Put(Slot,(Tower.TransformPosition(Plume->EscapeBells[I])-Eye)*.01);
        Put(Slot+3,Tower.TransformVectorNoScale(Plume->EscapeAxes[I]));
    }
    P[SI_FX_SAMPLES]=0;
    P[SI_FX_VENT_AGE]=SitaraGround::Vent(State,P+SI_FX_VENT_TRAIL);
    if(Held && Motor) {
        const auto& Path=Motor->GetArrayField(TEXT("trail"));
        if(Path.Num()%SI_FX_STEP || Path.Num()>SI_FX_VENT_AGE-SI_FX_PATH) {
            UE_LOG(LogTemp,Error,TEXT("SITARA invalid escape plume history"));
            return;
        }
        P[SI_FX_SAMPLES]=Path.Num()/SI_FX_STEP;
        for(int I=0;I<Path.Num();++I)P[SI_FX_PATH+I]=Path[I]->AsNumber();
    }
    const double Age=State->HasTypedField<EJson::Null>(TEXT("releaseTick"))?-1.:State->GetNumberField(TEXT("met"));
    const int N=si_plume_render(FX,State->GetNumberField(TEXT("world")),Age,State->GetNumberField(TEXT("pressure")),
        uint32(State->GetNumberField(TEXT("seed"))),uint32(State->GetNumberField(TEXT("firing"))),bLow);
    if (N<0) UE_LOG(LogTemp,Error,TEXT("SITARA invalid plume frame"));
    Vapour->SetVisibility(N>0);
    if(N>0) {
        Vapour->SetWorldLocation(Eye);
        if(si_plume_changed(FX))Plume->Submit(Vapour,N);
    }
    const double* LightData=si_plume_spill(FX);
    int ActiveLights=0;
    for(int I=0;I<4;++I) {
        const auto* Glow=LightData+I*4;
        if(Glow[3]<=0.)continue;
        auto& Light=EjectionLights[I];
        Light->SetWorldLocation(Eye+FVector(Glow[1],Glow[0],Glow[2])*100.);
        Light->SetIntensity(float(Glow[3]));
        Light->SetAttenuationRadius(2100.f);
        Light->SetVisibility(true);
        ActiveLights++;
    }
    if(bEscapeProof) UE_LOG(LogTemp,Display,TEXT("SITARA escapedJets=%lld live=%d lights=%d"),
        static_cast<long long>(si_tick(Session)),Burning,ActiveLights);
    const double Intensity=si_plume_lamp(FX);
    ExhaustLight->SetVisibility(Intensity>0);
    if(Intensity>0) {
        ExhaustLight->SetWorldLocation(Source+FVector(0,-130,-103));
        ExhaustLight->SetIntensity(float(Intensity));
    }
    if(bLaunchProof || bTrackProof || bEscapeProof) UE_LOG(LogTemp,Display,TEXT("SITARA effects=%lld cards=%d bins=%d,%d,%d,%d,%d,%d,%d light=%.4f attitude=%d"),
        static_cast<long long>(si_tick(Session)),N,si_plume_count(FX,0),si_plume_count(FX,1),si_plume_count(FX,2),
        si_plume_count(FX,3),si_plume_count(FX,4),si_plume_count(FX,5),si_plume_count(FX,6),Intensity,si_plume_count(FX,SI_RCS));
}

void ASitaraMode::LaunchProof()
{
    constexpr int64 Ticks[]={200,600,930,1190,1200,1203,1212,1223,1231,1243,1262,1283,1312,1360,1480,2000,3660,4080,8240,70000};
    constexpr int Views[]={4,4,4,2,2,6,6,6,6,2,0,2,1,0,0,0,0,0,0,0};
    static_assert(UE_ARRAY_COUNT(Ticks)==UE_ARRAY_COUNT(Views));
    const int Frames=22, Index=ProbeFrame/Frames, Step=ProbeFrame%Frames;
    if(Index>=UE_ARRAY_COUNT(Ticks)){
        UE_LOG(LogTemp,Display,TEXT("SITARA launch proof complete"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    if(Step==0){
        bShowHud=false;
        if(Index==0) {Issue(SI_BOARD); Issue(SI_READY); Issue(SI_COUNT);}
        View=Views[Index];
        si_advance(Session,Ticks[Index],0);
        Sync(); Present();
    }
    if(Step==Frames-7){
        const FString File=FPaths::ProjectSavedDir()/TEXT("Screenshots")/FString::Printf(TEXT("launch-%02d.png"),Index);
        IFileManager::Get().MakeDirectory(*FPaths::GetPath(File),true);
        FScreenshotRequest::RequestScreenshot(File,false,false);
    }
    ++ProbeFrame;
}
