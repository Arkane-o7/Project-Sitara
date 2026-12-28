#include "Study.h"
#include "SitaraMode.h"
#include "Camera/CameraActor.h"
#include "Dom/JsonObject.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "Materials/MaterialInterface.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "ProceduralMeshComponent.h"
#include "Serialization/JsonSerializer.h"
#include "sitara/api.h"
#include "sitara/section.h"

namespace
{
FVector ReadPoint(const TSharedPtr<FJsonValue>& Value)
{
    const auto& XYZ=Value->AsArray();
    return FVector(XYZ[1]->AsNumber(),XYZ[0]->AsNumber(),XYZ[2]->AsNumber())*100.;
}

bool Interior(const FString& Name)
{
    static const TSet<FString> Solid={TEXT("engine"),TEXT("motor"),TEXT("tank"),TEXT("feed"),
        TEXT("grain"),TEXT("controls"),TEXT("harness"),TEXT("stores"),TEXT("deck"),TEXT("shield")};
    return Solid.Contains(Name) || Name.StartsWith(TEXT("seat"));
}

bool PrepareSlice(FStudyPiece& Piece,const FProcMeshSection& Source)
{
    auto* Handle=si_slice_new(Source.ProcVertexBuffer.Num(),Source.ProcIndexBuffer.Num());
    if (!Handle) return false;
    float* Dst=si_slice_input(Handle);
    for (const auto& V:Source.ProcVertexBuffer) {
        // Undo the UE handedness change. The source index order already
        // corresponds to outward oriented, right-handed triangles in ENU.
        *Dst++=V.Position.Y*.01; *Dst++=V.Position.X*.01; *Dst++=V.Position.Z*.01;
        *Dst++=V.Normal.Y; *Dst++=V.Normal.X; *Dst++=V.Normal.Z;
    }
    FMemory::Memcpy(si_slice_indices(Handle),Source.ProcIndexBuffer.GetData(),
                    Source.ProcIndexBuffer.Num()*sizeof(uint32));
    si_slice_sheet(Handle,Piece.Surface==TEXT("paint"));
    if (!si_slice_prepare(Handle)) {si_slice_free(Handle); return false;}
    Piece.Cutter=Handle;
    return true;
}

void WriteSlice(FProcMeshSection& Result,const si_slice* Handle)
{
    const float* Data=si_slice_output(Handle);
    const int32 Count=si_slice_count(Handle);
    // Retain the full part bounds. Every clipped triangle lies inside them.
    Result.ProcVertexBuffer.SetNum(Count,EAllowShrinking::No);
    Result.ProcIndexBuffer.SetNumUninitialized(Count,EAllowShrinking::No);
    for (int32 K=0;K<Count;++K,Data+=6) {
        auto& V=Result.ProcVertexBuffer[K];
        V.Position=FVector(Data[1],Data[0],Data[2])*100.;
        V.Normal=FVector(Data[4],Data[3],Data[5]);
        Result.ProcIndexBuffer[K]=K;
    }
}
}

FSitaraStudy::~FSitaraStudy()
{
    for (auto& Piece:Pieces) si_slice_free(Piece.Cutter);
}

