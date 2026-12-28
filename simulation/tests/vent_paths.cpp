// Apply real pilot windows to both presentation solvers, with no devices.
#include "sitara/audio.h"
#include "sitara/plume.h"
#include <array>
#include <iomanip>
#include <iostream>

int main(){
    auto* plume=si_plume_new();
    if(!plume)return 1;
    auto* q=si_plume_input(plume);
    q[SI_FX_RIGHT]=q[SI_FX_UP+2]=1;
    q[SI_FX_AXIS+2]=-1;
    q[SI_FX_PAD+1]=90;
    q[SI_FX_VENT+1]=92;
    q[SI_FX_VENT+2]=31.51;
    double in[SI_EAR_INPUT]{},pose[SI_MIX_SIZE]{};
    in[SI_E_MET]=-1;in[SI_E_RATE]=in[SI_E_RIGHT]=1;in[SI_E_SWITCH]=-1;
    // Receiver lines at vent height including the 8.5 km range cutoff.
    const std::array<double,8> stations={3.,37.,170.,352.,1800.,6500.,8480.,8700.};
    auto* words=q+SI_FX_VENT_TRAIL;
    std::cout<<std::setprecision(16);
    double pressure;
    while(std::cin>>in[SI_E_TIME]){
        if(!(std::cin>>in[SI_E_SEED]>>in[SI_E_AIR]>>in[SI_E_WIND]>>pressure>>q[SI_FX_VENT_AGE]))return 2;
        for(int j=0;j<SI_VENT_WORDS;++j)if(!(std::cin>>words[j]))return 2;
        for(int low=0;low<2;++low){
            const auto n=si_plume_render(plume,in[SI_E_TIME],-1,pressure,
                                          static_cast<unsigned>(in[SI_E_SEED]),0,low);
            if(n<0 || n!=si_plume_count(plume,SI_MIST))return 3;
            std::cout<<n<<' ';
        }
        for(double station:stations){
            in[SI_E_EYE]=station;
            in[SI_E_EYE+2]=31.51;
            if(!si_listen_history(in,0,pose,q[SI_FX_VENT_AGE],words))return 4;
            std::cout<<(pose[SI_S_VENT]>0?pose[SI_S_VENT_DELAY]:-1.)<<' ';
        }
        std::cout<<'\n';
    }
    si_plume_free(plume);
    return !std::cin.eof();
}
