#include "SitaraMode.h"
#include "Dom/JsonObject.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "ProceduralMeshComponent.h"
#include "sitara/ocean.h"

struct FSitaraWater {
    si_ocean* Scene=si_ocean_new();
    ~FSitaraWater(){si_ocean_free(Scene);}
    uint32 Revision=0;
    TArray<FVector> Positions;
    TArray<FVector2D> Local,Heave,Gradient;
    TArray<int32> Faces;
    void Submit(UProceduralMeshComponent* Mesh,int32 N) {
        const uint32 Next=si_ocean_revision(Scene);
        if(Next==Revision) return;
        Revision=Next;
        const bool Create=Positions.Num()!=N;
        if (Create) {
            Positions.SetNumUninitialized(N);
            Local.SetNumUninitialized(N);
            Heave.SetNumUninitialized(N);
            Gradient.SetNumUninitialized(N);
            Faces.SetNumUninitialized(si_ocean_count(Scene));
            FMemory::Memcpy(Faces.GetData(),si_ocean_triangles(Scene),Faces.Num()*sizeof(uint32));
        }
        const auto* V=si_ocean_vertices(Scene);
        for(int32 I=0;I<N;I++,V+=SI_SURF_STRIDE) {
            Positions[I]=FVector(V[1],V[0],V[2])*100.;
            Local[I]=FVector2D(V[0],V[1]);
            Heave[I]=FVector2D(V[2],V[5]);
            Gradient[I]=FVector2D(V[3],V[4]);
        }
        if (Create) Mesh->CreateMeshSection(0,Positions,Faces,{},Local,Heave,Gradient,{},{},{},false);
        else Mesh->UpdateMeshSection(0,Positions,{},Local,Heave,Gradient,{},{},{});
    }
};

bool ASitaraMode::LoadWater() {
    auto* Surface=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Ocean.M_Ocean"));
    if (!Surface) return false;
    Surface->EnsureIsComplete();
    WaterView=MakeShared<FSitaraWater>();
    if(!WaterView->Scene)return false;
    SeaSurface=UMaterialInstanceDynamic::Create(Surface,Display);
    Ocean=NewObject<UProceduralMeshComponent>(Display);
    Ocean->SetMobility(EComponentMobility::Movable);
    Ocean->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Ocean->SetCastShadow(false);
    Ocean->SetMaterial(0,SeaSurface);
    Ocean->SetVisibility(false);
    Ocean->RegisterComponent();
    return true;
}