bool FSitaraStudy::Start(ASitaraMode& Owner)
{
    FString Raw;
    TSharedPtr<FJsonObject> Manifest;
    const FString Path=FPaths::ProjectContentDir()/TEXT("FlightData/assembly.json");
    if (!FFileHelper::LoadFileToString(Raw,*Path) ||
        !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Raw),Manifest)) return false;
    Owner.StudyOutline=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Outline.M_Outline"));
    Owner.StudyBackground=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/SitaraGenerated/M_Studio.M_Studio"));
    if (!Owner.StudyOutline || !Owner.StudyBackground) return false;
    Owner.StudyOutline->EnsureIsComplete();
    Owner.StudyBackground->EnsureIsComplete();
    FStudyPart All;
    All.Id=TEXT("stack"); All.Label=TEXT("HLVM3"); All.Evidence=TEXT("G01  G04  G05");
    Parts.Add(All);
    for (const auto& Item:Owner.State->GetArrayField(TEXT("parts"))) {
        FStudyPart Part;
        Part.Id=Item->AsObject()->GetStringField(TEXT("id"));
        for (const auto& Entry:Manifest->GetArrayField(TEXT("parts"))) {
            const auto Record=Entry->AsObject();
            if (Record->GetStringField(TEXT("id"))!=Part.Id) continue;
            Part.Label=Record->GetStringField(TEXT("label"));
            const auto& B=Record->GetArrayField(TEXT("bounds_enu"));
            Part.Bounds=FBox(ReadPoint(B[0]),ReadPoint(B[1]));
            for (const auto& Ref:Record->GetArrayField(TEXT("provenance")))
                Part.Evidence+=Ref->AsString()+TEXT("  ");
            for (const auto& Layer:Record->GetArrayField(TEXT("layers")))
                Part.Layers.Add(Layer->AsString());
            break;
        }
        if (!Part.Bounds.IsValid || Part.Layers.IsEmpty()) return false;
        if (Part.Layers.Contains(TEXT("shell"))) {
            Part.Layers.Remove(TEXT("shell"));
            Part.Layers.Insert(TEXT("shell"),0);
        }
        const int32 Index=Parts.Add(Part);
        const bool Service=Part.Id==TEXT("SM");
        const bool Escape=Part.Id==TEXT("ES");
        if (Service) ServiceBounds=Part.Bounds;
        if (Escape) EscapeBounds=Part.Bounds;
        const auto& Order=Escape?Owner.GridOrder:Owner.WingOrder;
        const auto& Moving=Escape?Owner.Grids:Owner.Wings;
        const int32 Count=(Service||Escape)?2+Order.Num():2;
        for (int32 PieceIndex=0;PieceIndex<Count;++PieceIndex) {
            const bool Cover=PieceIndex==1, Panel=PieceIndex>1;
            const FString& Key=Panel?Order[PieceIndex-2]:Part.Id;
            auto* Source=(Panel?Moving:Cover?Owner.Covers:Owner.Meshes).FindRef(Key).Get();
            if (!Source && Cover) continue;
            if (!Source) return false;
            const auto& Names=Owner.Layers[Cover?Key+TEXT(".cover"):Key];
            if (Names.Num()!=Source->GetNumSections()) return false;
            auto* Copy=NewObject<UProceduralMeshComponent>(Owner.Display);
            Owner.StudyCopies.Add(Copy);
            Copy->SetMobility(EComponentMobility::Movable);
            Copy->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Copy->SetCanEverAffectNavigation(false);
            for (int32 Slot=0;Slot<Names.Num();++Slot) {
                FStudyPiece Piece;
                Piece.Source=Source;
                Piece.Copy=Copy;
                Piece.Slot=Slot;
                Piece.Surface=Names[Slot];
                Piece.Index=Index;
                Piece.bChild=Cover || Panel;
                Copy->SetProcMeshSection(Slot,*Source->GetProcMeshSection(Slot));
                Copy->SetMaterial(Slot,Source->GetMaterial(Slot));
                Pieces.Add(Piece);
            }
            Copy->RegisterComponent();
        }
    }
    return Parts.Num()>1;
}

bool ASitaraMode::InStudy() const {return Study.IsValid();}

void ASitaraMode::ToggleStudy()
{
    auto* PC=GetWorld()->GetFirstPlayerController();
    if (!PC) return;
    if (!Study) {
        Study=MakeShared<FSitaraStudy>();
        if (Study->Start(*this)) {
            PC->SetInputMode(FInputModeGameAndUI().SetHideCursorDuringCapture(false));
            PC->bShowMouseCursor=true;
            Feedback.Empty();
            return;
        }
        Feedback=TEXT("Inspector needs desktop data and generated materials.");
        UE_LOG(LogTemp,Error,TEXT("SITARA %s"),*Feedback);
    }
    Study.Reset();
    for (auto& Copy:StudyCopies) Copy->DestroyComponent();
    StudyCopies.Empty();
    PC->bShowMouseCursor=false;
    PC->SetInputMode(FInputModeGameOnly());
}

FVector FSitaraStudy::Shift(int32 Index) const
{
    if (Pose.Mode!=4 || !Parts[Index].bAttached) return FVector::ZeroVector;
    const FString& Id=Parts[Index].Id;
    if (Id==TEXT("HS.1")) return FVector(0,-900,0)*Pose.Spread;
    if (Id==TEXT("HS.2")) return FVector(0,900,0)*Pose.Spread;
    const double Rise=Id==TEXT("CY")?600.:Id==TEXT("SM")?1200.:
                      Id==TEXT("CM")?1700.:Id==TEXT("ES")?2600.:0.;
    return FVector(0,0,Rise*Pose.Spread);
}

