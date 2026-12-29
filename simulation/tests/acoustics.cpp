#include "sitara/audio.h"
#include <cstdio>
#include <cmath>
#include <cstdlib>
#include <limits>
#include <initializer_list>

#define TEST(c) do { if(!(c)) {std::fprintf(stderr,"Line %d: %s\n",__LINE__,#c); std::exit(1);} } while(0)

int main(){
    // Known travel time in a homogeneous translating medium. The transverse
    // component matters even when the along-ray projection is zero.
    TEST(std::abs(si_wave_time(1700,0,0,340,0,0,0)-5)<1e-12);
    TEST(std::abs(si_wave_time(1700,0,0,340,10,0,0)-170./35.)<1e-12);
    TEST(std::abs(si_wave_time(-1700,0,0,340,10,0,0)-170./33.)<1e-12);
    TEST(std::abs(si_wave_time(1700,0,0,340,0,10,0)-1700/std::sqrt(340.*340.-100))<1e-12);
    TEST(si_wave_time(1700,0,0,0,0,0,0)<0);
    double in[SI_EAR_INPUT]{}, pose[SI_MIX_SIZE]{};
    in[SI_E_TIME]=60;
    in[SI_E_RATE]=1;
    in[SI_E_SEED]=101;
    in[SI_E_AIR]=1;
    in[SI_E_RIGHT]=1;
    in[SI_E_MET]=-1;
    in[SI_E_EYE]=-1630;
    in[SI_E_EYE+1]=-715;
    in[SI_E_EYE+2]=-4;
    in[SI_E_SWITCH]=-1;
    auto check=[&](int samples=0){
        TEST(si_listen(in,samples,pose)==1);
        for(double v:pose) TEST(std::isfinite(v));
    };
    check();
    TEST(pose[SI_S_VENT]>0 && !pose[SI_S_BLAST] && !pose[SI_S_JET]);
    const double travel=pose[SI_S_VENT_DELAY];
    TEST(travel>0);
    for (double window:{-1.,travel-.01,travel,travel+.01,0.}) {
        TEST(si_listen_from(in,0,pose,window)==1);
        TEST((pose[SI_S_VENT]>0)==(window==0 || window>travel));
    }
    TEST(!si_listen_from(in,0,pose,std::numeric_limits<double>::quiet_NaN()));
    double* history=si_ear_vent();
    const int bit=int(travel*20);
    TEST(bit>32 && bit<32*SI_VENT_WORDS);
    history[bit/32]=1u<<(bit%32);
    TEST(si_listen_history(in,0,pose,-1.,history)==1 && pose[SI_S_VENT]>0);
    TEST(si_listen_history(in,0,pose,.05,history)==1 && pose[SI_S_VENT]>0);
    history[bit/32]=1u<<((bit+1)%32);
    TEST(si_listen_history(in,0,pose,.05,history)==1 && pose[SI_S_VENT]==0);
    for (const auto v:{-1.,.1,4294967296.,std::numeric_limits<double>::infinity()}) {
        history[bit/32]=v;
        TEST(si_listen_history(in,0,pose,.05,history)==0);
    }
    history[bit/32]=0.;
    // Put the receiver at the physical vent after a 45 degree turn.
    in[SI_E_EYE]=(-.944-2.119)*std::sqrt(.5);
    in[SI_E_EYE+1]=(-.944+2.119)*std::sqrt(.5);
    in[SI_E_EYE+2]=31.51;
    check();
    TEST(pose[SI_S_VENT_DELAY]<1e-10 && pose[SI_S_VENT_DELAY]>=0.);
    in[SI_E_EYE]=-1630;in[SI_E_EYE+1]=-715;in[SI_E_EYE+2]=-4;
    in[SI_E_MET]=0;
    double* row=in+SI_E_PATH;
    row[4]=10000000;row[5]=4000000;
    check(1);
    const double lag=pose[SI_S_DELAY];
    TEST(lag>5.22 && lag<5.24);
    TEST(!pose[SI_S_JET] && pose[SI_S_BLAST]>0 && pose[SI_S_PAN]>0);
    in[SI_E_WIND]=8;
    check(1);
    TEST(pose[SI_S_DELAY]<lag);
    in[SI_E_WIND]=0;
    in[SI_E_EYE]=3.53;in[SI_E_EYE+1]=7.63;in[SI_E_EYE+2]=41.7;
    check(1);
    TEST(pose[SI_S_DELAY]>.124 && pose[SI_S_DELAY]<.126);
    TEST(pose[SI_S_PAN]<0);
    // A held launcher vents below a rising escape source. The first
    // flowing sample follows the zero-force ignition knot by one tick.
    in[SI_E_RESTRAINED]=1;
    row[3]=4200;row[4]=row[5]=0;
    row[6]=1;row[9]=4201;row[10]=1033042;row[11]=579254;
    in[SI_E_MET]=.05;in[SI_E_TIME]=53.05;
    check(2);
    TEST(pose[SI_S_DELAY]>.024 && pose[SI_S_DELAY]<.026);
    TEST(pose[SI_S_BLAST]>0 && pose[SI_S_JET]>0);
    in[SI_E_MET]=3;in[SI_E_TIME]=56;
    check(2);
    TEST(pose[SI_S_VENT]>0 && pose[SI_S_RESTRAINED]==1.);
    in[SI_E_RESTRAINED]=0;
    row[3]=0;row[4]=10000000;row[5]=4000000;
    row[9]=0;
    in[SI_E_EYE]=0;in[SI_E_EYE+1]=0;in[SI_E_EYE+2]=0;
    // Constant receding source along the launch plane. Sound heard at 1s
    // is from x = v * c/(v+c), not the current x or the pad.
    in[SI_E_MET]=1;in[SI_E_TIME]=61;
    for(int i=1;i<=4;i++) {
        row[i*6]=i*5;row[i*6+1]=2500*i;row[i*6+4]=row[4];row[i*6+5]=row[5];
    }
    check(5);
    TEST(pose[SI_S_JET]>0 && std::abs(pose[SI_S_EMIT]-340.2/440.2)<.0003);
    TEST(std::abs(pose[SI_S_RANGE]-77.29)<.1);
    TEST(pose[SI_S_JET_PAN]>.98);
    // Occlusion by SHAR lift shaft.
    in[SI_E_EYE+1]=-40;
    check(5);
    const double clear=pose[SI_S_BLAST];
    in[SI_E_EYE+1]=40;
    check(5);
    TEST(pose[SI_S_BLAST] > .9*clear);
    in[SI_E_EYE]=-40*std::sqrt(.5);in[SI_E_EYE+1]=40*std::sqrt(.5);
    check(5);
    TEST(pose[SI_S_BLAST] < .7*clear);
    in[SI_E_EYE]=0;
    in[SI_E_EYE+1]=0;
    in[SI_E_EYE+2]=400000;
    in[SI_E_THRUST]=80000;
    check(5);
    TEST(!pose[SI_S_BLAST] && !pose[SI_S_JET] && !pose[SI_S_BREEZE] && !pose[SI_S_VENT]);
    TEST(!pose[SI_S_STRUCTURE]);
    in[SI_E_CABIN]=2;
    check(5);
    TEST(pose[SI_S_STRUCTURE]>0 && pose[SI_S_CABIN]);
    in[SI_E_CABIN]=0;
    in[SI_E_EYE+2]=0;
    in[SI_E_AIR]=0;
    check(5);
    TEST(!pose[SI_S_BLAST] && !pose[SI_S_JET] && !pose[SI_S_BREEZE] && !pose[SI_S_VENT]);
    TEST(!si_listen(in,SI_E_KNOTS+1,pose));
    in[SI_E_TIME]=std::numeric_limits<double>::quiet_NaN();
    TEST(!si_listen(in,5,pose));
    // A local pressure pickup moves with an entry chase camera. A fixed
    // camera hearing the same snapshot must have no such signal.
    double chase[SI_EAR_INPUT]{};
    chase[SI_E_TIME]=254000.;chase[SI_E_MET]=81000.;
    chase[SI_E_RATE]=chase[SI_E_AIR]=1.;
    chase[SI_E_RIGHT]=1.;
    auto moving=[&](double up,double speed,double range=10.) {
        chase[SI_E_EYE+2]=up;
        TEST(si_listen(chase,0,pose));
        TEST(!pose[SI_S_FLOW] && !pose[SI_S_FLOW_HIGH]);
        TEST(si_listen_motion(chase,pose,speed,range));
        return pose[SI_S_FLOW];
    };
    TEST(moving(400000.,7700.)==0.);
    TEST(moving(86000.,7700.)==0.);
    const double edge=moving(85000.,7700.),hot=moving(81800.,7700.);
    TEST(edge>0. && edge<hot && hot<.2 && pose[SI_S_FLOW_HIGH]>.99);
    const double deep=moving(61000.,7600.);
    TEST(deep>hot && deep<1.);
    TEST(moving(61000.,7600.,90.)<deep && moving(61000.,7600.,1000.)==0.);
    TEST(moving(4000.,0.)==0.);
    const double slow=moving(4000.,10.);
    TEST(slow>0. && slow<hot && pose[SI_S_FLOW_HIGH]<.01);
    TEST(moving(4000.,40.)>slow);
    chase[SI_E_AIR]=.5;
    TEST(moving(4000.,10.)<slow);
    chase[SI_E_AIR]=0.;
    TEST(moving(4000.,100.)==0.);
    chase[SI_E_AIR]=1.;
    chase[SI_E_CABIN]=2.;
    TEST(moving(4000.,600.)==0.);
    TEST(!si_listen_motion(chase,pose,-1.,0.));
    TEST(!si_listen_motion(chase,pose,20.,std::numeric_limits<double>::infinity()));
    TEST(!si_listen_motion(nullptr,pose,20.,0.));
    TEST(!si_listen_motion(chase,nullptr,20.,0.));
    // Room coordinates are local to the fitting rig. One metre to the right,
    // 2 m to the left, then 3 m above the eye. Same pressure on each suit.
    double room[SI_ROOM_INPUT]{};
    room[SI_R_RIGHT]=1;
    room[SI_R_RATE]=1;
    for (int i=0;i<3;i++) {
        auto* p=room+SI_R_STATIONS+i*SI_R_STRIDE;
        p[i==2?2:0]=i==0?1:i==1?-2:3;
        p[3]=35463.75;
        p[4]=2; // relief
        p[5]=i==0;
        p[7]=.65; // closed faceplate transmission
    }
    TEST(si_listen_room(room,pose));
    TEST(pose[SI_S_ROOM]==1 && !pose[SI_S_CABIN] && pose[SI_S_DELAY]<0);
    const auto* a=pose+SI_S_STATIONS;
    const auto* b=a+SI_S_STRIDE;
    const auto* c=b+SI_S_STRIDE;
    TEST(a[0]>b[0] && b[0]>c[0] && c[0]>0);
    TEST(a[1]>0 && b[1]==0 && a[2]>0);
    TEST(a[3]>.99 && b[3]<-.99 && std::abs(c[3])<1.e-9);
    TEST(std::abs(a[4]-1./343.)<1.e-10);
    const double vent=a[0];
    room[SI_R_STATIONS+3]=0;
    TEST(si_listen_room(room,pose) && a[0]==0);
    room[SI_R_STATIONS+4]=1;
    TEST(si_listen_room(room,pose) && a[0]>0 && a[0]<vent);
    room[SI_R_STATIONS+3]=-1;
    TEST(!si_listen_room(room,pose));
    room[SI_R_STATIONS+3]=std::numeric_limits<double>::quiet_NaN();
    TEST(!si_listen_room(room,pose));
    std::printf("Wind, remote, tower, receding emitter, screening, vacuum and cabin passed. Still-air remote %.6f s\n",lag);
}
