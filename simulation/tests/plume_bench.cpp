#include "sitara/plume.h"
#include <algorithm>
#include <array>
#include <chrono>
#include <cstdio>

int main(){
    auto* f=si_plume_new();
    if(!f)return 1;
    auto* p=si_plume_input(f);
    p[0]=1;p[5]=1;p[11]=-1;p[12]=-3;
    p[6]=0;p[7]=100;p[8]=-32;p[66]=p[67]=1800;
    p[36]=-3.92;p[37]=100;p[38]=21;
    p[39]=3.92;p[40]=100;p[41]=21;
    for(bool low:{false,true})for(bool held:{false,true}){
        std::array<double,2001> samples{};
        using Clock=std::chrono::steady_clock;
        int peak=0;
        for(int i=-200;i<int(samples.size());++i){
            const double t=4.+(held?0.:.05*(i%12));
            const auto start=Clock::now();
            const int n=si_plume_render(f,t+60,t,100000,271226,3,low);
            const double us=std::chrono::duration<double,std::micro>(Clock::now()-start).count();
            if(n<0)return 2;
            peak=std::max(peak,n);
            if(i>=0)samples[i]=us;
        }
        std::sort(samples.begin(),samples.end());
        std::printf("%s %s, max %d quads, feed 2001 frames, median %.3f us p95 %.3f us\n",
            low?"Low":"High",held?"unchanged":"new ticks",peak,samples[1000],samples[1900]);
    }
    si_plume_free(f);
}
