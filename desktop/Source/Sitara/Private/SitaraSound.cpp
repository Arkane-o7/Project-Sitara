#include "SitaraSound.h"
#include "SitaraMode.h"
#include "GroundVent.h"
#include "Camera/CameraActor.h"
#include "Dom/JsonObject.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "UnrealClient.h"
#include "sitara/audio.h"
#include "sitara/api.h"
#include <atomic>

struct FSitaraControls {
    double Pose[SI_MIX_SIZE]{},Levels[SI_LEVELS]{};
    bool Reset=false;
};

// Bounded SPSC queue. No lock, UObject, heap or file access in the callback.
struct FSitaraFeed {
    static constexpr int Count=16;
    FSitaraControls Slots[Count];
    std::atomic<int> Read{0},Write{0};
    std::atomic<int> Hz{0},Frames{0},Faults{0};
    std::atomic<int> FirstRelease{-1};
    TArray<float> Capture;
    int Start=-1,Shot=-1,Drops=0;
    double Deadline=0,Delay=0;
    bool Reset=true;
    void Offer(FSitaraControls& Control) {
        const int I=Write.load(std::memory_order_relaxed);
        const int Next=(I+1)%Count;
        if (Next==Read.load(std::memory_order_acquire)) { ++Drops; Reset=true; return; }
        Control.Reset=Reset;
        Reset=false;
        Slots[I]=Control;
        Write.store(Next,std::memory_order_release);
    }
    void Apply(si_synth* Synth) {
        int I=Read.load(std::memory_order_relaxed);
        const int Limit=Write.load(std::memory_order_acquire);
        while (I!=Limit) {
            const auto& Row=Slots[I];
            if (!si_synth_pose(Synth,Row.Pose,Row.Levels,Row.Reset)) ++Faults;
            if (!Capture.IsEmpty() && Row.Pose[SI_S_MET]>=0 && FirstRelease.load()<0)
                FirstRelease.store(Frames.load());
            I=(I+1)%Count;
        }
        Read.store(I,std::memory_order_release);
    }
};

namespace {
class FSitaraGenerator final : public ISoundGenerator {
    const TSharedPtr<FSitaraFeed,ESPMode::ThreadSafe> Feed;
    const int32 Rate;
    si_synth* Dsp=si_synth_new();
public:
    FSitaraGenerator(const TSharedPtr<FSitaraFeed,ESPMode::ThreadSafe>& Data,int32 Hz)
        : Feed(Data),Rate(Hz) {Feed->Hz.store(Rate);}
    ~FSitaraGenerator() override {si_synth_free(Dsp);}
    int32 GetNumChannels() const override {return 2;}
    int32 OnGenerateAudio(float* Dest,int32 Samples) override {
        Feed->Apply(Dsp);
        for (int32 I=0;I<Samples;){
            const int32 N=FMath::Min(int32(SI_AUDIO_BLOCK),(Samples-I)/2);
            if (!si_synth_render(Dsp,N,Rate)) {
                FMemory::Memzero(Dest+I,(Samples-I)*sizeof(float));
                ++Feed->Faults;
                break;
            }
            FMemory::Memcpy(Dest+I,si_synth_output(Dsp),2*N*sizeof(float));
            I+=N*2;
        }
        if (!Feed->Capture.IsEmpty()) {
            const int At=Feed->Frames.load(std::memory_order_relaxed);
            if (At*2+Samples<=Feed->Capture.Num()) {
                FMemory::Memcpy(Feed->Capture.GetData()+At*2,Dest,Samples*sizeof(float));
                Feed->Frames.store(At+Samples/2,std::memory_order_release);
            } else ++Feed->Faults;
            // Never play an automated test through the owner's speakers.
            FMemory::Memzero(Dest,Samples*sizeof(float));
        }
        return Samples;
    }
};
}

USitaraSound::USitaraSound(const FObjectInitializer& Initializer):Super(Initializer) {
    bAllowSpatialization=false;
    bAutoActivate=false;
}
bool USitaraSound::Init(int32& Rate) {
    NumChannels=2;
    return Rate>=16000;
}
ISoundGeneratorPtr USitaraSound::CreateSoundGenerator(const FSoundGeneratorInitParams& Params) {
    if (!Feed || Params.NumChannels!=2) return nullptr;
    return MakeShared<FSitaraGenerator,ESPMode::ThreadSafe>(Feed,FMath::RoundToInt(Params.SampleRate));
}

bool ASitaraMode::HasAudio() const {
    return Speaker && Speaker->Feed && Speaker->Feed->Hz.load()>0 && !Speaker->Feed->Faults.load();
}

