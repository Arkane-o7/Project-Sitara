#include "LaunchRoom.h"
#include "Engine/CanvasRenderTarget2D.h"
#include "GameFramework/Actor.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "ProceduralMeshComponent.h"

namespace {
struct RoomSurface {
    TArray<FVector> V,N;
    TArray<FVector2D> UV;
    TArray<int32> Indices;
    TArray<FColor> Colors;

    void Plate(FVector P,double Width,double Height,int32 Cell=-1,double Tilt=0.,bool Clock=false) {
        const int32 K=V.Num();
        const FVector Up(-FMath::Sin(Tilt),0,FMath::Cos(Tilt));
        const FVector Normal(-FMath::Cos(Tilt),0,-FMath::Sin(Tilt));
        for (int32 J=0;J<2;++J) for (int32 I=0;I<2;++I) {
            V.Add(P+FVector(0,(I-.5)*Width,0)+Up*((.5-J)*Height));
            N.Add(Normal);
            if (Cell<0) UV.Emplace(I,J);
            else UV.Emplace((Cell%4+.007+.986*I)/4.,(Cell/4+.5+(J-.5)*(Clock?.254:.98))/5.);
        }
        Indices.Append({K,K+1,K+2,K+1,K+3,K+2});
    }

    void Shade(FVector P,double Across,double Deep,double Weight) {
        const int32 K=V.Num();
        P.Z+=.22;
        V.Add(P);
        Colors.Emplace(1,1,2,FMath::RoundToInt(Weight*255.));
        for (int32 I=0;I<16;++I) {
            const double T=I*UE_TWO_PI/16.;
            V.Add(P+FVector(Deep*FMath::Cos(T),Across*FMath::Sin(T),0));
            Colors.Emplace(1,1,2,0);
            Indices.Append({K,K+I+1,K+(I+1)%16+1});
        }
    }

    UProceduralMeshComponent* Make(AActor* Parent,UMaterialInterface* Material,UTexture* Texture=nullptr) {
        auto* Face=NewObject<UProceduralMeshComponent>(Parent);
        Face->SetMobility(EComponentMobility::Movable);
        Face->SetupAttachment(Parent->GetRootComponent());
        Face->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Face->SetCanEverAffectNavigation(false);
        Face->SetCastShadow(false);
        if (Texture) {
            auto* Surface=UMaterialInstanceDynamic::Create(Material,Parent);
            Surface->SetTextureParameterValue(TEXT("FlightCanvas"),Texture);
            Material=Surface;
        }
        Face->SetMaterial(0,Material);
        Face->CreateMeshSection(0,V,Indices,N,UV,Colors,{},false);
        Face->RegisterComponent();
        return Face;
    }
};
}

void FSitaraRoom::Displays(UMaterialInterface* Readout,UCanvasRenderTarget2D* Atlas,UTextureRenderTarget2D* Feed) {
    RoomSurface Panel,TV,Standby;
    auto LensAt=[&](FVector P,double Width,double Height){
        TV.Plate(P,Width,Height);
        Standby.Plate(P,Width,Height,6);
    };
    const int32 Large[]={1,2,-1,3,0},Left[]={1,5,4,2},Right[]={2,3,7,4,1};
    for (int32 I=0;I<5;++I) {
        const FVector At=Points[FString::Printf(TEXT("MCC.Hall.Wall%d"),I)];
        if (Large[I]<0) LensAt(At,304.8,228.6);
        else Panel.Plate(At,304.8,228.6,Large[I]);
    }
    for (int32 I=0;I<8;++I)
        Panel.Plate(Points[FString::Printf(TEXT("MCC.Hall.Clock%d"),I)],128.,33.5,8+I%2,0.,true);
    for (int32 I=0;I<Desks.Num();++I) {
        const auto P=[&](const TCHAR* Key){return Desks[I]+Points[FString(TEXT("MCC.Console."))+Key];};
        Panel.Plate(P(TEXT("Left")),52.6,34.5,I==32?1:I==13?5:I==12?10:I==14?12:I==15?14:I==16?16:I==17?18:Left[I%4]);
        LensAt(P(TEXT("TV")),52.6,34.5);
        Panel.Plate(P(TEXT("Right")),52.6,34.5,I==12?11:I==14?13:I==15?15:I==16?17:I==17?19:Right[I%5]);
        Panel.Plate(P(TEXT("TabletL")),25.1,14.,8,-.84);
        Panel.Plate(P(TEXT("TabletR")),25.1,14.,9,-.84);
    }
    Panel.Make(Stage,Readout,Atlas);
    Optical=TV.Make(Stage,Readout,Feed);
    NoView=Standby.Make(Stage,Readout,Atlas);
    Optical->SetVisibility(false);
}

void FSitaraRoom::Contact(UMaterialInterface* Floor) {
    RoomSurface Blend;
    for (const FVector& D:Desks) {
        Blend.Shade(D-FVector(62,0,0),242,175,.77);
        Blend.Shade(D-FVector(28,0,0),129,53,.88);
        for (double Side:{-95.5,95.5}) Blend.Shade(D+FVector(-46,Side,0),14.5,68,.67);
    }
    for (const FVector& D:Chairs) {
        Blend.Shade(D,62,49,.68);
        Blend.Shade(D+FVector(28,0,0),26,53,.55);
    }
    Blend.Make(Stage,Floor);
}