FBox FSitaraStudy::Bounds() const
{
    if (Pose.Index) return Parts[Pose.Index].Bounds.ShiftBy(Shift(Pose.Index));
    FBox B(ForceInit);
    for (int I=1;I<Parts.Num();++I)
        if (Parts[I].bAttached) B+=Parts[I].Bounds.ShiftBy(Shift(I));
    return B;
}

double FSitaraStudy::Limit() const
{
    const FBox Box=Bounds();
    const auto Mid=Box.GetCenter();
    const FVector Pivot=Pose.Index?Mid:FVector(0,0,Mid.Z);
    return (Box.GetExtent()+(Mid-Pivot).GetAbs()).Dot(Pose.Normal.GetAbs())*.01;
}

FString FSitaraStudy::LayerName() const
{
    const auto& List=Parts[Pose.Index].Layers;
    return List.IsValidIndex(Pose.Layer)?List[Pose.Layer]:FString();
}

void FSitaraStudy::Remember()
{
    if (Undo.Num()>=40) Undo.RemoveAt(0);
    Undo.Add(Pose);
    bDirty=true;
}

void FSitaraStudy::Select(int32 Index)
{
    Pose.Index=Index;
    Pose.Layer=0;
    Pose.bFilter=false;
    Pose.Offset=0;
    Pose.Pan=FVector::ZeroVector;
    Pose.Zoom=1.;
    if (!Index) {
        Pose.bSolo=false;
        if (Pose.Mode==2) Pose.Mode=1;
    }
    bDirty=true;
}

void FSitaraStudy::Snap(FVector Normal)
{
    Pose.Normal=Normal;
    Pose.Azimuth=Normal.Rotation().Yaw;
    Pose.Elevation=FMath::Clamp(Normal.Rotation().Pitch,-89.8,89.8);
    Pose.Offset=0;
    Pose.Pan=FVector::ZeroVector;
    Pose.Zoom=1;
    bDirty=true;
}

void FSitaraStudy::SetMode(int32 Mode)
{
    Pose.Mode=Mode;
    if (Mode==2 && !Pose.Index) Select(3);
    if (Mode==1 || Mode==4) {
        Pose.bSolo=false;
        Pose.bFilter=false;
    }
    if (Mode==2) Pose.bSolo=true;
    if (Mode==3) Snap(FVector(-1,0,0));
    else {
        Pose.Azimuth=197; Pose.Elevation=8;
        Pose.Pan=FVector::ZeroVector; Pose.Zoom=1;
    }
    bDirty=true;
}

