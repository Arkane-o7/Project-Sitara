#include "LaunchRoom.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/Actor.h"
#include "MeshDescription.h"
#include "MeshDescriptionBuilder.h"
#include "StaticMeshAttributes.h"
#include "Misc/Paths.h"
#include "Misc/FileHelper.h"
#include "Serialization/MemoryReader.h"

namespace {
FString RoomKey(FMemoryReader& Stream) {
    uint16 Count=0;
    Stream<<Count;
    if (!Count || Count>96 || Count>Stream.TotalSize()-Stream.Tell()) return {};
    ANSICHAR Name[97]={};
    Stream.Serialize(Name,Count);
    return FString(ANSI_TO_TCHAR(Name));
}

UStaticMesh* ReadShape(FMemoryReader& Stream,UMaterialInterface* Material) {
    int32 Vertices=0,Length=0;
    Stream<<Vertices<<Length;
    if (Vertices<3 || Vertices>100000 || Length<=0 || Length>300000 || Length%3 ||
        Stream.TotalSize()-Stream.Tell()<Vertices*40+Length*4) return nullptr;
    FMeshDescription Mesh;
    FStaticMeshAttributes(Mesh).Register();
    FMeshDescriptionBuilder Build;
    Build.SetMeshDescription(&Mesh);
    Build.SetNumUVLayers(2);
    Build.ReserveNewVertices(Vertices);
    Mesh.ReserveNewVertexInstances(Vertices);
    Mesh.ReserveNewTriangles(Length/3);
    const FName Slot=TEXT("Room");
    const FPolygonGroupID Group=Build.AppendPolygonGroup(Slot);
    TArray<FVertexInstanceID> Keys;
    Keys.Reserve(Vertices);
    for (int32 I=0;I<Vertices;++I) {
        float V[10];
        Stream.Serialize(V,sizeof(V));
        const FVector P(V[0],V[1],V[2]),N(V[3],V[4],V[5]);
        if (Stream.IsError() || P.ContainsNaN() || P.GetAbsMax()>2400. ||
            N.ContainsNaN() || FMath::Abs(N.SizeSquared()-1.)>.005 ||
            !(V[6]>=0 && V[6]<=1 && V[7]>=0 && V[7]<=1 && V[8]>=0 && V[8]<=1 &&
              (V[9]==0 || V[9]==1 || V[9]==2))) return nullptr;
        const auto Index=Build.AppendInstance(Build.AppendVertex(P));
        FVector Tangent,Bitangent;
        N.FindBestAxisVectors(Tangent,Bitangent);
        Build.SetInstanceTangentSpace(Index,N,Tangent,1.f);
        Build.SetInstanceUV(Index,FVector2D(V[6],V[7]),0);
        Build.SetInstanceUV(Index,FVector2D(V[8],V[9]),1);
        Keys.Add(Index);
    }
    Build.SuspendMeshDescriptionIndexing();
    for (int32 I=0;I<Length;I+=3) {
        int32 A=0,B=0,C=0;
        Stream<<A<<B<<C;
        if (!Keys.IsValidIndex(A) || !Keys.IsValidIndex(B) || !Keys.IsValidIndex(C) ||
            A==B || B==C || C==A || Stream.IsError()) return nullptr;
        Build.AppendTriangle(Keys[A],Keys[B],Keys[C],Group);
    }
    Build.ResumeMeshDescriptionIndexing();
    UStaticMesh* Result=NewObject<UStaticMesh>(GetTransientPackage(),NAME_None,RF_Transient);
    Result->SetStaticMaterials({FStaticMaterial(Material,Slot)});
    UStaticMesh::FBuildMeshDescriptionsParams Params;
    Params.bFastBuild=true;
    Params.bCommitMeshDescription=false;
    Params.bMarkPackageDirty=false;
    Params.bBuildSimpleCollision=false;
    return Result->BuildFromMeshDescriptions({&Mesh},Params)?Result:nullptr;
}
}

