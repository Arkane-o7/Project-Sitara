#include "SitaraMode.h"
#include "ProceduralMeshComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/MemoryReader.h"

namespace
{
FString ReadLabel(FMemoryReader& Input)
{
    uint16 Size = 0;
    Input << Size;
    if (Size > 96 || Size == 0 || Input.TotalSize()-Input.Tell() < Size)
    {
        Input.SetError();
        return {};
    }
    ANSICHAR Text[97] = {};
    Input.Serialize(Text,Size);
    return FString(UTF8_TO_TCHAR(Text));
}

FVector ReadVector(FMemoryReader& Input)
{
    float X=0, Y=0, Z=0;
    Input << X << Y << Z;
    return FVector(X,Y,Z);
}
}

bool ASitaraMode::LoadPack(const FString& Pack)
{
    TArray<uint8> Raw;
    FString Path = FPaths::ProjectContentDir()/TEXT("FlightData")/(Pack+TEXT(".strm"));
    if (!FFileHelper::LoadFileToArray(Raw,*Path)) return false;
    FMemoryReader Input(Raw,true);
    uint32 Magic=0, Version=0, Groups=0, Count=0;
    Input << Magic << Version << Groups << Count;
    const uint32 StreamVersion=Pack.StartsWith(TEXT("pad")) ? 4 : Pack.StartsWith(TEXT("recovery")) ? 3 : 2;
    if (Magic!=0x4D525453u || Version!=StreamVersion || !Groups || Groups>1024 || Count>2048) return false;
    for (uint32 I=0;I<Count;++I)
    {
        const FString Key=ReadLabel(Input);
        const FVector Location=ReadVector(Input);
        if (Input.IsError() || Key.IsEmpty() || Sockets.Contains(Key) || Location.ContainsNaN()) return false;
        Sockets.Add(Key,Location);
    }
    UMaterialInterface* Base=LoadObject<UMaterialInterface>(nullptr,
        TEXT("/Game/SitaraGenerated/M_Hardware.M_Hardware"));
    if (!Base) return false;
    Base->EnsureIsComplete();
    UMaterialInterface* Visor=nullptr;
    UMaterialInterface* Glazing=nullptr;
    const auto ClearSurface=[&](UObject* Owner,FLinearColor Color,float Loss) {
        if (!Glazing) {
            Glazing=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_LiftGlass.M_LiftGlass"));
            if (!Glazing) return static_cast<UMaterialInstanceDynamic*>(nullptr);
            Glazing->EnsureIsComplete();
        }
        auto* Pane=UMaterialInstanceDynamic::Create(Glazing,Owner);
        Pane->SetVectorParameterValue(TEXT("Tint"),Color);
        Pane->SetScalarParameterValue(TEXT("TransmissionLoss"),Loss);
        return Pane;
    };
    UMaterialInterface* Cloth=nullptr;
    if (Version==3) {
        Cloth=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Fabric.M_Fabric"));
        if (!Cloth) return false;
        Cloth->EnsureIsComplete();
    }
    int32 Total=0;
    for (uint32 Section=0;Section<Groups;++Section)
    {
        const FString Id=ReadLabel(Input);
        const FString Surface=ReadLabel(Input);
        const FString Finish=ReadLabel(Input);
        if (Input.IsError() || Id.IsEmpty() || Surface.IsEmpty() || Finish.IsEmpty()) return false;
        const FVector Pivot=ReadVector(Input);
        FLinearColor Tint;
        float Roughness=0, Metallic=0;
        uint32 V=0, I=0;
        Input << Tint.R << Tint.G << Tint.B << Tint.A << Roughness << Metallic << V << I;
        FLinearColor Radiance=FLinearColor::Black;
        if (Version==4) {
            Input << Radiance.R << Radiance.G << Radiance.B;
            for (float IntensityComponent:{Radiance.R,Radiance.G,Radiance.B})
                if (!FMath::IsFinite(IntensityComponent) || IntensityComponent<0.f) return false;
        }
        if (V>1000000 || I>6000000 || I%3 || !V || !I ||
            Input.TotalSize()-Input.Tell() < static_cast<int64>(V)*24+I*4) return false;
        TArray<FVector> Points, Normals;
        TArray<int32> Indices;
        Points.Reserve(V);
        Normals.Reserve(V);
        for (uint32 Index=0;Index<V;++Index)
        {
            Points.Add(ReadVector(Input));
            Normals.Add(ReadVector(Input));
        }
        TArray<FColor> Colors;
        if (Version==3) {
            uint8 Baked=0;
            Input << Baked;
            if (Input.IsError() || Baked>1 || Input.TotalSize()-Input.Tell()<static_cast<int64>(Baked)*V+I*4) return false;
            if (Baked) {
                Colors.Reserve(V);
                for (uint32 Index=0;Index<V;++Index) {
                    uint8 Shade=0;
                    Input << Shade;
                    auto Color=Tint*(Shade/255.f);
                    Color.A=1.f;
                    Colors.Add(Color.ToFColor(false));
                }
            }
        }
        Indices.Reserve(I);
        for (uint32 Index=0;Index<I;++Index)
        {
            int32 Value=0;
            Input << Value;
            if (Value<0 || Value>=static_cast<int32>(V)) return false;
            Indices.Add(Value);
        }
        const bool Cover=Surface==TEXT("hatch") && (Id==TEXT("CM") || Id==TEXT("ES"));
        const bool Wing=Id==TEXT("SM") && Surface.StartsWith(TEXT("wing"));
        const bool Grid=Id==TEXT("ES") && Surface.StartsWith(TEXT("grid"));
        auto& Slot=(Wing||Grid)?(Grid?Grids:Wings).FindOrAdd(Surface):(Cover?Covers:Meshes).FindOrAdd(Id);
        if (!Slot)
        {
            Slot=NewObject<UProceduralMeshComponent>(Display);
            Slot->SetMobility(EComponentMobility::Movable);
            Slot->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Slot->SetCanEverAffectNavigation(false);
            Slot->RegisterComponent();
            Slot->SetWorldLocation(Pivot);
            if (Pivots.Contains(Id) && !Pivots[Id].Equals(Pivot,.01)) return false;
            Pivots.Add(Id,Pivot);
        }
        else if (!Pivots[Id].Equals(Pivot,.01)) return false;
        const int32 MeshSection=Slot->GetNumSections();
        Layers.FindOrAdd((Wing||Grid)?Surface:(Cover ? Id+TEXT(".cover") : Id)).Add(Surface);
        const bool Liner=Id==TEXT("LIFT") && (Surface==TEXT("panels") || Finish==TEXT("finish.lift_floor"));
        if (Liner) {
            if (!LiftSteel) {
                auto* Steel=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_LiftSteel.M_LiftSteel"));
                if (!Steel) return false;
                Steel->EnsureIsComplete();
                LiftSteel=UMaterialInstanceDynamic::Create(Steel,Slot.Get());
            }
            TArray<FVector2D> Plan,Face;
            Plan.Reserve(V);
            Face.Reserve(V);
            for (const auto& Point:Points) {
                Plan.Emplace(Point.Y*.01,Point.X*.01);
                Face.Emplace(Point.Z*.01,Surface==TEXT("deck")?1.:0.);
            }
            Slot->CreateMeshSection(MeshSection,Points,Indices,Normals,Plan,Face,{},{},Colors,{},false);
        } else {
            Slot->CreateMeshSection(MeshSection,Points,Indices,Normals,{},Colors,{},false);
        }
        if (Liner) {
            Slot->SetMaterial(MeshSection,LiftSteel);
        } else if (Id==TEXT("LIFT") && Surface==TEXT("glazing")) {
            if (Finish!=TEXT("finish.lift_glass") || !(Tint.A>0.f && Tint.A<1.f)) return false;
            auto* Pane=ClearSurface(Slot.Get(),Tint*.39f,Tint.A);
            if (!Pane) return false;
            Slot->SetMaterial(MeshSection,Pane);
            UE_LOG(LogTemp,Display,TEXT("SITARA car panes %u faces, opacity %.4f"),I/3,Tint.A);
        } else if ((Id==TEXT("REC.Van") || Id==TEXT("REC.Slide")) && Surface==TEXT("glazing")) {
            auto* Pane=ClearSurface(Slot.Get(),Tint*.49f,.115f);
            if (!Pane) return false;
            Slot->SetMaterial(MeshSection,Pane);
        } else if (Surface==TEXT("optics") && Id.StartsWith(TEXT("REC.Suit"))) {
            // Recovery uses a closed visor with ship reflections. Give the
            // fitting and transport views an independent, hinged clear shell.
            auto& Shield=ClearShields.FindOrAdd(Id);
            if (Shield) return false;
            Shield=NewObject<UProceduralMeshComponent>(Display);
            Shield->SetMobility(EComponentMobility::Movable);
            Shield->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Shield->SetCanEverAffectNavigation(false);
            Shield->SetCastShadow(false);
            Shield->SetVisibility(false);
            Shield->RegisterComponent();
            auto* Pane=ClearSurface(Shield.Get(),FLinearColor(.085f,.15f,.21f),.164f);
            if (!Pane) return false;
            Shield->CreateMeshSection(0,Points,Indices,Normals,{},Colors,{},false);
            Shield->SetMaterial(0,Pane);
            RescueLensSection.Add(Id,MeshSection);
            if (!Visor) {
                Visor=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Visor.M_Visor"));
                if (!Visor) return false;
                Visor->EnsureIsComplete();
            }
            auto* Lens=UMaterialInstanceDynamic::Create(Visor,Slot.Get());
            Visors.Add(Id,Lens);
            Slot->SetMaterial(MeshSection,Lens);
        } else if (!Colors.IsEmpty()) {
            Slot->SetMaterial(MeshSection,Cloth);
        } else {
            auto* Material=UMaterialInstanceDynamic::Create(Base,Slot.Get());
            Material->SetVectorParameterValue(TEXT("Color"),Tint);
            if (Id==TEXT("REC.Van") && (Surface==TEXT("beam") || Surface==TEXT("tail") || Surface==TEXT("stop")))
                ShuttleLamps.Add(Surface,Material);
            Material->SetScalarParameterValue(TEXT("Roughness"),Roughness);
            Material->SetScalarParameterValue(TEXT("Metallic"),Metallic);
            // Linear face radiance from glTF. This is separate from the
            // illuminance on surrounding surfaces and never keyed by name.
            if (Radiance!=FLinearColor::Black) {
                const FMaterialParameterInfo Key(TEXT("LampRadiance"));
                Material->SetVectorParameterValue(Key.Name,Radiance);
                FLinearColor Actual;
                if (!Material->GetVectorParameterValue(Key,Actual) || !Actual.Equals(Radiance,.0001f)) {
                    UE_LOG(LogTemp,Error,TEXT("SITARA missing lamp material. Rebuild with --materials."));
                    return false;
                }
                if (Id==TEXT("FLP.Light") && Surface==TEXT("arrays")) {
                    StandardGlass=Material;
                    StandardRadiance=Radiance;
                }
                if (Id==TEXT("FLP.PIF"))
                    UE_LOG(LogTemp,Display,TEXT("SITARA PIF lamp linear %.4f %.4f %.4f"),
                        Actual.R,Actual.G,Actual.B);
            }
            Slot->SetMaterial(MeshSection,Material);
        }
        if (bProbe)
        {
            const auto* Stored=Slot->GetProcMeshSection(MeshSection);
            if (!Stored || Stored->ProcVertexBuffer.Num()!=Points.Num()) return false;
            FBox Box(ForceInit);
            for (const auto& Vertex:Stored->ProcVertexBuffer) Box+=FVector(Vertex.Position)+Pivot;
            UE_LOG(LogTemp,Display,TEXT("SITARA extent part=%s surface=%s min=%s max=%s"),
                *Id,*Surface,*Box.Min.ToString(),*Box.Max.ToString());
        }
        Total+=I/3;
    }
    if (Pack.StartsWith(TEXT("vehicle"))) {
        for(const bool Escape:{false,true}) {
            auto* Body=Meshes.FindRef(Escape?TEXT("ES"):TEXT("SM")).Get();
            auto& Moving=Escape?Grids:Wings;
            auto& Order=Escape?GridOrder:WingOrder;
            if (!Body || Moving.Num()!=12) return false;
            Moving.GenerateKeyArray(Order);
            Order.Sort();
            for (int32 I=0;I<12;++I) {
                const FString Expected=Escape?FString::Printf(TEXT("grid%d%c"),I/3,TEXT("abc")[I%3]):
                    FString::Printf(TEXT("wing%s%d"),I<6?TEXT("L"):TEXT("R"),I%6);
                if (Order[I]!=Expected ||
                    !Moving[Expected]->AttachToComponent(Body,FAttachmentTransformRules::SnapToTargetNotIncludingScale))
                    return false;
            }
        }
    }
    UE_LOG(LogTemp,Display,TEXT("SITARA pack=%s sections=%u triangles=%d"),*Pack,Groups,Total);
    return !Input.IsError() && Input.Tell()==Input.TotalSize();
}