void FSitaraStudy::Refresh(ASitaraMode& Owner)
{
    const double Started=FPlatformTime::Seconds();
    Caps=0;
    Area=0;
    Warning.Empty();
    Shown.Empty();
    const FBox Box=Bounds();
    const FVector Mid=Box.GetCenter();
    Plane=Pose.Normal.Dot(Pose.Index?Mid:FVector(0,0,Mid.Z))*.01+Pose.Offset;
    const bool Detached=Pose.Index!=0 && !Parts[Pose.Index].bAttached;
    const bool Solo=Pose.bSolo || Pose.bFilter || Detached;
    const FString Layer=LayerName();
    TSet<UProceduralMeshComponent*> Changed;
    for (auto& Piece:Pieces) {
        const int32 Index=Piece.Index;
        const auto& Part=Parts[Index];
        const bool Visible=Solo ? Index==Pose.Index : Part.bAttached;
        auto* Copy=Piece.Copy;
        if (Piece.Slot==0) {
            Copy->SetVisibility(Visible);
            if (Visible) {
                Shown.Add(Index);
                FVector Location=Owner.Pivots[Part.Id]+Shift(Index);
                const FTransform Local=Piece.bChild?Piece.Source->GetRelativeTransform():FTransform::Identity;
                Copy->SetWorldLocationAndRotation(Location+Local.GetTranslation(),Local.GetRotation());
            }
        }
        if (!Visible) continue;
        const int32 Slot=Piece.Slot;
        const bool Ghost=Pose.Mode==5 && !Interior(Piece.Surface) && !Pose.bFilter;
        if (Ghost!=Piece.bGhost) {
            Copy->SetMaterial(Slot,Ghost?Owner.StudyOutline.Get():Piece.Source->GetMaterial(Slot));
            Piece.bGhost=Ghost;
        }
        const bool Pass=!Pose.bFilter || Piece.Surface==Layer;
        int Result=Pass?SI_UNCHANGED:SI_REMOVED;
        const auto& Original=*Piece.Source->GetProcMeshSection(Slot);
        auto& Target=*Copy->GetProcMeshSection(Slot);
        if (Pass && Pose.Mode==3) {
            const FVector N=Copy->GetComponentQuat().UnrotateVector(Pose.Normal);
            const double D=Plane-Pose.Normal.Dot(Copy->GetComponentLocation())*.01;
            if (!Piece.Cutter && !PrepareSlice(Piece,Original)) Result=SI_BAD_PLANE;
            else Result=si_slice_apply(Piece.Cutter,N.Y,N.X,N.Z,D);
        }
        if (Result<0) {
            Warning=TEXT("Could not close ")+Part.Id+TEXT(" / ")+Piece.Surface;
            UE_LOG(LogTemp,Error,TEXT("SITARA section %s (%d)"),*Warning,Result);
            Result=SI_REMOVED;
        }
        if (Result==SI_PARTIAL) {
            WriteSlice(Target,Piece.Cutter);
            Piece.Caps=(si_slice_count(Piece.Cutter)-si_slice_body(Piece.Cutter))/3;
            Piece.Area=si_slice_area(Piece.Cutter);
            Caps+=Piece.Caps;
            if (Index==Pose.Index && Piece.Surface==Layer) Area+=Piece.Area;
            Changed.Add(Copy);
        }
        else if (Piece.Previous==SI_PARTIAL) {
            Target=Original;
            Changed.Add(Copy);
        }
        Piece.Previous=Result;
        if (Target.bSectionVisible!=(Result!=SI_REMOVED)) {
            Target.bSectionVisible=Result!=SI_REMOVED;
            Changed.Add(Copy);
        }
    }
    // The study copies have no physics or navigation. Their original bounds
    // stay conservative, so rebuild each changed render proxy just once.
    for (auto* Copy:Changed) Copy->MarkRenderStateDirty();
    Gap=0.;
    FVector West;
    for (const auto& Piece:Pieces) if (!Piece.Slot && !Piece.bChild) {
        if (Piece.Index==1) West=Piece.Copy->GetComponentLocation();
        if (Piece.Index==2) Gap=FVector::Distance(West,Piece.Copy->GetComponentLocation())*.01;
    }
    LastMs=(FPlatformTime::Seconds()-Started)*1000.;
    bDirty=false;
}