void ASitaraMode::StartAudio() {
    if (!GEngine || !GEngine->UseSound() || FParse::Param(FCommandLine::Get(),TEXT("NoSound"))) return;
    Speaker=NewObject<USitaraSound>(Display);
    Speaker->Feed=MakeShared<FSitaraFeed,ESPMode::ThreadSafe>();
    if (bSoundProof) {
        Speaker->Feed->Capture.SetNumUninitialized(2*48000*58);
        Speaker->Feed->Deadline=FPlatformTime::Seconds()+42.;
        Levels[SI_BUS_AMBIENCE]=0;
    }
    bMuted=FParse::Param(FCommandLine::Get(),TEXT("SitaraMute"));
    Speaker->RegisterComponent();
    Speaker->Start();
}

bool ASitaraMode::MixInput(APlayerController* PC) {
    const auto Hit=[PC](FKey Key){return PC->WasInputKeyJustPressed(Key);};
    if (Hit(EKeys::M)) bMuted=!bMuted;
    if (Hit(EKeys::F7)) { bMixOpen=!bMixOpen; bShowHud=true; return true; }
    if (!bMixOpen) return false;
    if (Hit(EKeys::Escape)) {bMixOpen=false;return true;}
    if (Hit(EKeys::Up) || Hit(EKeys::Gamepad_DPad_Up)) MixRow=(MixRow+7)%8;
    if (Hit(EKeys::Down) || Hit(EKeys::Gamepad_DPad_Down)) MixRow=(MixRow+1)%8;
    const int Direction= int(Hit(EKeys::Right)||Hit(EKeys::Gamepad_DPad_Right))-
                         int(Hit(EKeys::Left)||Hit(EKeys::Gamepad_DPad_Left));
    const bool Toggle=Hit(EKeys::Enter) || Hit(EKeys::Gamepad_FaceButton_Bottom);
    const int Rows[]={SI_BUS_MASTER,SI_BUS_AIR,SI_BUS_STRUCTURE,SI_BUS_CREW,SI_BUS_AMBIENCE,
                      SI_BUS_QUIET,SI_BUS_MONO};
    if (MixRow==7) {
        if (Toggle || Direction) bCaptions=!bCaptions;
    } else {
        double& V=Levels[Rows[MixRow]];
        if (MixRow>=5) {
            if (Toggle || Direction) V=1.-V;
        } else if (Direction) V=FMath::Clamp(V+.05*Direction,0.,1.);
    }
    if (Hit(EKeys::SpaceBar)) Issue(State->GetBoolField(TEXT("paused"))?SI_RESUME:SI_PAUSE);
    return true;
}

