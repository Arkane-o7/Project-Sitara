#include "SitaraMode.h"
#include "FlightEvents.h"
#include "Dom/JsonObject.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "GenericPlatform/GenericPlatformInputDeviceMapper.h"
#include "HAL/FileManager.h"
#include "HAL/PlatformFileManager.h"
#include "InputCoreTypes.h"
#include "InputKeyEventArgs.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/JsonSerializer.h"
#include "UnrealClient.h"
#include "sitara/api.h"
#include "sitara/data.hpp"

namespace {
constexpr int64 RecordLimit=16*1024*1024;
si_session* NewFlight(uint32 Run) {
    return si_open(SI_ABI,si_scenario(),si_revision(),si_checksum(),sitara::data::seed,
                   Run,SI_CAP_TRAJECTORY|SI_CAP_REPLAY);
}
FString RecordName(const FString& Name) {
    // File labels are for browsing only. Use the core to validate every field on load.
    TArray<FString> Fields;
    FPaths::GetBaseFilename(Name).ParseIntoArray(Fields,TEXT("__"));
    if (Fields.Num()!=6) return Name.Left(53);
    return Fields[0].Left(19)+TEXT(" UTC       ")+Fields[1]+TEXT("       ")+Fields[2]+TEXT(" s       B")+Fields[3];
}
bool ReadBytes(const FString& File,TArray<uint8>& Bytes) {
    const int64 Length=IFileManager::Get().FileSize(*File);
    return Length>0 && Length<=RecordLimit && FFileHelper::LoadFileToArray(Bytes,*File) && Bytes.Num()==Length;
}
}

struct FSitaraFiles {
    enum class EPage { Menu, Load, Restart, HighArc, Report, Revisit };
    EPage Page=EPage::Menu;
    int Choice=0;
    FString Status;
    TArray<FString> Names;
    struct FLogRow { FString When, Name, Phase; };
    TArray<FLogRow> Log;
    TArray<FString> Transfers;
    int32 Offset=-1;
    static constexpr int32 PageSize=8;
    void Report(const si_session* Source,const TSharedPtr<FJsonObject>& State) {
        Page=EPage::Report;
        Offset=-1;
        Log.Reset();
        Status.Reset();
        Transfers.Reset();
        TArray<TSharedPtr<FJsonValue>> Events;
        if (!SitaraEvents::ReadAll(Source,Events)) {
            Status=TEXT("The flight log could not be read.");
            return;
        }
        const int64 Zero=State->HasTypedField<EJson::String>(TEXT("releaseTick"))?
            FCString::Atoi64(*State->GetStringField(TEXT("releaseTick"))):0;
        for(const auto& Item:Events) {
            const auto Event=Item->AsObject();
            auto Kind=Event->GetStringField(TEXT("kind"));
            const auto Time=SitaraEvents::Moment(FCString::Atoi64(*Event->GetStringField(TEXT("tick")))-Zero);
            if(Kind==TEXT("crew-received")) {
                const auto Id=int(Event->GetNumberField(TEXT("value")));
                const auto Seat=Id==1?TEXT("Left"):Id==2?TEXT("Centre"):TEXT("Right");
                Transfers.Add(FString::Printf(TEXT("%-9s     %s"),Seat,*Time));
                Kind=FString::Printf(TEXT("Crew received    /    %s seat"),Seat);
            }
            Log.Add({Time,Kind.Replace(TEXT("-"),TEXT(" ")),Event->GetStringField(TEXT("after"))});
        }
    }
    void Browse(const FString& Folder) {
        Page=EPage::Load;
        Names.Reset();
        IFileManager::Get().FindFiles(Names,*(Folder/TEXT("*.sitara")),true,false);
        Names.Sort([](const FString& A,const FString& B){return A>B;});
        Choice=0;
        Status=Names.IsEmpty()?TEXT("No recordings on this device yet."):FString{};
    }
    const TCHAR* PageName() const {
        switch(Page) {
            case EPage::Load: return TEXT("load");
            case EPage::Report: return TEXT("report");
            case EPage::Revisit: return TEXT("revisit");
            case EPage::Restart: return TEXT("restart");
            case EPage::HighArc: return TEXT("exercise");
            default: return TEXT("menu");
        }
    }
};

FString ASitaraMode::FlightFolder() const {
    return TestLibrary.IsEmpty()?FPaths::ProjectSavedDir()/TEXT("Flights"):
        FPaths::ProjectSavedDir()/TEXT("Screenshots")/TestLibrary;
}