void FSitaraStudy::View(ASitaraMode& Owner,FVector& Eye,FVector& Aim,FVector& Up,double& Fov)
{
    const auto& Habitat=Owner.State->GetObjectField(TEXT("habitat"));
    const double Extension=Habitat->GetNumberField(TEXT("deployed"));
    const double Angle=Habitat->GetNumberField(TEXT("hinge"));
    const double Stroke=Owner.State->HasTypedField<EJson::Object>(TEXT("escape"))?
        Owner.State->GetObjectField(TEXT("escape"))->GetNumberField(TEXT("grids")):0.;
    const bool GridMoved=FinTravel!=Stroke;
    FinTravel=Stroke;
    const bool Moved=Deployment!=Extension || Tracking!=Angle;
    Deployment=Extension;
    Tracking=Angle;
    bDirty|=Moved || GridMoved;
    const auto& Live=Owner.State->GetArrayField(TEXT("parts"));
    for (const auto& Raw:Live) {
        const auto Part=Raw->AsObject();
        const FString Id=Part->GetStringField(TEXT("id"));
        auto* Info=Parts.FindByPredicate([&](const auto& Item){return Item.Id==Id;});
        if (!Info) continue;
        const bool Escape=Id==TEXT("ES");
        if ((Moved && Id==TEXT("SM")) || (GridMoved && Escape)) {
            Info->Bounds=Escape?EscapeBounds:ServiceBounds;
            for (auto& Pair:(Escape?Owner.Grids:Owner.Wings)) {
                auto* Panel=Pair.Value.Get();
                const auto Local=Panel->GetRelativeTransform();
                for (int32 Slot=0;Slot<Panel->GetNumSections();++Slot)
                    Info->Bounds+=Panel->GetProcMeshSection(Slot)->SectionLocalBox.TransformBy(Local)
                        .ShiftBy(Owner.Pivots[Id]);
            }
        }
        bool Attached=Part->GetBoolField(TEXT("attached"));
        bDirty|=Info->bAttached!=Attached;
        Info->bAttached=Attached;
        Info->bPending=Part->HasField(TEXT("pending"));
        Info->bSuspended=Part->HasField(TEXT("suspended"));
        Info->bLanded=!Part->HasTypedField<EJson::Null>(TEXT("landed"));
        Info->Mass=Part->GetNumberField(TEXT("mass"));
        Info->Store=Part->GetNumberField(TEXT("propellant"));
        Info->Flow=Part->GetNumberField(TEXT("flow"));
    }
    auto& Stack=Parts[0];
    Stack.Mass=Owner.State->GetNumberField(TEXT("mass"));
    Stack.Flow=Stack.Store=0.;
    for (int I=1;I<Parts.Num();++I) if (Parts[I].bAttached) {
        Stack.Flow+=Parts[I].Flow;
        Stack.Store+=Parts[I].Store;
    }
    const double Now=Owner.State->GetObjectField(TEXT("access"))->GetNumberField(TEXT("travel"));
    bDirty|=Travel!=Now;
    Travel=Now;
    if (bDirty) Refresh(Owner);
    const FBox Box=Bounds();
    Aim=Box.GetCenter()+Pose.Pan;
    Fov=38.;
    int32 Width=1280, Height=720;
    Owner.GetWorld()->GetFirstPlayerController()->GetViewportSize(Width,Height);
    const double Aspect=Height>0?FMath::Max(.5,double(Width)/Height):16./9.;
    const FRotator Orbit(Pose.Elevation,Pose.Azimuth,0);
    const FVector Direction=Orbit.Vector();
    const bool Axial=Pose.Mode==3 && FMath::Abs(Pose.Normal.Z)>.9999 && FMath::Abs(Direction.Z)>.98;
    if (Axial) Aim+=Pose.Normal*(100*Pose.Offset);
    // Project the part box onto the two camera axes. A horizontal section
    // should fill the display by diameter, independent of the motor length.
    const FVector Half=Box.GetExtent();
    const FVector Right=Orbit.RotateVector(FVector::RightVector);
    Up=Orbit.RotateVector(FVector::UpVector);
    const double Across=Half.Dot(Right.GetAbs());
    const double Tall=Half.Dot(Up.GetAbs());
    const double Tangent=FMath::Tan(FMath::DegreesToRadians(Fov*.5));
    const double Fit=FMath::Max(Across/.45,Tall*Aspect/(Owner.bShowHud?.735:.88))/Tangent;
    const double Depth=Axial?0.:Half.Dot(Direction.GetAbs());
    const double Distance=FMath::Max(20.,(Fit+Depth)*Pose.Zoom);
    const double Span=Distance*Tangent*2.;
    if (Owner.bShowHud) Aim-=Up*(Span*.078/Aspect);
    Eye=Aim+Direction*Distance;
    // A 1, 2 or 5 x 10^n scale bar is measured in the focal plane.
    const double Metres=Span*.01;
    const double Unit=FMath::Pow(10.,FMath::FloorToDouble(FMath::LogX(10.,Metres*.115)));
    const double Mantissa=Metres*.115/Unit;
    ScaleMetres=Unit*(Mantissa>=5?5:Mantissa>=2?2:1);
    ScaleFraction=ScaleMetres/Metres;
}

int32 FSitaraStudy::Pick(const FVector& Eye,const FVector& Direction) const
{
    double Best=500000.;
    int32 Selection=-1;
    for (const auto& Piece:Pieces) {
        if (!Piece.Copy->IsVisible() || Piece.bGhost) continue;
        const auto& Mesh=*Piece.Copy->GetProcMeshSection(Piece.Slot);
        if (!Mesh.bSectionVisible) continue;
        const auto& Local=Piece.Copy->GetComponentTransform();
        const FVector Origin=Local.InverseTransformPosition(Eye);
        const FVector Ray=Local.InverseTransformVectorNoScale(Direction);
        const FVector Delta=Ray*Best;
        if (!FMath::LineBoxIntersection(Mesh.SectionLocalBox,Origin,Origin+Delta,Delta)) continue;
        const auto& Idx=Mesh.ProcIndexBuffer;
        const auto& V=Mesh.ProcVertexBuffer;
        for (int32 I=0;I<Idx.Num();I+=3) {
            FVector Point,Normal;
            if (FMath::SegmentTriangleIntersection(Origin,Origin+Ray*Best,
                V[Idx[I]].Position,V[Idx[I+1]].Position,V[Idx[I+2]].Position,Point,Normal)) {
                Selection=Piece.Index;
                Best=FVector::Distance(Point,Origin);
            }
        }
    }
    return Selection;
}

