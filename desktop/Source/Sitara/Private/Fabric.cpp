#include "SitaraMode.h"
#include "Dom/JsonObject.h"
#include "Engine/GameViewportClient.h"
#include "GameFramework/PlayerController.h"
#include "Materials/MaterialInterface.h"
#include "ProceduralMeshComponent.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonWriter.h"
#include "UnrealClient.h"
#include "sitara/fabric.h"

namespace {
using RigObject=TSharedPtr<FJsonObject>;
void VectorField(const RigObject& Source,const TCHAR* Name,double* To,int Count=3) {
    const auto& A=Source->GetArrayField(Name);
    for(int I=0;I<Count;I++) To[I]=A[I]->AsNumber();
}
struct FSuspensionLayer {
    TArray<FVector> Vertices,Normals;
    TArray<FColor> Ink;
    TArray<int32> Indices;
    void Draw(UProceduralMeshComponent* Mesh,const si_fabric* Scene,int Group,double Light) {
        const int N=si_fabric_size(Scene,Group);
        if (!N) {
            if (!Vertices.IsEmpty()) {
                Mesh->ClearMeshSection(Group);
                Vertices.Reset();
            }
            return;
        }
        const int Count=si_fabric_indices(Scene,Group);
        const uint32* SrcIndices=si_fabric_triangles(Scene,Group);
        const bool Rebuild=Vertices.Num()!=N || Indices.Num()!=Count ||
            FMemory::Memcmp(Indices.GetData(),SrcIndices,Count*sizeof(uint32))!=0;
        Vertices.SetNumUninitialized(N);
        Normals.SetNumUninitialized(N);
        Ink.SetNumUninitialized(N);
        const float* V=si_fabric_vertices(Scene,Group);
        const float L=Group?float(Light):1.f;
        for(int I=0;I<N;I++,V+=SI_RIG_STRIDE) {
            Vertices[I]=FVector(V[1],V[0],V[2])*100.;
            Normals[I]=FVector(V[4],V[3],V[5]);
            Ink[I]=FLinearColor(V[6]*L,V[7]*L,V[8]*L,V[9]).ToFColor(false);
        }
        if (Rebuild) {
            Indices.SetNumUninitialized(Count);
            FMemory::Memcpy(Indices.GetData(),SrcIndices,Count*sizeof(uint32));
            Mesh->CreateMeshSection(Group,Vertices,Indices,Normals,{},{},{},{},Ink,{},false);
        }
        else Mesh->UpdateMeshSection(Group,Vertices,Normals,{},{},{},{},Ink,{});
    }
};
}

struct FSitaraFabric {
    si_fabric* Scene=si_fabric_new();
    ~FSitaraFabric() { si_fabric_free(Scene); }
    FSuspensionLayer Layers[2];
    int Visible=0;
};

bool ASitaraMode::LoadFabric() {
    auto* Cloth=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Fabric.M_Fabric"));
    auto* Lines=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Rigging.M_Rigging"));
    if (!Cloth || !Lines) return false;
    Cloth->EnsureIsComplete();
    Lines->EnsureIsComplete();
    Fabric=MakeShared<FSitaraFabric>();
    if (!Fabric->Scene) return false;
    Canopies=NewObject<UProceduralMeshComponent>(Display);
    Canopies->SetMobility(EComponentMobility::Movable);
    Canopies->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Canopies->SetCastShadow(!bLow);
    Canopies->SetMaterial(0,Cloth);
    Canopies->SetMaterial(1,Lines);
    Canopies->SetVisibility(false);
    Canopies->RegisterComponent();
    return true;
}