bool ASitaraMode::WriteRecording(FString& Status,const si_session* Original) const {
    const double SaveStart=FPlatformTime::Seconds();
    const si_session* Source=Original?Original:Session;
    const size_t Size=si_read(Source,SI_SAVE,0,nullptr,0);
    Status=TEXT("Cannot read this flight. Earlier recordings are unchanged.");
    if (Size<2 || Size>RecordLimit+1) return false;
    TSharedPtr<FJsonObject> Info=State;
    if (Original) {
        const auto Count=si_read(Source,SI_SNAPSHOT,0,nullptr,0);
        if (!Count || Count>RecordLimit) return false;
        TArray<char> Data;
        Data.SetNumUninitialized(static_cast<int>(Count));
        if (si_read(Source,SI_SNAPSHOT,0,Data.GetData(),Count)!=Count) return false;
        Info.Reset();
        const auto Reader=TJsonReaderFactory<>::Create(FString(UTF8_TO_TCHAR(Data.GetData())));
        if (!FJsonSerializer::Deserialize(Reader,Info) || !Info) return false;
    }
    TArray<uint8> Bytes;
    Bytes.SetNumUninitialized(static_cast<int32>(Size));
    if (si_read(Source,SI_SAVE,0,reinterpret_cast<char*>(Bytes.GetData()),Size)!=Size) return false;
    Bytes.Pop(EAllowShrinking::No);
    const double SerializedAt=FPlatformTime::Seconds();
    IPlatformFile& Disk=FPlatformFileManager::Get().GetPlatformFile();
    const auto Folder=FlightFolder();
    Status=TEXT("Cannot save to disk. Earlier recordings are unchanged.");
    if (!Disk.CreateDirectoryTree(*Folder)) return false;

    // Immutable files. Flush and verify a private sibling before exposing a recording.
    const auto Now=FDateTime::UtcNow();
    const FString Stem=Folder/FString::Printf(TEXT("%s-%07d__%s__%.2f__%u__%s__%s"),
        *Now.ToString(TEXT("%Y-%m-%d %H-%M-%S")),int(Now.GetTicks()%10000000),
        *Info->GetStringField(TEXT("phase")),Info->GetNumberField(TEXT("world")),
        uint32(Info->GetNumberField(TEXT("branch"))),*Info->GetStringField(TEXT("model")).Left(12),
        *FGuid::NewGuid().ToString(EGuidFormats::Digits));
    const FString Part=Stem+TEXT(".pending"), Final=Stem+TEXT(".sitara");
    if (Disk.FileExists(*Part) || Disk.FileExists(*Final)) return false;
    double WrittenAt,FlushedAt;
    {
        TUniquePtr<IFileHandle> Handle(Disk.OpenWrite(*Part));
        if (!Handle || !Handle->Write(Bytes.GetData(),Bytes.Num())) return false;
        WrittenAt=FPlatformTime::Seconds();
        if (!Handle->Flush(true)) return false;
        FlushedAt=FPlatformTime::Seconds();
    }
    TArray<uint8> Actual;
    if (!ReadBytes(Part,Actual) || Actual!=Bytes) return false;
    const double CheckedAt=FPlatformTime::Seconds();
    if (!Disk.MoveFile(*Final,*Part)) return false;
    const double PublishedAt=FPlatformTime::Seconds();
    if (Demo || PublishedAt-SaveStart>.03)
        UE_LOG(LogTemp,Display,TEXT("SITARA save bytes=%d ms serialize=%.3f setupWrite=%.3f flush=%.3f closeVerify=%.3f rename=%.3f"),
            Bytes.Num(),(SerializedAt-SaveStart)*1000.,(WrittenAt-SerializedAt)*1000.,(FlushedAt-WrittenAt)*1000.,
            (CheckedAt-FlushedAt)*1000.,(PublishedAt-CheckedAt)*1000.);
    Status=FString::Printf(TEXT("Saved   /   %s   /   %.2f s range time"),
        *Info->GetStringField(TEXT("phase")),Info->GetNumberField(TEXT("world")));
    return true;
}

void ASitaraMode::ReplaceFlight(si_session* Next) {
    if (Study) ToggleStudy();
    Globe.Reset();
    Files.Reset();
    FrozenPlot.Reset();
    if (Session!=Next) si_close(Session);
    Session=Next;
    LastEvent=0;
    LastPanelTick=-1;
    LastPanelEvent=0;
    Budget=EndNotice=0;
    bDirected=bCatchingUp=bScrubPrompt=bShowRig=bMixOpen=false;
    bGuide=false;
    GuideRow=0;
    GuideAxis=1;
    bSystems=bBreakerGuard=false;
    Feedback.Reset();
    bResetReceiver=bShowHud=true;
    View=Port=CrewLens=0;
    WorkStep=0;
    ResetWorkView(0);
    Azimuth=194; Elevation=-14; Pitch=-5;
    Heading=Pan=Nod=ServiceAzimuth=ServiceTilt=0;
    Zoom=ServiceZoom=FlightZoom=1;
    Cursor=0;
    bRoom=false;
    Sync();
    const int DeskRole=int(State->GetNumberField(TEXT("role")));
    Channel=DeskRole==SI_DYNAMICS?5:(DeskRole==SI_CREW_SYSTEMS || DeskRole==SI_WEATHER)?8:6;
    bTrackOrbit=false;
    bRadio=int(State->GetNumberField(TEXT("role")))==SI_COMMS;
    RadioRoute=int(State->GetObjectField(TEXT("network"))->GetNumberField(TEXT("route")));
    bReturnDesk=State->HasTypedField<EJson::Object>(TEXT("returnDesk")) &&
        (int(State->GetNumberField(TEXT("role")))==SI_RECOVERY || State->GetStringField(TEXT("phase"))==TEXT("recovered"));
    ReturnRow=0;
    ReturnDial=ReturnConfirm=-1;
    SetReplayMouse(bRadio || bReturnDesk || AtYard());
    const auto Access=State->GetObjectField(TEXT("access"));
    bInCabin=State->GetBoolField(TEXT("boarded")) && Access->GetBoolField(TEXT("manual"));
    bOnFoot=!AtYard() && State->GetStringField(TEXT("phase"))==TEXT("pad") && !State->GetBoolField(TEXT("boarded")) &&
        (Access->GetNumberField(TEXT("direction"))!=0 || Access->GetArrayField(TEXT("feet"))[2]->AsNumber()>0.);
    if (InField()) {
        bOnFoot=true;
        FaceMark();
    }
}

