#include "sitara/audio.h"
#include <array>
#include <cmath>
#include <cstdlib>
#include <cstdio>
#include <vector>
#include <algorithm>

#define TEST(c) do { if(!(c)) {std::fprintf(stderr,"Line %d: %s\n",__LINE__,#c); std::exit(1);} } while(0)

constexpr int sr=48000;
using Pose=std::array<double,SI_MIX_SIZE>;
using Gains=std::array<double,SI_LEVELS>;
using PCM=std::vector<float>;
static void render(si_synth* s, PCM& pcm,int frames,int block) {
    while (frames>0) {
        const int n=std::min(block,frames);
        TEST(si_synth_render(s,n,sr)==n);
        const float* buf=si_synth_output(s);
        pcm.insert(pcm.end(),buf,buf+2*n);
        frames-=n;
    }
}
static int onset(const PCM& p) {
    for (size_t i=0;i<p.size();i++) if (std::abs(p[i])>1e-6) return int(i/2);
    return -1;
}
static double rms(const PCM& p,int channel=0) {
    double v=0;
    for (size_t i=channel;i<p.size();i+=2) {
        TEST(std::isfinite(p[i]) && std::abs(p[i])<=.76);
        v+=p[i]*p[i];
    }
    return std::sqrt(2*v/p.size());
}
int main(){
    auto* s=si_synth_new();
    TEST(s);
    Pose pose{};
    Gains levels{};
    levels[SI_BUS_MASTER]=1;
    levels[SI_BUS_AIR]=1;
    pose[SI_S_RATE]=1;
    pose[SI_S_SEED]=57;
    pose[SI_S_BLAST]=1;
    pose[SI_S_BRIGHT]=1;
    pose[SI_S_PAN]=.85;
    auto launch=[&](double delay,int block,int ticks){
        PCM p;
        pose[SI_S_DELAY]=delay;
        for (int i=0;i<ticks;i++){
            pose[SI_S_TIME]=60.+i*.05;pose[SI_S_MET]=i*.05;
            TEST(si_synth_pose(s,pose.data(),levels.data(),i==0));
            render(s,p,2400,block);
        }
        return p;
    };
    const auto close=launch(.125,128,100), distant=launch(5.231854,300,130);
    TEST(std::abs(onset(close)-6000)<=6);
    TEST(std::abs(onset(distant)-5.231854*sr)<=6);
    TEST(rms(close)>.005 && rms(close,1)>1.4*rms(close));
    TEST(close==launch(.125,511,100));
    // A late visual update may deliver the next jet knot early relative
    // to the audio clock. It may not precede the leading wave.
    PCM jitter;
    pose[SI_S_TIME]=60.;pose[SI_S_MET]=0.;
    TEST(si_synth_pose(s,pose.data(),levels.data(),1));
    render(s,jitter,4000,256);
    pose[SI_S_TIME]=60.15;pose[SI_S_MET]=.15;
    pose[SI_S_JET]=1.;pose[SI_S_EMIT]=.025;
    TEST(si_synth_pose(s,pose.data(),levels.data(),0));
    render(s,jitter,4000,256);
    TEST(std::abs(onset(jitter)-6000)<=6);
    pose[SI_S_JET]=pose[SI_S_EMIT]=0;
    levels[SI_BUS_MONO]=1;
    const auto mono=launch(.125,128,40);
    TEST(rms(mono)>.02 && rms(mono)==rms(mono,1));
    levels[SI_BUS_QUIET]=1;
    TEST(rms(launch(.125,128,40))<rms(mono));
    levels[SI_BUS_AIR]=0;
    TEST(onset(launch(.125,128,40))<0);
    levels[SI_BUS_AIR]=1;
    levels[SI_BUS_STRUCTURE]=levels[SI_BUS_AMBIENCE]=levels[SI_BUS_CREW]=1;
    auto hear=[&](bool seek=true){
        PCM p;
        TEST(si_synth_pose(s,pose.data(),levels.data(),seek));
        render(s,p,3600,128);
        return p;
    };
    pose={};
    pose[SI_S_RATE]=1;
    pose[SI_S_TIME]=160;
    pose[SI_S_MET]=100;
    TEST(onset(hear())<0); // external vacuum
    pose[SI_S_FLOW]=.48;
    pose[SI_S_FLOW_HIGH]=1.;
    levels[SI_BUS_MONO]=0;
    const auto run=hear();
    TEST(rms(run)>.015 && rms(run,1)>.015 && run==hear());
    double difference=0.;
    for(size_t i=0;i<run.size();i+=2) difference+=std::abs(run[i]-run[i+1]);
    TEST(difference>1.);
    pose[SI_S_FLOW_HIGH]=0.;
    TEST(hear()!=run);
    pose[SI_S_RATE]=10.;
    TEST(onset(hear())<0);
    pose[SI_S_RATE]=1.;
    levels[SI_BUS_AIR]=0.;
    TEST(onset(hear())<0);
    levels[SI_BUS_AIR]=1.;
    levels[SI_BUS_MONO]=1.;
    const auto folded=hear();
    for(size_t i=0;i<folded.size();i+=2) TEST(folded[i]==folded[i+1]);
    pose[SI_S_FLOW]=0.;
    pose[SI_S_LINK]=2;
    pose[SI_S_LINK_TIME]=160.;
    levels[SI_BUS_RADIO]=1;
    TEST(onset(hear())<0); // external listener never hears data
    pose[SI_S_CABIN]=2;
    const auto burst=hear();
    TEST(burst==hear());
    // The call can arrive before the carrier sound has decayed. The
    // overlapping tail must be reconstructible after a direct seek.
    pose[SI_S_LINK_LEAD]=.25;
    const auto overlap=hear();
    TEST(overlap!=burst && overlap==hear());
    pose[SI_S_LINK_LEAD]=.9;
    TEST(hear()==burst);
    pose[SI_S_LINK_LEAD]=0.;
    levels[SI_BUS_RADIO]=0;
    const auto mutedLink=hear();
    TEST(rms(burst)>rms(mutedLink) && burst!=mutedLink);
    pose[SI_S_LINK]=pose[SI_S_LINK_TIME]=0.;
    TEST(hear()==mutedLink);
    TEST(rms(hear())>.001);
    pose[SI_S_STRUCTURE]=1;
    pose[SI_S_BUFFET]=1;
    TEST(rms(hear())>.012);
    levels[SI_BUS_MONO]=0;
    hear();
    levels[SI_BUS_MONO]=1;
    const auto switched=hear(false);
    for (size_t i=960;i<switched.size();i+=2) TEST(switched[i]==switched[i+1]);
    pose[SI_S_RATE]=0;
    TEST(onset(hear())<0);
    pose[SI_S_RATE]=1;
    levels[SI_BUS_MASTER]=0;
    TEST(onset(hear())<0);
    levels[SI_BUS_MASTER]=1;
    hear();
    PCM stale;
    render(s,stale,20000,500);
    TEST(rms(PCM(stale.end()-2000,stale.end()))==0);
    // No tail from the previous run when replacing the receiver.
    pose[SI_S_CABIN]=pose[SI_S_BUFFET]=pose[SI_S_STRUCTURE]=0;
    TEST(onset(hear())<0);
    // A suit room is isolated from the range. Only the actual active
    // sources reach their assigned stems, including after a listener reset.
    TEST(si_synth_fields()==SI_MIX_SIZE);
    levels={};
    levels[SI_BUS_MASTER]=1;
    pose={};
    pose[SI_S_RATE]=1;
    pose[SI_S_MET]=-1;
    pose[SI_S_TIME]=84.25;
    pose[SI_S_ROOM]=1;
    pose[SI_S_STATIONS]=.64;
    pose[SI_S_STATIONS+3]=.8;
    TEST(onset(hear())<0);
    levels[SI_BUS_AIR]=1;
    const auto hiss=hear();
    TEST(hiss==hear() && rms(hiss,1)>rms(hiss)*2 && rms(hiss)>.001);
    pose[SI_S_STATIONS]=0;
    pose[SI_S_STATIONS+1]=.6;
    TEST(onset(hear())<0);
    levels[SI_BUS_AMBIENCE]=1;
    const auto fan=hear();
    TEST(fan!=hiss && rms(fan)>.0003);
    levels[SI_BUS_AMBIENCE]=0;
    pose[SI_S_STATIONS+2]=1;
    TEST(onset(hear())<0);
    levels[SI_BUS_CREW]=1;
    TEST(rms(hear(),1)>0);
    TEST(!si_synth_render(s,SI_AUDIO_BLOCK+1,sr));
    TEST(!si_synth_render(s,256,0));
    si_synth_free(s);
    std::printf("First close %d far %d frames. L %.5f R %.5f. Exact replay, mono, mute, quiet and stale cutoff passed.\n",
        onset(close),onset(distant),rms(close),rms(close,1));
}