void FSitaraStudy::Input(ASitaraMode& Owner,APlayerController* PC,float Seconds)
{
    auto Press=[PC](FKey Key){return PC->WasInputKeyJustPressed(Key);};
    auto Down=[PC](FKey Key){return PC->IsInputKeyDown(Key);};
    if (Press(EKeys::SpaceBar) || Press(EKeys::Gamepad_Special_Right))
        Owner.Issue(Owner.State->GetBoolField(TEXT("paused"))?SI_RESUME:SI_PAUSE);
    if (Press(EKeys::Tab)) Owner.bShowHud=!Owner.bShowHud;
    const auto Access=Owner.State->GetObjectField(TEXT("access"));
    if (!Owner.State->GetBoolField(TEXT("paused")) && Access->GetNumberField(TEXT("heading"))>=0)
        Owner.Issue(SI_WALK,-1);
    if (Press(EKeys::BackSpace) && !Undo.IsEmpty()) {
        Pose=Undo.Pop(); bDirty=true;
    }
    if (Press(EKeys::Home)) {Remember();Pose=FStudyPose();}
    if (Press(EKeys::D) || Press(EKeys::Gamepad_RightShoulder)) {
        Remember(); Select((Pose.Index+1)%Parts.Num());
    }
    if (Press(EKeys::A) || Press(EKeys::Gamepad_LeftShoulder)) {
        Remember(); Select((Pose.Index+Parts.Num()-1)%Parts.Num());
    }
    if (Pose.Index && Press(EKeys::L)) {
        Remember(); Pose.bSolo=!Pose.bSolo;
        if (!Pose.bSolo && Pose.Mode==2) SetMode(1);
    }
    if (Pose.Index && Press(EKeys::G)) {Remember();Pose.bFilter=!Pose.bFilter;}
    if (Pose.Index && (Press(EKeys::PageUp) || Press(EKeys::PageDown) || Press(EKeys::Q))) {
        Remember();
        const int32 Total=Parts[Pose.Index].Layers.Num();
        Pose.Layer=(Pose.Layer+Total+(Press(EKeys::PageUp)?-1:1))%Total;
    }
    const FKey Modes[]={EKeys::One,EKeys::Two,EKeys::Three,EKeys::Four,EKeys::Five};
    for (int32 I=0;I<UE_ARRAY_COUNT(Modes);++I)
        if (Press(Modes[I])) {Remember();SetMode(I+1);}
    if (Press(EKeys::Gamepad_FaceButton_Top)) {Remember();SetMode(Pose.Mode%5+1);}
    const double X=(Down(EKeys::Right)?1.:0.)-(Down(EKeys::Left)?1.:0.)+
                   PC->GetInputAnalogKeyState(EKeys::Gamepad_RightX);
    const double Y=(Down(EKeys::Up)?1.:0.)-(Down(EKeys::Down)?1.:0.)+
                   PC->GetInputAnalogKeyState(EKeys::Gamepad_RightY);
    const bool Modify=Down(EKeys::LeftShift) || Down(EKeys::RightShift);
    if (Pose.Mode==3) {
        if (Press(EKeys::X)) {Remember();Snap(FVector::RightVector);}
        if (Press(EKeys::Y)) {Remember();Snap(FVector(-1,0,0));}
        if (Press(EKeys::Z)) {Remember();Snap(FVector::UpVector);}
        if (Press(EKeys::K)) {Remember();Snap(FVector(-.91,.28,.31).GetSafeNormal());}
        if (Press(EKeys::F)) {
            Remember();
            const double Previous=Pose.Offset;
            Snap(-Pose.Normal);
            Pose.Offset=-Previous;
        }
        if (Modify && (X || Y)) {
            if (Press(EKeys::Left)||Press(EKeys::Right)||Press(EKeys::Up)||Press(EKeys::Down)) Remember();
            auto N=Pose.Normal.Rotation();
            N.Yaw+=X*Seconds*53;
            N.Pitch=FMath::Clamp(N.Pitch+Y*Seconds*53,-90.,90.);
            Pose.Normal=N.Vector();
            bDirty=true;
        }
    }
    if (Pose.Mode==3 || Pose.Mode==4) {
        const double Amount=(Down(EKeys::W)?1.:0.)-(Down(EKeys::S)?1.:0.)+
            PC->GetInputAnalogKeyState(EKeys::Gamepad_LeftY);
        if (FMath::Abs(Amount)>.08) {
            if (Press(EKeys::W)||Press(EKeys::S)) Remember();
            if (Pose.Mode==4) Pose.Spread=FMath::Clamp(Pose.Spread+Amount*Seconds*.63,0.,1.);
            else {
                const double Half=Limit();
                const double Rate=(Modify?.035:.47)*FMath::Max(.3,Half);
                Pose.Offset=FMath::Clamp(Pose.Offset+Amount*Seconds*Rate,-Half,Half);
            }
            bDirty=true;
        }
    }
    if (!Modify || Pose.Mode!=3) {
        Pose.Azimuth+=X*Seconds*49;
        Pose.Elevation+=Y*Seconds*49;
    }
    if (Down(EKeys::RightMouseButton) || Down(EKeys::MiddleMouseButton)) {
        float DX=0,DY=0;
        PC->GetInputMouseDelta(DX,DY);
        if (Down(EKeys::MiddleMouseButton)) {
            const FRotator Look(Pose.Elevation,Pose.Azimuth,0);
            Pose.Pan+=Look.RotateVector(FVector(0,DX,DY))*Bounds().GetExtent().Size()*Pose.Zoom*.003;
        }
        else {Pose.Azimuth+=DX*.27;Pose.Elevation-=DY*.27;}
    }
    Pose.Elevation=FMath::Clamp(Pose.Elevation,-89.8,89.8);
    if (Press(EKeys::MouseScrollUp) || Down(EKeys::Equals)) Pose.Zoom*=.9;
    if (Press(EKeys::MouseScrollDown) || Down(EKeys::Hyphen)) Pose.Zoom/=.9;
    Pose.Zoom=FMath::Clamp(Pose.Zoom,.018,7.);
    float MX=0,MY=0;
    int32 Width=0,Height=0;
    PC->GetViewportSize(Width,Height);
    const double Scale=FMath::Clamp(FMath::Min(Width/1280.,Height/720.),.78,2.5);
    const double W=Width/Scale,H=Height/Scale;
    if (Press(EKeys::LeftMouseButton) && PC->GetMousePosition(MX,MY)) {
        const double U=MX/Scale,V=MY/Scale;
        if (Owner.bShowHud && U>=18 && U<=262 && V>=102 && V<102+34*Parts.Num()) {
            Remember(); Select(FMath::FloorToInt((V-102)/34.));
        }
        else if (Owner.bShowHud && U>21 && U<716 && V>=H-121 && V<H-84) {
            Remember();SetMode(1+FMath::FloorToInt((U-21)/139.));
        }
        else if (Owner.bShowHud && (Pose.Mode==3 || Pose.Mode==4) &&
                 U>=W-281 && U<=W-20 && V>=503 && V<=568) {
            Remember();bSliding=true;
        }
        else if (Owner.bShowHud && Pose.Index && U>=W-280 && V>=365 && V<=433) {
            Remember();
            if (U<W-175) Pose.Layer=(Pose.Layer+1)%Parts[Pose.Index].Layers.Num();
            else Pose.bFilter=!Pose.bFilter;
        }
        else if (!Owner.bShowHud || (V<H-123 && (U>262 || V>389) && (U<W-283 || V>566))) {
            Pointer=FVector2D(MX,MY);
            bPressed=true;
        }
    }
    if (bSliding) {
        if (PC->GetMousePosition(MX,MY)) {
            const double Alpha=FMath::Clamp((MX/Scale-W+267.)/229.,0.,1.);
            if (Pose.Mode==4) Pose.Spread=Alpha;
            else Pose.Offset=(2.*Alpha-1.)*Limit();
            bDirty=true;
        }
        if (!Down(EKeys::LeftMouseButton)) bSliding=false;
    }
    if (bPressed && PC->WasInputKeyJustReleased(EKeys::LeftMouseButton)) {
        bPressed=false;
        FVector Eye,Direction;
        if (PC->GetMousePosition(MX,MY) && (Pointer-FVector2D(MX,MY)).Size()<5 &&
            PC->DeprojectScreenPositionToWorld(MX,MY,Eye,Direction)) {
            const int32 Hit=Pick(Eye,Direction);
            if (Hit>0) {Remember();Select(Hit);}
        }
    }
}