bool ASitaraMode::PrepareLatest(si_loader*& Job,FString& Error) {
    FSitaraFiles List;
    List.Browse(FlightFolder());
    TArray<uint8> Bytes;
    if (List.Names.IsEmpty() || !ReadBytes(FlightFolder()/List.Names[0],Bytes)) {
        Error=TEXT("The latest recording is missing or damaged.");
        return false;
    }
    const int Result=si_prepare_record(reinterpret_cast<const char*>(Bytes.GetData()),Bytes.Num(),&Job);
    if (Result!=SI_OK) {Error=UTF8_TO_TCHAR(si_message(Result));return false;}
    return true;
}

bool ASitaraMode::FreshMission(FString& Error) {
    auto* Fresh=NewFlight(1+uint32(State->GetNumberField(TEXT("run"))));
    if (!Fresh) {Error=TEXT("Could not start the rehearsal.");return false;}
    ReplaceFlight(Fresh);
    return true;
}

int32 ASitaraMode::ReportPage() const {
    return Files && Files->Page==FSitaraFiles::EPage::Report?Files->Offset:-2;
}

void ASitaraMode::OpenFlightReport() {
    Files=MakeShared<FSitaraFiles>();
    Files->Report(Session,State);
}

bool ASitaraMode::FileInput(APlayerController* PC) {
    using Page=FSitaraFiles::EPage;
    auto Hit=[&](const FKey& Key){return PC->WasInputKeyJustPressed(Key);};
    const bool Toggle=Hit(EKeys::U)||Hit(EKeys::Gamepad_LeftThumbstick);
    const bool Save=Hit(EKeys::F5),Load=Hit(EKeys::F9);
    const bool Report=Hit(EKeys::F6);
    if (!Files && !Toggle && !Save && !Load && !Report) return false;
    if (Files && Toggle) {Files.Reset();return true;}
    if (Report) {
        if (Files && Files->Page==Page::Report) Files.Reset();
        else OpenFlightReport();
        return true;
    }
    if (!Files) Files=MakeShared<FSitaraFiles>();
    auto& Menu=*Files;
    if (Save) {
        Menu.Page=Page::Menu;
        Menu.Choice=0;
        WriteRecording(Menu.Status);
        return true;
    }
    if (Load) {Menu.Browse(FlightFolder());return true;}
    if (Toggle) return true;
    if (Menu.Page==Page::Menu && Hit(EKeys::J)) {
        Files.Reset();
        OpenTitle(true);
        ShowCheckpoints();
        return true;
    }
    if (Menu.Page==Page::Menu && (Hit(EKeys::Home) || Hit(EKeys::Gamepad_FaceButton_Top))) {
        Files.Reset();
        OpenTitle(true);
        return true;
    }
    if (Hit(EKeys::Escape) || Hit(EKeys::Gamepad_FaceButton_Right) || Hit(EKeys::BackSpace)) {
        if (Menu.Page==Page::Menu || Menu.Page==Page::Load) Files.Reset();
        else if (Menu.Page==Page::Revisit) {Menu.Page=Page::Report;Menu.Status.Reset();}
        else Menu=FSitaraFiles{};
        return true;
    }
    if (Menu.Page==Page::Report && Menu.Offset<0 && (Hit(EKeys::R)||Hit(EKeys::Gamepad_FaceButton_Top))
        && State->HasTypedField<EJson::Object>(TEXT("escape"))
        && State->GetObjectField(TEXT("escape"))->GetBoolField(TEXT("canRevisit"))) {
        Menu.Page=Page::Revisit;
        Menu.Status.Reset();
        return true;
    }
    const bool Up=Hit(EKeys::Up)||Hit(EKeys::Gamepad_DPad_Up);
    const bool Down=Hit(EKeys::Down)||Hit(EKeys::Gamepad_DPad_Down);
    if (Menu.Page==Page::Report && !Menu.Log.IsEmpty()) {
        constexpr int Lines=FSitaraFiles::PageSize;
        const int Last=((Menu.Log.Num()-1)/Lines)*Lines;
        if (Hit(EKeys::Right)||Hit(EKeys::Gamepad_DPad_Right)) Menu.Offset=0;
        if (Hit(EKeys::Left)||Hit(EKeys::Gamepad_DPad_Left)) Menu.Offset=-1;
        if (Menu.Offset>=0) {
            if (Up || Hit(EKeys::PageUp)) Menu.Offset=FMath::Max(0,Menu.Offset-Lines);
            if (Down || Hit(EKeys::PageDown)) Menu.Offset=FMath::Min(Last,Menu.Offset+Lines);
            if (Hit(EKeys::Home)) Menu.Offset=0;
            if (Hit(EKeys::End)) Menu.Offset=Last;
        }
    }
    const int Rows=Menu.Page==Page::Menu?8:Menu.Page==Page::Load?Menu.Names.Num():0;
    if (Rows && (Down||Up)) {
        Menu.Choice=(Menu.Choice+int(Down)-int(Up)+Rows)%Rows;
        Menu.Status.Reset();
    }
    if (!Hit(EKeys::Enter) && !Hit(EKeys::Gamepad_FaceButton_Bottom)) return true;
    if (Menu.Page==Page::Menu) {
        switch(Menu.Choice) {
            case 0: Files.Reset();break;
            case 1: WriteRecording(Menu.Status);Menu.Choice=0;break;
            case 2: Menu.Browse(FlightFolder());break;
            case 3: Files.Reset();OpenTitle(true);ShowCheckpoints();break;
            case 4: Menu.Report(Session,State);break;
            case 5: OpenReplay();break;
            default:
                Menu.Page=Menu.Choice==6?Page::Restart:Page::HighArc;
                Menu.Status.Reset();
                break;
        }
        return true;
    }
    if (Menu.Page==Page::Report) {Files.Reset();return true;}
    if (Menu.Page==Page::Load) {
        if (Menu.Names.IsEmpty()) return true;
        TArray<uint8> Bytes;
        if (!ReadBytes(FlightFolder()/Menu.Names[Menu.Choice],Bytes)) {
            Menu.Status=TEXT("Recording missing, too large or damaged.");
            return true;
        }
        const auto Result=si_restore(Session,reinterpret_cast<const char*>(Bytes.GetData()),Bytes.Num());
        if (Result!=SI_OK) {Menu.Status=UTF8_TO_TCHAR(si_message(Result));return true;}
        // The core swaps in a fully replayed candidate only after a successful read.
        ReplaceFlight(Session);
        return true;
    }
    if (Menu.Page==Page::Revisit) {
        auto* Child=si_revisit_escape(Session,NextBranchId());
        if (!Child) {Menu.Status=TEXT("Could not restore the hold. The flight is intact.");return true;}
        if (!WriteRecording(Menu.Status)) {si_close(Child);return true;}
        ReplaceFlight(Child);
        return true;
    }
    auto* Fresh=NewFlight(1+uint32(State->GetNumberField(TEXT("run"))));
    if (!Fresh) {Menu.Status=TEXT("Could not start a new flight.");return true;}
    if (Menu.Page==Page::HighArc &&
        (si_send(Fresh,0,1,SI_INSTRUCTOR,SI_RANGE,SI_PITCH_FAULT,7.7)!=SI_OK ||
         si_send(Fresh,0,2,SI_INSTRUCTOR,SI_UPPER,SI_CUTOFF,680)!=SI_OK)) {
        si_close(Fresh);
        Menu.Status=TEXT("This build cannot arm the requested exercise.");
        return true;
    }
    ReplaceFlight(Fresh);
    return true;
}

