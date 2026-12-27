#include "SitaraMode.h"
#include "Study.h"
#include "ProceduralMeshComponent.h"
#include "Dom/JsonObject.h"
#include "DynamicRHI.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "FXRenderingUtils.h"
#include "GameFramework/PlayerController.h"
#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"
#include "HAL/PlatformMemory.h"
#include "InputCoreTypes.h"
#include "InputKeyEventArgs.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "RenderTimer.h"
#include "RHIStats.h"
#include "SceneView.h"
#include "SceneViewExtension.h"
#include "Serialization/JsonSerializer.h"
#include "UnrealClient.h"
#include "sitara/api.h"
#include <atomic>

namespace {
// The view is measured after the primary render, before any output scaling.
// The game thread only reads the last completed sample. No readback or fence.
class FFlightRaster final : public FSceneViewExtensionBase
{
public:
    explicit FFlightRaster(const FAutoRegister& Registrar) : FSceneViewExtensionBase(Registrar) {}
    std::atomic<uint32> Size{0},Output{0},Rendered{0};
    std::atomic<uint64> Textures{0},LocalBytes{0};
    virtual void PostRenderView_RenderThread(FRDGBuilder&,FSceneView& View) override {
        if (!View.bIsViewInfo || View.bIsSceneCapture) return;
        const auto Rect=UE::FXRenderingUtils::GetRawViewRectUnsafe(View).Size();
        const auto Out=View.UnscaledViewRect.Size();
        Size=(uint32(Rect.X)<<16)|uint32(Rect.Y);
        Output=(uint32(Out.X)<<16)|uint32(Out.Y);
        if ((Rendered.load()%60)==0) {
            FTextureMemoryStats Stats;
            RHIGetTextureMemoryStats(Stats);
            Textures=Stats.StreamingMemorySize+Stats.NonStreamingMemorySize;
            FRHIMemoryStats Memory;
            RHIGetMemoryStats(Memory);
            LocalBytes=Memory.UsedLocal;
        }
        ++Rendered;
    }
};

struct FSample {
    int64 Tick;
    int32 Point;
    uint32 Drawn,Pixels,Output;
    uint64 Resident,Peak,Textures,Local;
    double Ms,Core,Game,Render,Gpu,Backlog;
    bool Active;
};
struct FInstruction {
    int64 Tick;
    FKey Key;
    FString Label;
    bool Begin=false,End=false;
};

FString CoreText(si_session* Session,uint32 Section) {
    TArray<ANSICHAR> Bytes;
    Bytes.SetNumUninitialized(16384);
    size_t Need=si_read(Session,Section,0,Bytes.GetData(),Bytes.Num());
    if (Need>static_cast<size_t>(Bytes.Num()) && Need<64*1024*1024) {
        Bytes.SetNumUninitialized(int32(Need));
        Need=si_read(Session,Section,0,Bytes.GetData(),Bytes.Num());
    }
    return Need && Need<=static_cast<size_t>(Bytes.Num())?FString(UTF8_TO_TCHAR(Bytes.GetData())):FString();
}

bool Record(const FString& Name,const FString& Data) {
    return !Data.IsEmpty() && FFileHelper::SaveStringToFile(Data,*Name,FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
}

void Stop(const TCHAR* Why) {
    UE_LOG(LogTemp,Error,TEXT("SITARA demonstration stopped: %s"),Why);
    FPlatformMisc::RequestExit(false);
}
}

struct FSitaraRun {
    TSharedPtr<FFlightRaster,ESPMode::ThreadSafe> Raster;
    TArray<FInstruction> Plan;
    TArray<FSample> Frames;
    FString Folder,Views,History;
    int32 Index=0,Beat=0,Cadence=0;
    int64 LastTick=-1,LastLogged=-1;
    double Start=0.,Core=0.;
    bool Running=false,Capture=true;
    uint32 Events=0;
    uint64 CurrentMemory=0,PeakMemory=0;

