#include "CheckpointLibrary.h"
#include "SitaraMode.h"
#include "Dom/JsonObject.h"
#include "HAL/FileManager.h"
#include "HAL/PlatformFileManager.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonSerializer.h"
#include "sitara/api.h"

namespace SitaraCheckpoints {
namespace {
constexpr int64 Limit=16*1024*1024;
FString Root(const FString& Library) {
    return Library/TEXT("Checkpoints")/UTF8_TO_TCHAR(si_checksum());
}

// Browse only our immutable names. The core validates the recording itself.
// Never use a field from a recording to construct a path on restore.
bool DecodeName(const FString& Folder,const FString& Name,FPoint& P) {
    TArray<FString> Bits;
    FPaths::GetBaseFilename(Name).ParseIntoArray(Bits,TEXT("__"),false);
    FGuid Id;
    if (Bits.Num()!=7 || Bits[0].Len()!=19 || !Bits[0].IsNumeric() ||
        !(Bits[1]==TEXT("live") || Bits[1].StartsWith(TEXT("before-"))) ||
        !Bits[3].IsNumeric() || !Bits[4].IsNumeric() || !Bits[5].IsNumeric() ||
        !FGuid::ParseExact(Bits[6],EGuidFormats::Digits,Id)) return false;
    const int64 Stamp=FCString::Atoi64(*Bits[0]);
    if (Stamp<=0 || Stamp>FDateTime::MaxValue().GetTicks()) return false;
    P.When=FDateTime(Stamp).ToString(TEXT("%Y-%m-%d     %H:%M:%S UTC"));
    P.Before=Bits[1]==TEXT("live")?FString():Bits[1].Mid(7);
    P.Phase=Bits[2].Left(24);
    P.Tick=FCString::Atoi64(*Bits[3]);
    P.Run=FCString::Atoi(*Bits[4]);
    P.Branch=FCString::Atoi(*Bits[5]);
    P.File=Folder/Name;
    return P.Tick>=0 && P.Tick<=12096000 && P.Run && P.Branch;
}

bool Publish(IPlatformFile& Disk,const FString& Folder,const TSharedPtr<FJsonObject>& Data,int64 Stamp) {
    const auto Tape=Data->GetStringField(TEXT("record"));
    if (Tape.Len()==0 || Tape.Len()>Limit || !Tape.StartsWith(TEXT("SITARA-1 ")+FString(UTF8_TO_TCHAR(si_checksum()))+TEXT(" ")))
        return false;
    const auto Type=Data->HasTypedField<EJson::String>(TEXT("before"))?
        TEXT("before-")+Data->GetStringField(TEXT("before")):FString(TEXT("live"));
    // This filename field is for display only. Restoration always reads the
    // protected command stream. Earlier records carry just the flight phase.
    FString Place;
    if (!Data->TryGetStringField(TEXT("work"),Place)) Place=Data->GetStringField(TEXT("phase"));
    const FString Path=Folder/FString::Printf(TEXT("%019lld__%s__%s__%s__%u__%u__%s"),
        static_cast<long long>(Stamp),*Type,*Place,*Data->GetStringField(TEXT("tick")),
        uint32(Data->GetNumberField(TEXT("run"))),uint32(Data->GetNumberField(TEXT("branch"))),
        *FGuid::NewGuid().ToString(EGuidFormats::Digits));
    const FString Part=Path+TEXT(".pending"),Final=Path+TEXT(".sitara");
    if (Disk.FileExists(*Part) || Disk.FileExists(*Final)) return false;
    FTCHARToUTF8 Utf8(*Tape);
    const auto* Bytes=reinterpret_cast<const uint8*>(Utf8.Get());
    bool Saved=false;
    {
        TUniquePtr<IFileHandle> File(Disk.OpenWrite(*Part));
        if (!File) return false;
        Saved=File->Write(Bytes,Utf8.Length()) && File->Flush(true);
    }
    TArray<uint8> Buffer;
    if (!Saved || !FFileHelper::LoadFileToArray(Buffer,*Part) || Buffer.Num()!=Utf8.Length() ||
        FMemory::Memcmp(Buffer.GetData(),Bytes,Buffer.Num())!=0 || !Disk.MoveFile(*Final,*Part)) {
        Disk.DeleteFile(*Part);
        return false;
    }
    return true;
}

// Only compare storage if the flight identity and time match. Retrying
// after a restore can otherwise evict both distinct fallbacks at once.
bool SameBytes(const FPoint& A,const FPoint& B) {
    if (A.Tick!=B.Tick || A.Run!=B.Run || A.Branch!=B.Branch) return false;
    const int64 Size=IFileManager::Get().FileSize(*A.File);
    if (Size<=0 || Size>Limit || Size!=IFileManager::Get().FileSize(*B.File)) return false;
    TArray<uint8> Left,Right;
    return FFileHelper::LoadFileToArray(Left,*A.File) && FFileHelper::LoadFileToArray(Right,*B.File)
        && Left==Right;
}

TArray<FPoint> Scan(const FString& Library) {
    const FString Folder=Root(Library);
    TArray<FString> Names;
    IFileManager::Get().FindFiles(Names,*(Folder/TEXT("*.sitara")),true,false);
    Names.Sort([](const FString& A,const FString& B){return A>B;});
    TArray<FPoint> Points;
    for (const auto& Name:Names) {
        FPoint P;
        if (DecodeName(Folder,Name,P)) Points.Add(MoveTemp(P));
    }
    return Points;
}

bool FlushBatch(const FString& Library,const TArray<FString>& Batch) {
    IPlatformFile& Disk=FPlatformFileManager::Get().GetPlatformFile();
    const FString Folder=Root(Library);
    if (!Disk.CreateDirectoryTree(*Folder)) return false;
    int64 Stamp=FDateTime::UtcNow().GetTicks();
    bool OK=true;
    for (const auto& Json:Batch) {
        TArray<TSharedPtr<FJsonValue>> Entries;
        if (!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Json),Entries)) { OK=false;continue; }
        for(const auto& Entry:Entries)
            if (!Publish(Disk,Folder,Entry->AsObject(),Stamp++)) OK=false;
    }
    // Never rotate manually named files or partial writes. Drop old
    // automatic history only after its replacement has been published.
    if (OK) {
        TArray<FPoint> Live,Before;
        for (const auto& P:Scan(Library)) {
            auto& Lane=P.Before.IsEmpty()?Live:Before;
            const int Keep=P.Before.IsEmpty()?2:4;
            if (Lane.Num()<Keep && !Lane.ContainsByPredicate([&](const FPoint& Q){return SameBytes(P,Q);}))
                Lane.Add(P);
            else if (!Disk.DeleteFile(*P.File)) OK=false;
        }
    }
    return OK;
}
} // namespace