void ASitaraHUD::DrawFiles(ASitaraMode& Mode) {
    using Page=FSitaraFiles::EPage;
    auto& Menu=*Mode.Files;
    auto& F=Mode.State;
    const float S=FMath::Min(Canvas->SizeX/1140.f,Canvas->SizeY/680.f);
    const float X=(Canvas->SizeX-760*S)*.5f,Y=(Canvas->SizeY-482*S)*.5f;
    const FLinearColor Ink(.004,.011,.021,.976),Paper(.9,.95,1),Orange(1,.45,.13),
        Blue(.33,.56,.71),Ice(.19,.84,.87),Row(.011,.036,.054);
    auto Rect=[&](float L,float T,float W,float H,FLinearColor Colour){
        DrawRect(Colour,X+L*S,Y+T*S,W*S,H*S);
    };
    auto Text=[&](float L,float T,const FString& Value,FLinearColor Colour,float Size=1.f){
        DrawText(Value,Colour,X+L*S,Y+T*S,GEngine->GetMediumFont(),Size*S);
    };
    DrawRect(FLinearColor(0,.003,.008,.5),0,0,Canvas->SizeX,Canvas->SizeY);
    Rect(0,0,760,482,Ink);
    Rect(0,0,120,3,Orange);
    Text(28,22,Mode.PanelName+TEXT("      /      GAGANYAAN REHEARSAL"),Orange,1.05);
    Text(545,22,TEXT("CLOCK SUSPENDED"),Ice);
    auto Option=[&](int Id,int Slot,const FString& Name,const FString& Key){
        const bool Selected=Id==Menu.Choice;
        const auto PageNow=Menu.Page;
        const float Top=105+Slot*(PageNow==Page::Menu?36:45);
        Rect(24,Top,712,34,Selected?FLinearColor(.145,.065,.028):Row);
        if (Selected) Rect(24,Top,3,34,Orange);
        Text(40,Top+7,Name,Selected?Orange:Paper,1.06);
        Text(645,Top+7,Key,Selected?Paper:Blue);
    };
    const auto PageNow=Menu.Page;
    const bool Confirm=PageNow==Page::Restart || PageNow==Page::HighArc;
    if (PageNow==Page::Menu) {
        Text(28,61,TEXT("Flight"),Paper,1.85f);
        Text(258,74,FString::Printf(TEXT("%s     /     %.2f s range time     /     Branch %d"),
            *F->GetStringField(TEXT("phase")).ToUpper(),F->GetNumberField(TEXT("world")),
            int(F->GetNumberField(TEXT("branch")))),Blue,1.05f);
        Option(0,0,TEXT("Return to flight"),TEXT("U"));
        Option(1,1,TEXT("Save a new recording"),TEXT("F5"));
        Option(2,2,TEXT("Open a recording"),TEXT("F9"));
        Option(3,3,TEXT("Automatic checkpoints"),TEXT("J"));
        Option(4,4,TEXT("Flight report"),TEXT("F6"));
        Option(5,5,TEXT("Replay this flight"),TEXT("F8"));
        Option(6,6,TEXT("Restart rehearsal"),TEXT(""));
        Option(7,7,TEXT("Try a high, short ascent"),TEXT("Test"));
        if(Menu.Status.IsEmpty()) Text(30,396,TEXT("Home    Title screen        /        Your current flight will stay suspended."),Blue);
    } else if (PageNow==Page::Report && Menu.Offset>=0) {
        const int Total=Menu.Log.Num();
        Text(28,57,TEXT("Flight log"),Paper,1.75f);
        Text(460,66,FString::Printf(TEXT("Events    %d to %d    /    %d"),
            Total-Menu.Offset,FMath::Max(1,Total-Menu.Offset-Menu.PageSize+1),Total),Ice);
        Text(40,116,F->HasTypedField<EJson::String>(TEXT("releaseTick"))?TEXT("MISSION TIME"):TEXT("RANGE TIME"),Blue);
        Text(228,116,TEXT("EVENT"),Blue);
        Text(581,116,TEXT("PHASE"),Blue);
        for(int I=0;I<Menu.PageSize && I+Menu.Offset<Total;++I) {
            const auto& E=Menu.Log[Total-Menu.Offset-I-1];
            const int Line=146+I*33;
            if(!(I%2)) Rect(24,Line-5,712,30,Row);
            Text(40,Line,E.When,Blue);
            Text(228,Line,E.Name,Paper,1.03f);
            Text(581,Line,E.Phase,Ice);
        }
    } else if (PageNow==Page::Report) {
        const auto Phase=F->GetStringField(TEXT("phase"));
        const auto Cause=F->GetStringField(TEXT("cause"));
        const bool Passed=Phase==TEXT("orbit"),Failed=Phase==TEXT("failed"),Scrub=Phase==TEXT("scrub");
        const bool Recovered=Phase==TEXT("recovered");
        const auto Escape=F->HasTypedField<EJson::Object>(TEXT("escape"))?
            F->GetObjectField(TEXT("escape")):TSharedPtr<FJsonObject>();
        const bool Aborted=Escape && Escape->HasTypedField<EJson::String>(TEXT("fired"));
        const bool Late=F->GetNumberField(TEXT("turns"))>=1. && !Passed;
        const bool Cut=F->HasTypedField<EJson::Number>(TEXT("cutoff"));
        const bool Miss=Failed && Cause==TEXT("surface-intersection");
        const auto Heading=Recovered?TEXT("Crew recovered"):Passed?TEXT("Orbit verified"):Miss?TEXT("Insertion failed"):
            Failed?TEXT("Flight ended"):Scrub?TEXT("Count scrubbed"):Aborted?TEXT("Pad escape"):Late?TEXT("Return in progress"):TEXT("Flight in progress");
        Text(28,57,Heading,Failed||Scrub?Orange:Paper,1.75f);
        const auto Time=SitaraEvents::Moment(FMath::RoundToInt64(20.*F->GetNumberField(TEXT("met"))));
        Text(449,68,FString::Printf(TEXT("T%s%s    /    Branch %d"),Time.StartsWith(TEXT("-"))?TEXT(""):TEXT("+"),
            *Time,int(F->GetNumberField(TEXT("branch")))),Blue);
        FString Reason=TEXT("Keep both apsides at 380 to 420 km through one unpowered revolution.");
        if (Scrub) Reason=TEXT("The flight director cancelled the count. Restart to make another attempt.");
        else if (Aborted && Cause==TEXT("land-impact"))
            Reason=TEXT("The capsule reached land. Offshore recovery was unavailable.");
        else if (Failed) Reason=Miss?TEXT("The path intersects Earth. Orbital speed was insufficient for a safe perigee."):
            TEXT("Flight ended    /    ")+Cause.Replace(TEXT("-"),TEXT(" "));
        else if (Recovered) Reason=TEXT("All three crew reached the ship. Select the flight log to review the handovers.");
        else if (Aborted) Reason=TEXT("The launch vehicle stayed on the pad. Recover all three crew members.");
        else if (Phase==TEXT("countdown") && Escape) Reason=TEXT("The launcher is restrained. The crew can command escape until ignition.");
        else if (Late) Reason=TEXT("The crew completed the orbit check. Open the log to review the return.");
        else if (Passed) Reason=TEXT("Both apsides stayed inside the 380 to 420 km band through one unpowered turn.");
        Text(30,112,Reason,Failed?Orange:Ice,1.06f);
        Rect(24,151,360,216,Row);
        Rect(390,151,346,216,Row);
        const auto Number=[&](int Left,int Top,const TCHAR* Label,const FString& Value) {
            Text(Left,Top,Label,Blue);
            Text(Left+130,Top,Value,Paper,1.07);
        };
        const auto Km=[&](const TCHAR* Key) {
            return F->HasTypedField<EJson::Number>(Key)?
                FString::Printf(TEXT("%.3f km"),F->GetNumberField(Key)*.001):FString(TEXT("Unbound"));
        };
        if (Recovered) {
            Text(40,165,TEXT("WATER CONTACT    /    REHEARSAL"),Blue);
            Text(407,165,TEXT("ABOARD SHIP    /    MISSION TIME"),Blue);
            const auto Sea=F->GetObjectField(TEXT("sea"));
            const auto Hit=Sea->GetObjectField(TEXT("strike"));
            const auto Spot=[&](const TCHAR* Key,const TCHAR* Positive,const TCHAR* Negative) {
                const double V=Hit->GetNumberField(Key);
                return FString::Printf(TEXT("%.4f° %s"),FMath::Abs(V),V<0?Negative:Positive);
            };
            Number(40,198,TEXT("Latitude"),Spot(TEXT("latitude"),TEXT("N"),TEXT("S")));
            Number(40,225,TEXT("Longitude"),Spot(TEXT("longitude"),TEXT("E"),TEXT("W")));
            if (Aborted) Number(40,252,TEXT("Escape peak"),FString::Printf(TEXT("%.2f g"),Escape->GetNumberField(TEXT("peakLoad"))));
            else Number(40,252,TEXT("Entry peak"),FString::Printf(TEXT("%.2f g"),F->GetObjectField(TEXT("entry"))->GetNumberField(TEXT("maxG"))));
            Number(40,279,TEXT("Water peak"),FString::Printf(TEXT("%.2f g"),Sea->GetObjectField(TEXT("water"))->GetNumberField(TEXT("peakG"))));
            const auto Elapsed=FCString::Atoi64(*F->GetStringField(TEXT("tick")))-FCString::Atoi64(*Sea->GetStringField(TEXT("touch")));
            Number(40,306,TEXT("Recovery"),SitaraEvents::Moment(Elapsed));
            Number(40,333,TEXT("Battery"),FString::Printf(TEXT("%.1f%%"),100.*F->GetObjectField(TEXT("habitat"))->GetNumberField(TEXT("charge"))));
            for(int I=0;I<Menu.Transfers.Num();++I) Text(407,198+I*31,Menu.Transfers[I],Paper,1.06);
            Text(407,302,FString::Printf(TEXT("%d / 3 crew received"),Menu.Transfers.Num()),Ice,1.16);
            Text(407,334,FString::Printf(TEXT("%d events    /    %d commands"),Menu.Log.Num(),int(F->GetNumberField(TEXT("sequence")))),Blue);
        } else if (Aborted) {
            Text(40,165,TEXT("CAPSULE    /    ESCAPE FLIGHT"),Blue);
            Text(407,165,TEXT("LAUNCH VEHICLE    /    RESTRAINED"),Blue);
            Number(40,198,TEXT("Altitude"),Km(TEXT("altitude")));
            Number(40,225,TEXT("Climb rate"),FString::Printf(TEXT("%.1f m/s"),F->GetNumberField(TEXT("vertical"))));
            Number(40,252,TEXT("Peak height"),FString::Printf(TEXT("%.1f m"),Escape->GetNumberField(TEXT("peakAltitude"))));
            const auto Optional=[&](const TCHAR* Key,double Scale,const TCHAR* Unit) {
                if(!Escape->HasTypedField<EJson::Number>(Key)) return FString(TEXT("Pending"));
                return FString::Printf(TEXT("%.2f %s"),Escape->GetNumberField(Key)*Scale,Unit);
            };
            Number(40,279,TEXT("Escape peak"),Optional(TEXT("peakLoad"),1.,TEXT("g")));
            Number(40,306,TEXT("Split pressure"),Optional(TEXT("splitPressure"),.001,TEXT("kPa")));
            Number(40,333,TEXT("Battery"),FString::Printf(TEXT("%.1f%%"),100.*F->GetObjectField(TEXT("habitat"))->GetNumberField(TEXT("charge"))));
            Number(407,198,TEXT("Count held"),FString::Printf(TEXT("T-%.2f s"),F->GetNumberField(TEXT("countdown"))));
            Number(407,225,TEXT("Wing margin"),Optional(TEXT("wingMargin"),1000.,TEXT("mm")));
            Number(407,252,TEXT("Shell margin"),Optional(TEXT("crewMargin"),1000.,TEXT("mm")));
            Number(407,279,TEXT("Grid stroke"),FString::Printf(TEXT("%.1f%%"),100.*Escape->GetNumberField(TEXT("grids"))));
            Number(407,306,TEXT("Breakaway"),Optional(TEXT("supportSeconds"),1000.,TEXT("ms")));
            Number(407,333,TEXT("Commands"),FString::FromInt(int(F->GetNumberField(TEXT("sequence")))));
        } else {
            Text(40,165,TEXT("OSCULATING    /    SPHERE"),Blue);
            Text(407,165,TEXT("PROPELLANT    /    LEFT AND INITIAL"),Blue);
            Number(40,198,TEXT("Altitude"),Km(TEXT("altitude")));
            Number(40,225,TEXT("Inertial speed"),FString::Printf(TEXT("%.1f m/s"),F->GetNumberField(TEXT("speed"))));
            Number(40,252,TEXT("Perigee"),Km(TEXT("perigee")));
            Number(40,279,TEXT("Apogee"),Km(TEXT("apogee")));
            Number(40,306,TEXT("Quiet turns"),FString::Printf(TEXT("%.6f"),F->GetNumberField(TEXT("turns"))));
            Number(40,333,TEXT("Band now"),F->GetBoolField(TEXT("inBand"))?TEXT("Inside"):TEXT("Outside"));
            int YLine=193;
            for (const auto& Item:F->GetArrayField(TEXT("parts"))) {
                const auto Part=Item->AsObject();
                const double Initial=Part->GetNumberField(TEXT("initial"));
                if (Initial<=0) continue;
                const auto Id=Part->GetStringField(TEXT("id"));
                Text(407,YLine,Id,Blue);
                Text(493,YLine,FString::Printf(TEXT("%.1f / %.1f kg"),
                    Part->GetNumberField(TEXT("propellant")),Initial),Paper,1.05);
                // Reserve the eighth line for pressure and acceleration.
                // The escape system is the seventh propellant entry.
                YLine+=20;
            }
            Text(407,338,FString::Printf(TEXT("Peak   %.2f kPa    /    %.2f g"),
                F->GetNumberField(TEXT("peakQ"))*.001,F->GetNumberField(TEXT("peakG"))),Blue);
        }
        if (Aborted && Escape->GetBoolField(TEXT("canRevisit")))
            Text(30,386,TEXT("R  /  Y       Return to the escape decision"),Ice,1.1f);
        else if (Aborted) Text(30,386,TEXT("Pad escape    /    Estimated motor curves and clearance envelopes"),Blue);
        else if (Cut) Text(30,386,FString::Printf(TEXT("TEST    /    Pitch bias %+.1f deg    /    Commanded upper cutoff at T+%.1f s"),
            F->GetNumberField(TEXT("pitchFaultDeg")),F->GetNumberField(TEXT("cutoff"))),Orange);
        else if (F->HasTypedField<EJson::Number>(TEXT("coastMin")))
            Text(30,386,TEXT("Apsis range during orbit check    /    ")+Km(TEXT("coastMin"))+
                TEXT("    to    ")+Km(TEXT("coastMax")),Ice);
        else Text(30,386,TEXT("Nominal rehearsal    /    Reconstructed vehicle and control laws"),Blue);
    } else if (PageNow==Page::Load) {
        Text(28,61,TEXT("Recordings"),Paper,1.85f);
        if (Menu.Names.Num()) Text(620,74,FString::Printf(TEXT("%d   /   %d"),
            Menu.Choice+1,Menu.Names.Num()),Ice);
        const int First=FMath::Clamp(Menu.Choice-2,0,FMath::Max(0,Menu.Names.Num()-5));
        for (int I=First;I<FMath::Min(First+5,Menu.Names.Num());++I) {
            const auto& Name=Menu.Names[I];
            const FString Model=FString(UTF8_TO_TCHAR(si_checksum())).Left(12);
            Option(I,I-First,RecordName(Name),Name.Contains(Model)?TEXT(""):TEXT("Check"));
        }
        Text(30,364,TEXT("Opening a recording replaces your unsaved flight. F5 saves it first."),Orange);
    } else if (PageNow==Page::Revisit) {
        Text(28,61,TEXT("Return to the escape decision?"),Paper,1.7f);
        Text(40,146,TEXT("Save this flight, then start a new branch just before the escape order."),Paper,1.04f);
        Text(40,186,TEXT("The countdown will be on hold. The crew and wind settings carry over."),Blue);
        Text(40,257,TEXT("H     Resume the count             N     Review the escape controls"),Ice);
        Text(40,303,TEXT("F9    Open saved flights to revisit the original outcome."),Blue);
    } else {
        const bool Fault=PageNow==Page::HighArc;
        Text(28,61,Fault?TEXT("High arc exercise"):TEXT("Restart rehearsal?"),Paper,1.85f);
        Text(30,133,TEXT("This starts a new flight from the pad. Unsaved progress will be lost."),Orange,1.08);
        Text(30,168,TEXT("Saved recordings stay on this device."),Paper,1.08);
        Rect(24,217,712,122,Row);
        if (Fault) {
            Text(40,235,TEXT("INSTRUCTOR EXERCISE    /    FICTIONAL"),Ice);
            Text(40,265,TEXT("Pitch trim bias +7.7 degrees. Upper stage cuts off at T+680 s."),Paper,1.1);
            Text(40,300,TEXT("Check both apsides on the map. Height alone cannot establish orbit."),Blue);
        } else {
            Text(40,235,TEXT("DEFAULT    /    SECOND LAUNCH PAD"),Ice);
            Text(40,265,TEXT("Restart with the original model, default seed and no injected faults."),Paper,1.06);
        }
    }
    if (PageNow!=Page::Report || !Menu.Status.IsEmpty())
        Text(30,PageNow==Page::Report?411:396,Menu.Status,Ice,1.04f);
    Rect(24,427,712,1,FLinearColor(.057,.104,.15));
    Text(30,445,PageNow==Page::Report?(Menu.Offset>=0?TEXT("Left   Summary          Up / Down   Page          Home   Latest          End   Earliest"):
        Menu.Log.IsEmpty()?TEXT("Enter   Return to flight             Backspace   Flight menu"):
        TEXT("Right   Flight log            Enter   Return to flight            Backspace   Flight menu")):
        PageNow==Page::Revisit?TEXT("Enter   Save flight and return to hold             Backspace   Cancel"):
        Confirm?TEXT("Enter   Start over             Backspace   Cancel"):
        TEXT("Up / Down   Choose            Enter   Select            U   Return to flight"),Paper);
}

