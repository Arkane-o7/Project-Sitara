#include "SitaraMode.h"
#include "Dom/JsonObject.h"
#include "Materials/MaterialInterface.h"
#include "ProceduralMeshComponent.h"
#include "sitara/entry_light.h"

struct FSitaraEntryLight {
    si_entry_light* Scene=nullptr;
    ~FSitaraEntryLight(){si_entry_light_free(Scene);}
    TArray<FVector> Position;
    TArray<FColor> Ink;
    TArray<FVector2D> Pattern,Weight,Contrast;
    TArray<int32> Index;
    FVector LocalEye=FVector::ZeroVector,Wind=FVector::ZeroVector;
    double Time=-1.,Heat=0.,Kelvin=0.;
    int32 Visible=0;

    void Submit(UProceduralMeshComponent* Surface) {
        const bool Resize=Position.Num()!=Visible;
        if(Resize) {
            Position.SetNumUninitialized(Visible);
            Ink.SetNumUninitialized(Visible);
            Pattern.SetNumUninitialized(Visible);
            Weight.SetNumUninitialized(Visible);
            Contrast.SetNumUninitialized(Visible);
            Index.SetNumUninitialized(si_entry_light_count(Scene));
            FMemory::Memcpy(Index.GetData(),si_entry_light_indices(Scene),Index.Num()*sizeof(int32));
        }
        const float* V=si_entry_light_vertices(Scene);
        for(int32 I=0;I<Visible;I++,V+=SI_ENTRY_VERTEX) {
            Position[I]=FVector(V[1],V[0],V[2])*100.;
            // Store hue in the vertex colour and gain in a float channel.
            // Use RGB radiance before interpolation wherever possible.
            const float M=FMath::Max(.001f,FMath::Max3(V[3],V[4],V[5]));
            Ink[I]=FLinearColor(V[3]/M,V[4]/M,V[5]/M).ToFColor(false);
            Pattern[I]=FVector2D(V[7],V[8]);
            Weight[I]=FVector2D(M,V[6]);
            Contrast[I]=FVector2D(V[9],0.);
        }
        if(Resize) Surface->CreateMeshSection(0,Position,Index,{},Pattern,Weight,Contrast,{},Ink,{},false);
        else Surface->UpdateMeshSection(0,Position,{},Pattern,Weight,Contrast,{},Ink,{});
    }
};

bool ASitaraMode::LoadEntryLight() {
    auto* Material=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_EntryLight.M_EntryLight"));
    if(!Material || si_entry_light_stride()!=SI_ENTRY_VERTEX) return false;
    Material->EnsureIsComplete();
    EntryLight=MakeShared<FSitaraEntryLight>();
    EntryGlow=NewObject<UProceduralMeshComponent>(Display);
    EntryGlow->SetMobility(EComponentMobility::Movable);
    EntryGlow->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    EntryGlow->SetCastShadow(false);
    EntryGlow->SetMaterial(0,Material);
    EntryGlow->SetVisibility(false);
    EntryGlow->RegisterComponent();
    return true;
}

void ASitaraMode::UpdateEntryLight(const FVector& Eye,const FVector& BodyWind) {
    if(!EntryLight)return;
    auto& F=*EntryLight;
    const auto Data=State->GetObjectField(TEXT("entry"));
    const double Heat=Data->GetNumberField(TEXT("heatWm2"));
    const double Kelvin=Data->GetNumberField(TEXT("skinK"));
    if((Heat<=0. && Kelvin<=800.) || bShowRig || Study || Globe || Title || AtDesk()) {
        F.Visible=0;
        F.Time=-1.;
        EntryGlow->SetVisibility(false);
        return;
    }
    if(!F.Scene) F.Scene=si_entry_light_new(bLow);
    if(!F.Scene) {
        UE_LOG(LogTemp,Error,TEXT("SITARA could not allocate the entry layer"));
        return;
    }
    const auto Transform=Meshes[TEXT("CM")]->GetComponentTransform();
    EntryGlow->SetWorldTransform(Transform);
    const FVector Local=Transform.InverseTransformPosition(Eye)*.01;
    const double Time=State->GetNumberField(TEXT("world"));
    if(Time==F.Time && Heat==F.Heat && Kelvin==F.Kelvin &&
        F.LocalEye==Local && F.Wind==BodyWind) return;
    F.LocalEye=Local;
    F.Wind=BodyWind;
    F.Time=Time;
    F.Heat=Heat;
    F.Kelvin=Kelvin;
    // The eye is in UE's north/east/up order. BodyWind has already
    // been rotated directly from inertial to simulation body axes.
    F.Visible=si_entry_light_draw(F.Scene,Time,Heat,Kelvin,BodyWind.X,BodyWind.Y,BodyWind.Z,
                                  Local.Y,Local.X,Local.Z);
    if(F.Visible) F.Submit(EntryGlow);
    EntryGlow->SetVisibility(F.Visible>0);
}

void ASitaraMode::DescribeEntryLight(const TSharedPtr<FJsonObject>& Out) const {
    const auto& F=*EntryLight;
    Out->SetNumberField(TEXT("vertices"),F.Visible);
    Out->SetBoolField(TEXT("visible"),EntryGlow->IsVisible());
    Out->SetNumberField(TEXT("gas"),F.Visible?si_entry_light_gas(F.Scene):0.);
    Out->SetNumberField(TEXT("skin"),F.Visible?si_entry_light_skin(F.Scene):0.);
}