void ASitaraMode::UpdateAudio(const FVector& Eye,const FVector& Pad) {
    const auto& History=State->GetArrayField(TEXT("soundPath"));
    if (History.Num()%SI_E_STRIDE || History.Num()>int(SI_E_KNOTS)*SI_E_STRIDE) return;
    FSitaraControls Frame;
    double P[SI_EAR_INPUT]{};
    P[SI_E_TIME]=State->GetNumberField(TEXT("world"));
    P[SI_E_RATE]=ObserverRate();
    P[SI_E_MET]=State->HasTypedField<EJson::Null>(TEXT("releaseTick"))?-1.:State->GetNumberField(TEXT("met"));
    P[SI_E_SEED]=State->GetNumberField(TEXT("seed"));
    P[SI_E_AIR]=State->GetNumberField(TEXT("airSetting"));
    P[SI_E_WIND]=State->GetNumberField(TEXT("windSetting"));
    const FVector Position=(Eye-Pad)*.01,Right=Camera->GetActorRightVector();
    P[SI_E_EYE]=Position.Y; P[SI_E_EYE+1]=Position.X; P[SI_E_EYE+2]=Position.Z;
    P[SI_E_RIGHT]=Right.Y; P[SI_E_RIGHT+1]=Right.X; P[SI_E_RIGHT+2]=Right.Z;
    const bool AtRadio=bRadio && !Replay && !Study && !Title;
    const bool GroundRadio=AtRadio && int(State->GetNumberField(TEXT("role")))==SI_COMMS;
    P[SI_E_CABIN]=(AtRadio?!GroundRadio:bInCabin) && !AtDesk() && !Study && !bShowRig ?
        (State->GetObjectField(TEXT("access"))->GetBoolField(TEXT("sealed"))?2:1):0;
    P[SI_E_THRUST]=State->GetNumberField(TEXT("thrust"));
    P[SI_E_Q]=State->GetNumberField(TEXT("dynamic"));
    P[SI_E_SWITCH]=State->GetNumberField(TEXT("soundTime"));
    P[SI_E_CUE]=State->GetNumberField(TEXT("soundCue"));
    bool Held=false;
    State->GetArrayField(TEXT("parts"))[0]->AsObject()->TryGetBoolField(TEXT("restrained"),Held);
    P[SI_E_RESTRAINED]=Held?1.:0.;
    for (int32 I=0;I<History.Num();I++) P[SI_E_PATH+I]=History[I]->AsNumber();
    double* S=Frame.Pose;
    double Trail[SI_VENT_WORDS];
    const double VentAge=SitaraGround::Vent(State,Trail);
    if (!si_listen_history(P,History.Num()/SI_E_STRIDE,S,VentAge,Trail)) {
        UE_LOG(LogTemp,Error,TEXT("SITARA invalid receiver"));
        return;
    }
    // Only the close follow camera shares the capsule's airspeed.
    if (View==0 && !AtRadio && !AtDesk() && !bInCabin && !bShowRig && !bOnFoot &&
        !Title && !Globe && !Study && !bSurvey && !bFollowingRescue &&
        (State->GetObjectField(TEXT("entry"))->GetBoolField(TEXT("active")) ||
         State->GetObjectField(TEXT("rig"))->GetBoolField(TEXT("active")))) {
        const auto& Relative=State->GetArrayField(TEXT("relative"));
        if (Relative.Num()!=3) return;
        const FVector AirVelocity(Relative[0]->AsNumber(),Relative[1]->AsNumber(),Relative[2]->AsNumber());
        if (!si_listen_motion(P,S,AirVelocity.Size(),Eye.Size()*.01)) {
            UE_LOG(LogTemp,Error,TEXT("SITARA invalid chase microphone"));
            return;
        }
    }
    // The ground desk remains data-only. A cabin receiver monitors the
    // pilot's link and delivered requests at the original event time.
    if (P[SI_E_CABIN] && State->GetObjectField(TEXT("habitat"))->GetBoolField(TEXT("radio")) &&
        !State->GetObjectField(TEXT("entry"))->GetBoolField(TEXT("blackout"))) {
        const auto Link=State->GetObjectField(TEXT("network"));
        FString Acquired,Asked;
        if (Link->GetBoolField(TEXT("active")) && Link->GetNumberField(TEXT("station"))>0 &&
            Link->TryGetStringField(TEXT("acquired"),Acquired)) {
            const int64 Start=FCString::Atoi64(*Acquired);
            // An automatic reply can advance past readback in the same tick.
            const int64 Requested=Link->TryGetStringField(TEXT("asked"),Asked)?FCString::Atoi64(*Asked):-1;
            const bool Call=Requested>=Start;
            const double Age=(int64(si_tick(Session))-(Call?Requested:Start))*.05;
            if (Age>=0. && Age<.7) {
                S[SI_S_LINK]=Call?2.:1.;
                S[SI_S_LINK_TIME]=P[SI_E_TIME]-Age;
                S[SI_S_LINK_LEAD]=Call?(Requested-Start)*.05:0.;
            }
        }
    }
    FMemory::Memcpy(Frame.Levels,Levels,sizeof(Levels));
    if (bMuted || Study || Globe || bShowRig || GroundRadio || InRoom()) Frame.Levels[SI_BUS_MASTER]=0;
    if (Speaker && Speaker->Feed) {
        if (bSoundProof) {
            if (P[SI_E_TIME]<68.) S[SI_S_VENT]=0;
            if (S[SI_S_MET]>=0 && S[SI_S_MET]<1.) Speaker->Feed->Delay=S[SI_S_DELAY];
        }
        if (bResetReceiver) {
            Speaker->Feed->Reset=true;
            bResetReceiver=false;
        }
        Speaker->Feed->Offer(Frame);
    }
    SoundCaption.Reset();
    if (!bCaptions || Study || Globe || bShowRig || GroundRadio) return;
    if (S[SI_S_RATE]>1.) SoundCaption=TEXT("Time accelerated   /   Sound suspended");
    else if (S[SI_S_CABIN]) {
        const TCHAR* Events[]={TEXT(""),TEXT("Restraint clicks"),TEXT("Hatch latch moves"),
            TEXT("Relay clicks"),TEXT("Engine cutoff   /   Structure settles")};
        if (S[SI_S_LINK]>0.) SoundCaption=S[SI_S_LINK]>1.?TEXT("Radio   /   Readback requested"):TEXT("Radio   /   Carrier acquired");
        else if (S[SI_S_CUE]>0 && S[SI_S_TIME]-S[SI_S_SWITCH]<1.) SoundCaption=Events[int(S[SI_S_CUE])];
        else if (S[SI_S_BUFFET]>.6) SoundCaption=TEXT("Airflow rattles the cabin");
        else if (S[SI_S_STRUCTURE]>0) SoundCaption=TEXT("Vibration through the seat");
        else SoundCaption=TEXT("Ventilation and breathing");
    } else if (S[SI_S_DELAY]>=0 && S[SI_S_MET]<S[SI_S_DELAY]) {
        SoundCaption=FString::Printf(TEXT("Ignition seen    /    Sound in %.1f s"),S[SI_S_DELAY]-S[SI_S_MET]);
    } else if (S[SI_S_DELAY]>=0 && S[SI_S_MET]<S[SI_S_DELAY]+1.5) {
        SoundCaption=FString::Printf(TEXT("Ignition reaches microphone   +%.2f s"),S[SI_S_DELAY]);
    } else if (S[SI_S_FLOW]>.012) SoundCaption=TEXT("Air rushing past the chase microphone");
    else if (S[SI_S_JET]>0.001) SoundCaption=TEXT("Engine rumble");
    else if (S[SI_S_VENT]>.015 && S[SI_S_MET]<0) SoundCaption=TEXT("Venting   /   Wind across the pad");
}