void ASitaraMode::UpdateWater(const FVector& Eye) {
    const auto Sea=State->GetObjectField(TEXT("sea"));
    if(!Sea->HasTypedField<EJson::Object>(TEXT("water")) || bShowRig || Globe || Study || Title ||
       !State->HasTypedField<EJson::Object>(TEXT("terrain")) ||
       State->GetObjectField(TEXT("terrain"))->GetStringField(TEXT("surface"))!=TEXT("ocean")) {
        Ocean->SetVisibility(false);
        return;
    }
    auto& W=*WaterView;
    double* D=si_ocean_input(W.Scene);
    FMemory::Memzero(D,SI_SURF_INPUT*sizeof(double));
    auto Field=[&](const TSharedPtr<FJsonObject>& Source,const TCHAR* Name,int Base,int Size=3) {
        const auto& A=Source->GetArrayField(Name);
        for(int I=0;I<Size;I++) D[Base+I]=A[I]->AsNumber();
    };
    const auto Patch=Sea->GetObjectField(TEXT("water"));
    Field(State,TEXT("r"),SI_SURF_R);
    Field(State,TEXT("site"),SI_SURF_SITE,4);
    Field(Patch,TEXT("origin"),SI_SURF_ORIGIN);
    Field(State,TEXT("sun"),SI_SURF_SUN);
    Field(State,TEXT("wind"),SI_SURF_WIND);
    D[SI_SURF_EYE]=Eye.Y*.01;
    D[SI_SURF_EYE+1]=Eye.X*.01;
    D[SI_SURF_EYE+2]=Eye.Z*.01;
    D[SI_SURF_WORLD]=State->GetNumberField(TEXT("world"));
    D[SI_SURF_PHASE]=Patch->GetNumberField(TEXT("phase"));
    D[SI_SURF_SCALE]=Sea->GetNumberField(TEXT("swell"));
    D[SI_SURF_AGE]=-1.;
    if(Sea->HasTypedField<EJson::Object>(TEXT("strike"))) {
        const auto Strike=Sea->GetObjectField(TEXT("strike"));
        const double At=Strike->GetNumberField(TEXT("world"));
        if(!Sea->GetBoolField(TEXT("solved"))) D[SI_SURF_WORLD]=At;
        D[SI_SURF_AGE]=D[SI_SURF_WORLD]-At;
        D[SI_SURF_HIT]=Strike->GetNumberField(TEXT("normal"));
    }
    if(State->HasTypedField<EJson::Object>(TEXT("recovery"))) {
        const auto Rescue=State->GetObjectField(TEXT("recovery"));
        if (Rescue->HasTypedField<EJson::Object>(TEXT("view"))) {
            const auto Visual=Rescue->GetObjectField(TEXT("view"));
            for (const auto& V:Visual->GetArrayField(TEXT("poses"))) {
                const auto Pose=V->AsObject();
                if (Pose->GetStringField(TEXT("id"))!=TEXT("REC.Boat")) continue;
                Field(Pose,TEXT("r"),SI_SURF_BOAT);
                const auto& Q=Pose->GetArrayField(TEXT("q"));
                const FQuat Att(Q[1]->AsNumber(),Q[2]->AsNumber(),Q[3]->AsNumber(),Q[0]->AsNumber());
                const FVector Ahead=Att.RotateVector(FVector(0.,1.,0.));
                D[SI_SURF_FORWARD]=Ahead.X;
                D[SI_SURF_FORWARD+1]=Ahead.Y;
                D[SI_SURF_FORWARD+2]=Ahead.Z;
                const auto Motion=Rescue->GetObjectField(TEXT("boat"))->GetObjectField(TEXT("motion"));
                D[SI_SURF_SPEED]=FMath::Max(0.,Motion->GetNumberField(TEXT("surge")));
                D[SI_SURF_FOLLOW]=bFollowingRescue &&
                    Visual->GetObjectField(TEXT("shot"))->GetStringField(TEXT("subject"))==TEXT("boat")?1.:0.;
            }
        }
        const auto Well=Rescue->GetObjectField(TEXT("well"));
        if(Well->HasTypedField<EJson::String>(TEXT("start"))) {
            Field(Rescue->GetObjectField(TEXT("ship")),TEXT("up"),SI_SURF_GATE);
            D[SI_SURF_DEPTH]=Well->GetNumberField(TEXT("depth"));
        }
    }
    const int N=si_ocean_render(W.Scene,bLow?1:0);
    Ocean->SetVisibility(N>0);
    if (N<=0) {
        UE_LOG(LogTemp,Error,TEXT("SITARA invalid water surface"));
        return;
    }
    const auto* Params=si_ocean_parameters(W.Scene);
    const auto Axis=[&](int I) {return FVector(Params[I+1],Params[I],Params[I+2]);};
    Ocean->SetWorldLocationAndRotation(Axis(24)*100.,FRotationMatrix::MakeFromXZ(Axis(3),Axis(6)).ToQuat());
    const TCHAR* Names[]={TEXT("WaterEye"),TEXT("Daystar"),TEXT("FirstPhase"),TEXT("LastPhase"),TEXT("Breaker"),
        TEXT("HullAt"),TEXT("Craft"),TEXT("BoatAxis"),TEXT("WellSill"),TEXT("WellSize")};
    for(int G=0;G<UE_ARRAY_COUNT(Names);G++) {
        const auto* P=Params+9+G*3+(G>=5?3:0);
        SeaSurface->SetVectorParameterValue(Names[G],FLinearColor(P[0],P[1],P[2]));
    }
    WaterAtOrigin=si_ocean_vertices(W.Scene)[2];
    W.Submit(Ocean,N);
}