void ASitaraMode::UpdateFabric(const FVector& Eye,double Fov) {
    const auto Rig=State->GetObjectField(TEXT("rig"));
    auto& F=*Fabric;
    const auto& Rows=Rig->GetArrayField(TEXT("canopies"));
    const int Mask=int(State->GetNumberField(TEXT("attached")));
    const bool Mounted=(Mask&32) && !(Mask&64) && !Rig->HasTypedField<EJson::Object>(TEXT("cover"));
    const auto Sea=State->GetObjectField(TEXT("sea"));
    const bool Water=Sea->HasTypedField<EJson::Object>(TEXT("water"));
    if ((!Mounted && Rows.IsEmpty() && !Water) || bShowRig || Globe || Study || Title) {
        if (F.Visible) Canopies->SetVisibility(false);
        F.Visible=0;
        return;
    }
    auto* D=si_fabric_input(F.Scene);
    FMemory::Memzero(D,SI_RIG_INPUT*sizeof(double));
    VectorField(State,TEXT("r"),D+SI_RIG_CM);
    VectorField(State,TEXT("site"),D+SI_RIG_SITE,4);
    D[SI_RIG_EYE]=Eye.Y*.01;
    D[SI_RIG_EYE+1]=Eye.X*.01;
    D[SI_RIG_EYE+2]=Eye.Z*.01;
    int32 W=0,H=0;
    GetWorld()->GetFirstPlayerController()->GetViewportSize(W,H);
    D[SI_RIG_PIXEL]=2.*FMath::Tan(FMath::DegreesToRadians(.5*Fov))/FMath::Max(1,W);
    const auto Place=[&](int Id,const RigObject& Obj) {
        if (!Obj->HasTypedField<EJson::Array>(TEXT("r")) || Obj->GetBoolField(TEXT("landed"))) return;
        double* Node=D+SI_RIG_NODES+Id*SI_RIG_NODE;
        Node[0]=1.;
        VectorField(Obj,TEXT("r"),Node+3);
        if (Id==10) return;
        Node[2]=Obj->GetNumberField(TEXT("fill"));
        if (Obj->HasTypedField<EJson::Array>(TEXT("anchor"))) {
            Node[1]=1.;
            VectorField(Obj,TEXT("anchor"),Node+6);
        } else if (Obj->HasTypedField<EJson::String>(TEXT("released"))) {
            Node[9]=.05*double(si_tick(Session)-FCString::Atoi64(*Obj->GetStringField(TEXT("released"))));
        }
    };
    for (const auto& Value:Rows) {
        const auto Chute=Value->AsObject();
        Place(int(Chute->GetNumberField(TEXT("index"))),Chute);
    }
    if(Rig->HasTypedField<EJson::Object>(TEXT("cover"))) Place(10,Rig->GetObjectField(TEXT("cover")));
    if(Mounted) {
        double* Cap=D+SI_RIG_NODES+10*SI_RIG_NODE;
        Cap[0]=1;
        Cap[1]=2;
        VectorField(State,TEXT("q"),Cap+3,4);
        VectorField(State,TEXT("com"),Cap+7);
    }
    VectorField(State,TEXT("q"),D+SI_RIG_BODY,4);
    if(Water) {
        const auto Wet=Sea->GetObjectField(TEXT("water"));
        if(Wet->HasTypedField<EJson::Array>(TEXT("floats"))) {
            for(const auto& V:Wet->GetArrayField(TEXT("floats"))) {
                const auto Bag=V->AsObject();
                const int I=int(Bag->GetNumberField(TEXT("index")));
                if(I<0 || I>=6) continue;
                double* B=D+SI_RIG_FLOATS+I*SI_RIG_FLOAT;
                VectorField(Bag,TEXT("centre"),B);
                B[3]=Bag->GetNumberField(TEXT("radius"));
            }
        }
    }
    if (State->HasTypedField<EJson::Object>(TEXT("recovery"))) {
        const auto Rescue=State->GetObjectField(TEXT("recovery"));
        if (Rescue->HasTypedField<EJson::Object>(TEXT("view"))) {
            const auto Visual=Rescue->GetObjectField(TEXT("view"));
            D[SI_RIG_COLLAR]=Rescue->GetObjectField(TEXT("tow"))->GetNumberField(TEXT("fill"));
            D[SI_RIG_COLLAR+1]=Visual->GetNumberField(TEXT("collarZ"));
            for(const auto& PoseValue:Visual->GetArrayField(TEXT("poses"))) {
                const auto Pose=PoseValue->AsObject();
                if(Pose->GetStringField(TEXT("id"))!=TEXT("REC.Boat"))continue;
                const auto Motion=Rescue->GetObjectField(TEXT("boat"))->GetObjectField(TEXT("motion"));
                auto* Spray=D+SI_RIG_SPRAY;
                VectorField(Pose,TEXT("r"),Spray);
                VectorField(Pose,TEXT("q"),Spray+3,4);
                Spray[7]=Motion->GetNumberField(TEXT("surge"));
                Spray[8]=State->GetNumberField(TEXT("world"));
                Spray[9]=Motion->GetNumberField(TEXT("trimDeg"));
                Spray[10]=Motion->GetNumberField(TEXT("heave"));
            }
            int Count=0;
            for (const auto& V:Visual->GetArrayField(TEXT("lines"))) {
                if (!ensure(Count<5)) break;
                const auto Line=V->AsObject();
                auto* L=D+SI_RIG_LINES+(Count++)*SI_RIG_LINE;
                VectorField(Line,TEXT("eye"),L);
                VectorField(Line,TEXT("bridle"),L+3);
                L[6]=Line->GetNumberField(TEXT("rest"));
            }
        }
    }
    F.Visible=si_fabric_render(F.Scene,bLow?1:0);
    Canopies->SetVisibility(F.Visible>0);
    if(F.Visible<0) UE_LOG(LogTemp,Error,TEXT("SITARA invalid canopy pose"));
    if(F.Visible<=0) return;
    const double Light=State->GetBoolField(TEXT("sunlit"))?.91:.12;
    for(int G=0;G<2;G++) F.Layers[G].Draw(Canopies,F.Scene,G,Light);
}