bool FSitaraRoom::Read(UMaterialInterface* Finish) {
    TArray<uint8> Bytes;
    const FString File=FPaths::ProjectContentDir()/TEXT("FlightData")/(bLow?TEXT("hall-low.mcc"):TEXT("hall.mcc"));
    if (!FFileHelper::LoadFileToArray(Bytes,*File) || Bytes.Num()<16 || Bytes.Num()>8000000) return false;
    FMemoryReader Stream(Bytes,true);
    uint32 Magic=0,Version=0,AnchorCount=0,PartCount=0;
    Stream<<Magic<<Version<<AnchorCount<<PartCount;
    if (Magic!=0x4D524853 || Version!=1 || AnchorCount!=64 || PartCount!=10) return false;
    for (uint32 I=0;I<AnchorCount;++I) {
        const FString Name=RoomKey(Stream);
        float X=0,Y=0,Z=0;
        Stream<<X<<Y<<Z;
        const FVector P(X,Y,Z);
        if (Stream.IsError() || Name.IsEmpty() || Points.Contains(Name) || P.ContainsNaN() || P.GetAbsMax()>2400.) return false;
        Points.Add(Name,P);
    }
    for (uint32 I=0;I<PartCount;++I) {
        const FString Name=RoomKey(Stream);
        if (!Name.StartsWith(TEXT("MCC.")) || Shapes.Contains(Name)) return false;
        auto* Mesh=ReadShape(Stream,Finish);
        if (!Mesh) return false;
        Shapes.Add(Name,Mesh);
    }
    for (const TCHAR* Key:{TEXT("Hall"),TEXT("Gallery"),TEXT("Console"),TEXT("Seat"),TEXT("Head0"),
                          TEXT("Head1"),TEXT("Head2"),TEXT("OP0"),TEXT("OP1"),TEXT("OP2")})
        if (!Shapes.Contains(FString(TEXT("MCC."))+Key)) return false;
    for (int32 I=0;I<3;++I)
        if (!Points.Contains(FString::Printf(TEXT("MCC.OP%d.Neck"),I))) return false;
    for (int32 I=0;I<8;++I) {
        if (!Points.Contains(FString::Printf(TEXT("MCC.Hall.Clock%d"),I))) return false;
        if (I<5 && !Points.Contains(FString::Printf(TEXT("MCC.Hall.Wall%d"),I))) return false;
    }
    for (auto* Key:{TEXT("Left"),TEXT("TV"),TEXT("Right"),TEXT("TabletL"),TEXT("TabletR"),TEXT("ChairL"),TEXT("ChairR")})
        if (!Points.Contains(FString(TEXT("MCC.Console."))+Key)) return false;
    for (int32 I=1;I<=38;++I) {
        const auto* P=Points.Find(FString::Printf(TEXT("MCC.Hall.Station%02d"),I));
        if (!P) return false;
        Desks.Add(*P);
        Chairs.Add(*P+Points[TEXT("MCC.Console.ChairL")]);
        Chairs.Add(*P+Points[TEXT("MCC.Console.ChairR")]);
    }
    return !Stream.IsError() && Stream.AtEnd();
}

void FSitaraRoom::Place() {
    auto Install=[this](const FString& Name,const TArray<FTransform>& Transforms) {
        auto* Set=NewObject<UInstancedStaticMeshComponent>(Stage);
        Set->SetMobility(EComponentMobility::Movable);
        Set->SetupAttachment(Stage->GetRootComponent());
        Set->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Set->SetCanEverAffectNavigation(false);
        Set->SetCastShadow(false);
        Set->SetStaticMesh(Shapes[FString(TEXT("MCC."))+Name]);
        Set->AddInstances(Transforms,false,false,false);
        Set->RegisterComponent();
        return Set;
    };
    Install(TEXT("Hall"),{FTransform::Identity});
    Gallery=Install(TEXT("Gallery"),{FTransform::Identity});
    TArray<FTransform> Poses;
    for (const FVector& P:Desks) Poses.Emplace(P);
    Install(TEXT("Console"),Poses);
    Poses.Reset();
    for (const FVector& P:Chairs) Poses.Emplace(P);
    Install(TEXT("Seat"),Poses);
    for (int32 J=0;J<3;++J) {
        Poses.Reset();
        Group& Team=Heads[J];
        const FVector Pivot=Points[FString::Printf(TEXT("MCC.OP%d.Neck"),J)];
        for (int32 I=0;I<Chairs.Num();++I) {
            if (I==24 || I==26 || I==28 || I==30 || I==32 || I==35 || I==65 || (I*37+(I/2)*13)%11>=6 || (I+I/5)%3!=J) continue;
            Team.Seats.Add(I);
            Poses.Emplace(Chairs[I]);
            Team.Poses.Emplace(Chairs[I]+Pivot);
        }
        Install(FString::Printf(TEXT("OP%d"),J),Poses);
        Team.Mesh=Install(FString::Printf(TEXT("Head%d"),J),Team.Poses);
    }
    Shapes.Reset();
}

void FSitaraRoom::Move(double Time) {
    const int64 Step=FMath::FloorToInt64(Time*(bLow?5.:15.));
    if (NextPose==Step) return;
    NextPose=Step;
    for (auto& Team:Heads) {
        for (int32 I=0;I<Team.Seats.Num();++I) {
            const double T=Time+.7*Team.Seats[I];
            const double Turn=.14*FMath::Sin(T*.74)+.27*FMath::Tanh(3.*FMath::Sin(T*.29));
            const double Bend=-.071+.096*FMath::Cos(T*.61);
            const auto Pose=FRotator(FMath::RadiansToDegrees(Bend),-FMath::RadiansToDegrees(Turn),
                -FMath::RadiansToDegrees(.012*FMath::Sin(T*.5)));
            Team.Poses[I].SetRotation(Pose.Quaternion());
        }
        Team.Mesh->BatchUpdateInstancesTransforms(0,Team.Poses,false,true,true);
    }
}