void ASitaraMode::SoundProof() {
    if (!Speaker || FPlatformTime::Seconds()>Speaker->Feed->Deadline || Speaker->Feed->Faults.load()) {
        UE_LOG(LogTemp,Error,TEXT("SITARA audio callback unavailable or timed out"));
        FPlatformMisc::RequestExit(false); return;
    }
    auto& Feed=*Speaker->Feed;
    const int Hz=Feed.Hz.load(), N=Feed.Frames.load(std::memory_order_acquire);
    if (Hz<1 || N<Hz/3) return;
    if (Feed.Start<0 && Feed.Shot==-1) {
        // Warm the screenshot path before timing launch. On a first run
        // shader preparation here can stall the game thread for a second.
        const FString File=FPaths::ProjectSavedDir()/TEXT("Screenshots/sound-warm.png");
        IFileManager::Get().MakeDirectory(*FPaths::GetPath(File),true);
        FScreenshotRequest::RequestScreenshot(File,false,false);
        Feed.Shot=-2;
        return;
    }
    if (Feed.Start<0) {
        if (FScreenshotRequest::IsScreenshotRequested()) return;
        Feed.Shot=-1;
        Issue(SI_BOARD);Issue(SI_READY);Issue(SI_COUNT);
        View=bLow?1:2;
        Feed.Start=N;
        Feed.Reset=true;
    }
    const double T=double(N-Feed.Start)/Hz;
    const int64 Tick= T<8.?1180+FMath::FloorToInt(T*20.):14700+FMath::FloorToInt((T-8.)*20.);
    if (T>=8.) {View=0;bInCabin=T>=9.;}
    if (T>=9.) Levels[SI_BUS_AMBIENCE]=.88;
    bMuted=T>=10. && T<10.8;
    if (T>=10.8) Levels[SI_BUS_MONO]=1;
    if (T>=11.6 && !bMixOpen) { bMixOpen=true; Issue(SI_PAUSE); }
    si_advance(Session,Tick,0);
    Sync();
    Present();
    const double Shots[]={1.033,1.88,6.46,9.55,10.3,11.93};
    if (Feed.Shot+1<UE_ARRAY_COUNT(Shots) && T>=Shots[Feed.Shot+1]) {
        ++Feed.Shot;
        const FString File=FPaths::ProjectSavedDir()/TEXT("Screenshots")/FString::Printf(TEXT("sound-%02d.png"),Feed.Shot);
        IFileManager::Get().MakeDirectory(*FPaths::GetPath(File),true);
        FScreenshotRequest::RequestScreenshot(File,false,false);
        UE_LOG(LogTemp,Display,TEXT("SITARA microphone=%d time=%.4f caption=%s"),Feed.Shot,T,*SoundCaption);
    }
    if (T>=12.5) {
        const FString File=FPaths::ProjectSavedDir()/TEXT("Screenshots/listener.f32");
        const TArrayView<const uint8> Bytes(reinterpret_cast<const uint8*>(Feed.Capture.GetData()),N*2*sizeof(float));
        if (!FFileHelper::SaveArrayToFile(Bytes,*File)) UE_LOG(LogTemp,Error,TEXT("SITARA recording failed"));
        UE_LOG(LogTemp,Display,TEXT("SITARA microphone finished hz=%d start=%d release=%d frames=%d lag=%.8f drops=%d faults=%d"),
               Hz,Feed.Start,Feed.FirstRelease.load(),N,Feed.Delay,Feed.Drops,Feed.Faults.load());
        FPlatformMisc::RequestExit(false);
    }
}