// Test isolation uses the same start plan and time integrator as the title.
// No saved data or control settings are read from the player's profile.
void ASitaraMode::ExerciseDescent() {
    constexpr int64 EntryTicks[]={5088110,5090047,5092100,5093139,5094850,5096700,5099270,5100336};
    constexpr int64 DropTicks[]={239938,240038,240046,240052,240058,240078,240133,241401,241407,241421,241449,241497,241622,241702,242000,245960,245999,246017,246100,246600,246604,246660,246730};
    constexpr int64 RescueTicks[]={246000,246479,246590,248500,249539,249894,249896,249935,250025,250286,
        250412,250429,250524,250819,256000,271906,273524,273525,273740,
        274941,275704,276204,276852,276898,277078,277257,277258,279162,281922,282003,282110,282130,282150,
        282287,282362,282390,282450,282510,282582,282650,282850,282950,283150,283450,283650};
    const auto* Ticks=bReentryProof?EntryTicks:bRescueProof?RescueTicks:DropTicks;
    const int Count=bReentryProof?UE_ARRAY_COUNT(EntryTicks):bRescueProof?UE_ARRAY_COUNT(RescueTicks):UE_ARRAY_COUNT(DropTicks);
    const TCHAR* Suite=bReentryProof?TEXT("reentry"):bRescueProof?TEXT("rescue"):TEXT("descent");
    constexpr int Frames=22;
    const int I=ProbeFrame/Frames,K=ProbeFrame%Frames;
    if (I>=Count) {
        UE_LOG(LogTemp,Display,TEXT("SITARA %s complete"),Suite);
        FPlatformMisc::RequestExit(false);
        return;
    }
    if (!ProbeFrame) {
        si_loader* Job=nullptr;
        si_session* Next=nullptr;
        const int Start=bReentryProof?SI_START_ENTRY:bRescueProof?SI_START_PRACTICE:SI_START_DROP;
        if (si_prepare_start(Start,&Job)==SI_OK && si_load_work(Job,Ticks[0])==SI_OK)
            Next=si_load_take(Job);
        si_load_close(Job);
        if (!Next) { FPlatformMisc::RequestExit(false);return; }
        ReplaceFlight(Next);
    }
    if (!K) {
        if (bRescueProof) {
            struct FOrder { int64 At;uint32 Action;double Value; };
            constexpr FOrder Orders[]={
                {246000,SI_ROLE,SI_RECOVERY},{246479,SI_RECOVER,1},{249896,SI_RECOVER,5},
                {250524,SI_RECOVER,6},{273525,SI_WELL,1},{273740,SI_WELL,2},
                {276898,SI_WELL,4},{276898,SI_WELL,5},{277258,SI_WELL,6},
                {282003,SI_EXIT,1},{282110,SI_EXIT,2},{282150,SI_EXIT,4},
                {282650,SI_EXIT,3},{283150,SI_EXIT,5}};
            for (const auto& Order:Orders) {
                if ((I && Order.At<=Ticks[I-1]) || Order.At>Ticks[I]) continue;
                if (Order.At>si_tick(Session)) si_advance(Session,Order.At,0);
                Sync();
                if (si_tick(Session)!=Order.At || !Issue(Order.Action,Order.Value)) {
                    UE_LOG(LogTemp,Error,TEXT("SITARA recovery order rejected at %lld"),static_cast<long long>(Order.At));
                    FPlatformMisc::RequestExit(false);
                    return;
                }
            }
        }
        else if (!bReentryProof && I==20 && !Issue(SI_INFLATE,2.)) {
            UE_LOG(LogTemp,Error,TEXT("SITARA backup inflation rejected"));
            FPlatformMisc::RequestExit(false);
            return;
        }
        if (si_tick(Session)<Ticks[I]) si_advance(Session,Ticks[I],0);
        Sync();
    }
    Present();
    if (K==Frames-3) {
        const auto Out=MakeShared<FJsonObject>();
        Out->SetObjectField(TEXT("state"),State);
        if(bReentryProof) DescribeEntryLight(Out);
        Out->SetNumberField(TEXT("objects"),Fabric->Visible);
        Out->SetNumberField(TEXT("waterAtOrigin"),WaterAtOrigin);
        Out->SetBoolField(TEXT("seaVisible"),Ocean->IsVisible());
        Out->SetNumberField(TEXT("bags"),si_fabric_floats(Fabric->Scene));
        Out->SetNumberField(TEXT("cloth"),si_fabric_indices(Fabric->Scene,0)/3);
        Out->SetNumberField(TEXT("lines"),si_fabric_indices(Fabric->Scene,1)/3);
        if (bRescueProof) {
            auto Actors=MakeShared<FJsonObject>();
            for (auto& Pair:Meshes) {
                if (!Pair.Key.StartsWith(TEXT("REC.")) || !Pair.Value->IsVisible()) continue;
                const auto Loc=Pair.Value->GetComponentLocation();
                TArray<TSharedPtr<FJsonValue>> Where;
                for (double C:{Loc.Y,Loc.X,Loc.Z}) Where.Add(MakeShared<FJsonValueNumber>(C*.01));
                Actors->SetArrayField(Pair.Key,Where);
            }
            Out->SetObjectField(TEXT("actors"),Actors);
            Out->SetBoolField(TEXT("following"),bFollowingRescue);
            Out->SetNumberField(TEXT("shift"),Ocean->GetComponentLocation().Size()*.01);
        }
        FString Data;
        auto Writer=TJsonWriterFactory<TCHAR,TCondensedJsonPrintPolicy<TCHAR>>::Create(&Data);
        FJsonSerializer::Serialize(Out,Writer);
        const auto File=FPaths::ProjectSavedDir()/FString::Printf(TEXT("Screenshots/%s-%02d"),Suite,I);
        FFileHelper::SaveStringToFile(Data,*(File+TEXT(".json")),FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
        FScreenshotRequest::RequestScreenshot(File+TEXT(".png"),false,false);
        UE_LOG(LogTemp,Display,TEXT("SITARA %s=%d tick=%lld fabric=%d"),Suite,I,static_cast<long long>(si_tick(Session)),Fabric->Visible);
    }
    ++ProbeFrame;
}