void ASitaraMode::ExerciseFiles() {
    auto* PC=GetWorld()->GetFirstPlayerController();
    auto* Viewport=GetWorld()->GetGameViewport();
    if (!PC || !Viewport || !PC->PlayerInput) {FPlatformMisc::RequestExit(false);return;}
    const FKey Keys[]={
        EKeys::F9,EKeys::Enter,EKeys::Down,EKeys::Enter,EKeys::BackSpace,
        EKeys::Enter,EKeys::Enter,EKeys::Enter,EKeys::H,EKeys::SpaceBar,
        EKeys::F5,EKeys::Enter,EKeys::SpaceBar,EKeys::H,EKeys::Y,EKeys::Y,EKeys::Y,
        EKeys::F5,EKeys::Enter,EKeys::L,EKeys::F9,EKeys::Down,EKeys::Enter,
        EKeys::F9,EKeys::Enter,EKeys::L,EKeys::U,EKeys::Enter,EKeys::Enter,
        EKeys::F9,EKeys::Enter,EKeys::L,
        EKeys::U,EKeys::Up,EKeys::Enter,EKeys::Enter,EKeys::Enter,EKeys::Enter,EKeys::Enter,
        EKeys::L,EKeys::F6,EKeys::U,EKeys::L,EKeys::F5,EKeys::Enter,EKeys::F9,EKeys::Enter,EKeys::F6};
    constexpr int Frames=16;
    const int I=ProbeFrame/Frames,K=ProbeFrame%Frames;
    if (I>=UE_ARRAY_COUNT(Keys)) {
        UE_LOG(LogTemp,Display,TEXT("SITARA recordings complete"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    if (!K) {
        if (I==8) si_advance(Session,400,0);
        if (I==9) si_advance(Session,1000,0);
        if (I==14) si_advance(Session,4550,0);
        if (I==19 || I==25) si_advance(Session,100600,0);
        if (I==31 || I==39) si_advance(Session,178600,0);
        Sync();
    }
    auto Stroke=[&](FKey Key,bool Down) {
        const auto Device=IPlatformInputDeviceMapper::Get().GetDefaultInputDevice();
        PC->InputKey(FInputKeyEventArgs(Viewport->Viewport,Device,Key,
            Down?IE_Pressed:IE_Released,FPlatformTime::Cycles64()));
    };
    if (K==2 || K==5) Stroke(Keys[I],K==2);
    if (I==26 && (K==7 || K==8 || K==10 || K==11)) Stroke(EKeys::Up,K==7 || K==10);
    Input(.05f);
    Present();
    if (K==Frames-3) {
        auto Out=MakeShared<FJsonObject>();
        Out->SetObjectField(TEXT("state"),State);
        Out->SetStringField(TEXT("page"),Files?Files->PageName():TEXT("flight"));
        Out->SetStringField(TEXT("status"),Files?Files->Status:FString());
        Out->SetNumberField(TEXT("count"),Files?Files->Names.Num():0);
        Out->SetNumberField(TEXT("choice"),Files?Files->Choice:-1);
        Out->SetNumberField(TEXT("view"),View);
        Out->SetBoolField(TEXT("map"),Globe.IsValid());
        FString Data;
        auto Writer=TJsonWriterFactory<TCHAR,TCondensedJsonPrintPolicy<TCHAR>>::Create(&Data);
        FJsonSerializer::Serialize(Out,Writer);
        const auto File=FPaths::ProjectSavedDir()/FString::Printf(TEXT("Screenshots/files-%02d"),I);
        FFileHelper::SaveStringToFile(Data,*(File+TEXT(".json")),FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
        FScreenshotRequest::RequestScreenshot(File+TEXT(".png"),false,false);
        UE_LOG(LogTemp,Display,TEXT("SITARA file sample=%d %lld"),I,static_cast<long long>(si_tick(Session)));
    }
    ++ProbeFrame;
}