TArray<FPoint> List(const FString& Library) {
    const auto Raw=Scan(Library);
    TArray<FPoint> Result;
    for (const auto& P:Raw) {
        if (P.Before.IsEmpty() && Raw.ContainsByPredicate([&](const FPoint& Q){
            return !Q.Before.IsEmpty() && SameBytes(P,Q);
        })) continue;
        Result.Add(P);
        if (Result.Num()==6) break;
    }
    return Result;
}

FString FPoint::Time() const {
    return FString::Printf(TEXT("%02d:%02d:%02d.%02d"),int(Tick/72000),int(Tick/1200%60),
        int(Tick/20%60),int(Tick%20*5));
}
FString FPoint::Label() const {
    return Before.IsEmpty()?Phase.Left(1).ToUpper()+Phase.Mid(1):TEXT("Before ")+Before.Left(24);
}
bool FPoint::Prepare(si_loader*& Job,FString& Error) const {
    TArray<uint8> Bytes;
    const int64 Size=IFileManager::Get().FileSize(*File);
    if (Size<=0 || Size>Limit || !FFileHelper::LoadFileToArray(Bytes,*File) || Bytes.Num()!=Size) {
        Error=TEXT("Checkpoint unavailable. Select an earlier point.");
        return false;
    }
    const int Code=si_prepare_record(reinterpret_cast<const char*>(Bytes.GetData()),Bytes.Num(),&Job);
    if (Code!=SI_OK) {Error=UTF8_TO_TCHAR(si_message(Code));return false;}
    return true;
}
} // namespace SitaraCheckpoints

bool FSitaraCheckpointQueue::Flush(bool Wait) {
    bool OK=true;
    if (Writer.IsValid()) {
        if (!Wait && !Writer.IsReady()) return true;
        OK=Writer.Get();
        Writer=TFuture<bool>();
    }
    if (Pending.Num()) {
        Writer=Async(EAsyncExecution::ThreadPool,[Folder=Library,Batch=MoveTemp(Pending)](){
            return SitaraCheckpoints::FlushBatch(Folder,Batch);
        });
        QueuedBytes=0;
        if (Wait) {OK=Writer.Get() && OK;Writer=TFuture<bool>();}
    }
    return OK;
}

bool FSitaraCheckpointQueue::Add(FString Batch) {
    if (Batch.IsEmpty()) return false;
    if (Batch==TEXT("[]")) return true;
    QueuedBytes+=Batch.GetAllocatedSize();
    Pending.Add(MoveTemp(Batch));
    return Flush(Pending.Num()>=8 || QueuedBytes>=4*1024*1024);
}

void ASitaraMode::CheckWrites(bool Wait) {
    if (CheckpointQueue && !CheckpointQueue->Flush(Wait))
        Feedback=TEXT("Checkpoint write failed. Use F5 for a manual save.");
}