    void Timing(double Backlog) {
        const double Now=FPlatformTime::Seconds();
        if (Frames.Num()%60==0) {
            const auto Memory=FPlatformMemory::GetStats();
            CurrentMemory=Memory.UsedPhysical;
            PeakMemory=Memory.PeakUsedPhysical;
        }
        if (Start>0) {
            const auto Ms=[](uint32 Cycles){return FPlatformTime::ToMilliseconds(Cycles);};
            Frames.Add(FSample{LastTick,Index,Raster->Rendered.load(),Raster->Size.load(),Raster->Output.load(),
                CurrentMemory,PeakMemory,Raster->Textures.load(),Raster->LocalBytes.load(),(Now-Start)*1000.,
                Core,Ms(GGameThreadTime),Ms(GRenderThreadTime),Ms(RHIGetGPUFrameCycles()),Backlog,Running});
        }
        Start=Now;
        Core=0.;
        Running=false;
    }

    bool Complete(si_session* Session) {
        FString Table=TEXT("tick,point,rendered,width,height,outWidth,outHeight,process,peak,textures,local,ms,core,game,render,gpu,backlog,active\n");
        Table.Reserve(Frames.Num()*139);
        for (const auto& F:Frames) {
            Table.Appendf(TEXT("%lld,%d,%u,%u,%u,%u,%u,%llu,%llu,%llu,%llu,%.6f,%.6f,%.6f,%.6f,%.6f,%.9f,%d\n"),
                static_cast<long long>(F.Tick),F.Point,F.Drawn,F.Pixels>>16,F.Pixels&65535u,F.Output>>16,F.Output&65535u,
                static_cast<unsigned long long>(F.Resident),static_cast<unsigned long long>(F.Peak),
                static_cast<unsigned long long>(F.Textures),static_cast<unsigned long long>(F.Local),
                F.Ms,F.Core,F.Game,F.Render,F.Gpu,F.Backlog,int(F.Active));
        }
        return Record(Folder/TEXT("frames.csv"),Table) && Record(Folder/TEXT("views.jsonl"),Views) &&
            Record(Folder/TEXT("history.jsonl"),History) &&
            Record(Folder/TEXT("events.json"),CoreText(Session,SI_EVENTS)) &&
            Record(Folder/TEXT("commands.json"),CoreText(Session,SI_COMMANDS)) &&
            Record(Folder/TEXT("final.sitara"),CoreText(Session,SI_SAVE));
    }
};

bool ASitaraMode::StartDemo(int32 Cadence) {
    if (Cadence!=30 && Cadence!=60 && Cadence!=144) return false;
    Demo=MakeShared<FSitaraRun>();
    auto& D=*Demo;
    D.Folder=FlightFolder();
    D.Cadence=Cadence;
    D.Capture=!FParse::Param(FCommandLine::Get(),TEXT("SitaraMeasure"));
    TArray<FString> Lines;
    if (!FFileHelper::LoadFileToStringArray(Lines,*(D.Folder/TEXT("run.txt"))) ||
        Lines.IsEmpty() || Lines.Num()>1024) return false;
    for (const FString& Line:Lines) {
        TArray<FString> Columns;
        Line.ParseIntoArrayWS(Columns);
        if (Columns.Num()!=3) return false;
        FInstruction Row;
        if (!LexTryParseString(Row.Tick,*Columns[0]) || Row.Tick<0 ||
            (!D.Plan.IsEmpty() && D.Plan.Last().Tick>Row.Tick)) return false;
        if (Columns[1]!=TEXT("-")) {
            Row.Begin=Columns[1].RemoveFromStart(TEXT("+"));
            Row.End=Columns[1].RemoveFromStart(TEXT("-"));
            Row.Key=FKey(FName(*Columns[1]));
            if (!Row.Key.IsValid() || (Row.Begin && Row.End)) return false;
        }
        Row.Label=Columns[2];
        if (Row.Label.Len()>48) return false;
        for (TCHAR C:Row.Label) if (!FChar::IsAlnum(C) && C!='-') return false;
        D.Plan.Add(MoveTemp(Row));
    }
    D.Raster=FSceneViewExtensions::NewExtension<FFlightRaster>();
    D.Frames.Reserve(Cadence*400);
    UE_LOG(LogTemp,Display,TEXT("SITARA demonstration cadence=%d capture=%d low=%d actions=%d"),
        D.Cadence,int(D.Capture),int(bLow),D.Plan.Num());
    return true;
}

void ASitaraMode::DemoFrame() {
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (!PC || !PC->PlayerInput || !Viewport) { Stop(TEXT("controller unavailable")); return; }
    if (!Viewport->IgnoreInput()) { Stop(TEXT("test viewport accepting outside input")); return; }
    auto& D=*Demo;
    D.Timing(Budget);
    D.LastTick=si_tick(Session);
    // The day-three flight needs about 1110 s under the real clock limits,
    // plus input and capture frames. Keep the shorter demos bounded as before.
    const int DurationLimit=D.Plan.Last().Tick>5000000?1800:900;
    if (D.Frames.Num()>D.Cadence*DurationLimit) { Stop(TEXT("time limit")); return; }
    if (D.Index>=D.Plan.Num()) {
        if (D.Beat++<3) { Present(); return; }
        if (!D.Complete(Session)) { Stop(TEXT("recording failed")); return; }
        UE_LOG(LogTemp,Display,TEXT("SITARA demonstration complete frames=%d rendered=%u"),
            D.Frames.Num(),D.Raster->Rendered.load());
        FPlatformMisc::RequestExit(false);
        return;
    }
    const auto& Next=D.Plan[D.Index];
    if (D.LastTick>Next.Tick) { Stop(TEXT("missed input tick")); return; }
    if (D.LastTick<Next.Tick) {
        if (Title || Files || State->GetNumberField(TEXT("rate"))<=0.) {
            UE_LOG(LogTemp,Error,TEXT("SITARA point %d cannot leave tick %lld: title=%d files=%d rate=%g %s"),D.Index,
                static_cast<long long>(D.LastTick),int(Title.IsValid()),int(Files.IsValid()),
                State->GetNumberField(TEXT("rate")),*Feedback);
            Stop(TEXT("world is stopped"));
            return;
        }
        D.Running=true;
        StepFlight(1.f/D.Cadence,Next.Tick,&D.Core);
        const int64 Now=si_tick(Session);
        const int Interval=Now<19000?20:Now<67000?200:1200;
        if (Now-D.LastLogged>=Interval || D.Events!=si_event_count(Session) || Now==Next.Tick) {
            D.History+=CoreText(Session,SI_SNAPSHOT)+TEXT("\n");
            D.LastLogged=Now;
            D.Events=si_event_count(Session);
        }
        return;
    }
    // A checkpoint only adds display frames with no elapsed simulation input.
    // Its event, screenshot and file I/O are excluded from timed workloads.
    const int K=D.Beat++;
    if (Next.Key.IsValid() && (!K || (K==2 && !Next.Begin && !Next.End))) {
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        const bool Press=K==0 && !Next.End;
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Next.Key,
            Press?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    }
    if (Title) TitleInput(0.); else Input(0.f);
    Present();
    const int Wait=D.Index==0?26:(D.Capture && Next.Label!=TEXT("-")?9:4);
    if (D.Beat<Wait) return;
    if (Next.Label==TEXT("exterior") && (Title || Study || bOnFoot || Files)) {
        Stop(TEXT("unexpected destination from title"));
        return;
    }
    auto Detail=MakeShared<FJsonObject>();
    Detail->SetStringField(TEXT("label"),Next.Label);
    Detail->SetStringField(TEXT("notice"),Feedback);
    Detail->SetNumberField(TEXT("view"),View);
    Detail->SetNumberField(TEXT("point"),D.Index);
    Detail->SetBoolField(TEXT("title"),Title.IsValid());
    Detail->SetBoolField(TEXT("directed"),bDirected);
    Detail->SetBoolField(TEXT("walk"),bOnFoot);
    Detail->SetBoolField(TEXT("seat"),bInCabin);
    Detail->SetBoolField(TEXT("desk"),AtDesk());
    ReportPanels(*Detail,false);
    Detail->SetBoolField(TEXT("guide"),bGuide && !Replay);
    Detail->SetNumberField(TEXT("guideRow"),GuideRow);
    Detail->SetNumberField(TEXT("guideAxis"),GuideAxis);
    Detail->SetNumberField(TEXT("port"),Port);
    Detail->SetBoolField(TEXT("returnDesk"),bReturnDesk && !Replay && !Files);
    Detail->SetNumberField(TEXT("returnRow"),ReturnRow);
    Detail->SetNumberField(TEXT("returnConfirm"),ReturnConfirm);
    Detail->SetNumberField(TEXT("returnValue"),ReturnValue);
    Detail->SetBoolField(TEXT("radio"),bRadio && !Replay);
    Detail->SetBoolField(TEXT("replay"),Replay.IsValid());
    Detail->SetNumberField(TEXT("radioRoute"),RadioRoute);
    Detail->SetBoolField(TEXT("systems"),bSystems);
    Detail->SetBoolField(TEXT("guard"),bBreakerGuard);
    Detail->SetNumberField(TEXT("circuit"),SelectedCircuit());
    Detail->SetBoolField(TEXT("map"),Globe.IsValid());
    Detail->SetBoolField(TEXT("menu"),Files.IsValid());
    Detail->SetNumberField(TEXT("reportPage"),ReportPage());
    Detail->SetNumberField(TEXT("inspect"),Study?Study->Pose.Mode:0);
    if (Study) {
        Detail->SetStringField(TEXT("part"),Study->Parts[Study->Pose.Index].Id);
        Detail->SetStringField(TEXT("problem"),Study->Warning);
        Detail->SetNumberField(TEXT("caps"),Study->Caps);
        Detail->SetNumberField(TEXT("width"),Study->Bounds().GetSize().Y*.01);
        int32 WingCaps=0;
        for (const auto& Piece:Study->Pieces)
            if (Piece.Surface.StartsWith(TEXT("wing"))) WingCaps+=Piece.Caps;
        Detail->SetNumberField(TEXT("wingCaps"),WingCaps);
    }
    FString Info;
    auto Writer=TJsonWriterFactory<TCHAR,TCondensedJsonPrintPolicy<TCHAR>>::Create(&Info);
    FJsonSerializer::Serialize(Detail,Writer);
    D.Views+=TEXT("{\"display\":")+Info+TEXT(",\"state\":")+CoreText(Session,SI_SNAPSHOT)+TEXT("}\n");
    UE_LOG(LogTemp,Display,TEXT("SITARA visit=%d label=%s tick=%lld view=%d notice=%s"),D.Index,
        *Next.Label,static_cast<long long>(D.LastTick),View,*Feedback);
    if (D.Capture && Next.Label!=TEXT("-"))
        FScreenshotRequest::RequestScreenshot(D.Folder/(Next.Label+TEXT(".png")),false,false);
    D.Beat=0;
    ++D.Index;
}

void ASitaraMode::ReportPanels(FJsonObject& Out,bool Escape) const
{
    TArray<TSharedPtr<FJsonValue>> Geometry;
    for (const auto& Name:(Escape?GridOrder:WingOrder)) {
        const auto* Layer=(Escape?Grids:Wings)[Name].Get();
        const auto& Pose=Layer->GetRelativeTransform();
        const FVector P=Pose.GetTranslation()*.01;
        const FQuat Q=Pose.GetRotation();
        auto Row=MakeShared<FJsonObject>();
        Row->SetStringField(TEXT("id"),Name);
        Row->SetBoolField(TEXT("visible"),Layer->IsVisible());
        TArray<TSharedPtr<FJsonValue>> Values;
        for (const double V:{P.Y,P.X,P.Z,Q.W,-Q.Y,-Q.X,-Q.Z})
            Values.Add(MakeShared<FJsonValueNumber>(V));
        Row->SetArrayField(TEXT("pose"),Values);
        Geometry.Add(MakeShared<FJsonValueObject>(Row));
    }
    Out.SetArrayField(Escape?TEXT("grids"):TEXT("wings"),Geometry);
}
