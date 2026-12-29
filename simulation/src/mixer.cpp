#include "sitara/audio.h"
#include "sitara/math.hpp"
#include <array>
#include <new>

namespace {
using sitara::tau;

// Interpolated random pressure at absolute time. No recorded sound, loop
// boundaries or dependency on the number of device callbacks since launch.
double value(uint32_t i) {
    i^=i>>16;i*=0x7feb352du;i^=i>>15;i*=0x846ca68bu;i^=i>>16;
    return double(i)*(2./4294967296.)-1.;
}
double noise(double t,double grid,uint32_t key) {
    const double x=t*grid;
    const auto i=static_cast<int64_t>(std::floor(x));
    const double f=x-i;
    const auto h=uint32_t(i)+key*0x9e3779b9u;
    return value(h)*(1.-f)+value(h+1)*f;
}
double sine(double freq,double time){return std::sin(freq*tau*time);}
double gate(double x) {
    x=std::clamp(x,0.,1.);
    return x*x*(3.-2.*x);
}
double strike(double t,double f,double decay) {
    return t<0 || t>12./decay?0:std::exp(-t*decay)*sine(f,t);
}
double spark(double t,double freq,uint32_t key) {
    // Irregular, rapidly rising pressure changes on top of the jet spectrum.
    const double x=t*freq;
    const auto i=static_cast<int64_t>(std::floor(x));
    const double f=x-i;
    const auto h=uint32_t(i)+key*29809u;
    const double height=value(h);
    const double s=f-.32-.24*value(h^589u);
    if (s<=0 || s>.4 || height<.11) return 0;
    return height*height*2.*gate(s*240.)*(1.-22.*s)*std::exp(-s*20.);
}
// Second-order Butterworth high-pass at 17 Hz to keep slow cell changes
// and the positive pressure tails of impulses out of the speaker mix.
struct Coupling {
    double a{},b{};
    double filter(double x,double k,double norm) {
        const double high=(x-(1.41421356237+k)*a-b)*norm;
        const double band=high*k+a;
        a=band+high*k;
        b+=2*k*band;
        if (std::abs(a)+std::abs(b)<1e-14) a=b=0;
        return high;
    }
};
struct Stereo {
    double l{},r{};
    void pan(double x,double direction) {
        l+=x*std::sqrt(1.-.82*direction);
        r+=x*std::sqrt(1.+.82*direction);
    }
    void centre(double x) {l+=x;r+=x;}
};
double rocket(double t,double bright,uint32_t key) {
    // Correlated low plume fluctuations, fine mixing and sparse crackle.
    // Subtract slowly varying components to cut quasi-static energy.
    const double bass=noise(t,62,key)-.5*(noise(t+.008,62,key)+noise(t-.008,62,key));
    const double fizz=noise(t,515,key+6)*.21+noise(t,1471,key+5)*.14+
                      noise(t,5909,key+8)*.088+spark(t,162,key+9)*.46;
    const double body=bass*.83+noise(t,133,key+2)*.54+noise(t,281,key+3)*.27;
    const double fluct=1.+.24*noise(t,4.8,key+7)+.14*noise(t,18.3,key+4);
    return fluct*(body+(.15+.85*bright)*fizz);
}
// Short, nonverbal data receiver monitor. No broadcast recordings.
// The first dispatch opens the squelch. A readback request carries
// an extra burst. Derive the carrier from event age for exact seeks.
double receiver(double t,int code,uint32_t key){
    if (t<0 || t>.68 || !code) return 0.;
    const double gateIn=gate(t*320.),gateOut=1.-gate((t-.54)*9.);
    const double open=gateIn*gateOut;
    const double hush=(noise(t,3700,key)-.72*noise(t,660,key+1))*.017;
    const double click=.046*(strike(t,536,91)-strike(t-.57,816,73));
    const auto block=[&](double dt){
        if(dt<0. || dt>.218)return 0.;
        const double chirp=sine(1120.,dt+.0009*sine(39.,dt));
        return gate(dt*90.)*gate((.218-dt)*100.)*.038*chirp;
    };
    return open*(hush+block(t-.064)+(code==2?block(t-.297):0.))+click;
}
double impact(double t,double bright,uint32_t key) {
    if (t<0 || t>8) return 0;
    const double shock=.82*strike(t,23,13)+.46*strike(t,52,29)+.35*strike(t-.047,32,16);
    const double crack=bright*strike(t,.5*183.,47)*.32;
    const double spill=gate(t*12.)*(1.-gate((t-2.5)/4.4));
    const double spray=gate((t-.7)*4.)*(1-gate((t-5.35)*1.5));
    // Scatter the delayed front off the launch works. Keep early
    // reflections causally after the direct impulse at every microphone.
    const double slap=.12*strike(t-.071,79,17)+.085*strike(t-.163,47,10);
    return .42*(shock+crack+slap)+spill*rocket(t,bright,key+17)*.136+
           spray*bright*(noise(t,1900,key+1)+noise(t,5300,key+65))*.029;
}
double breath(double t,uint32_t key) {
    const double cycle=t*.204+.018*noise(t,.095,key);
    const double f=cycle-std::floor(cycle);
    const double in=gate((f-.08)/.18)*(1.-gate((f-.26)/.11));
    const double out=gate((f-.405)/.10)*(1.-gate((f-.54)/.34));
    return ((1.3*in+out)*noise(t,1050,key+1)+(in+.45*out)*noise(t,3840,key+2)
              +.42*out*noise(t,370,key+3))*.014;
}
double contact(double t,int cue,uint32_t key) {
    if (cue<=0 || t<0 || t>1.5) return 0;
    if (cue==SI_CUE_STAGE)
        return .25*strike(t,43,9)+.14*strike(t,106,18)+.08*strike(t-.042,77,9);
    const bool belt=cue==SI_CUE_BELT,hatch=cue==SI_CUE_HATCH;
    const double delay=belt?.055:hatch?.109:.018;
    const double noise1=gate(2400*t)*std::exp(-76*t);
    const double second=std::max(0.,t-delay);
    const double noise2=gate(2560*second)*std::exp(-112*second);
    return (belt?.13:hatch?.17:.081)*(
        (noise1+.8*noise2)*noise(t,8100,key)+.57*strike(t,belt?1080:480,105)+
        .42*strike(t-delay,1611,64)+.57*strike(t-delay,hatch?83:281,hatch?14:44));
}
double limit(double x) {
    // Smooth, bounded output. No device gain is changed.
    return x/std::sqrt(1.+x*x/(.745*.745));
}
} // namespace

struct si_synth {
    std::array<double,SI_MIX_SIZE> p{},target{};
    std::array<double,SI_LEVELS> level{},goal{};
    double scratch[SI_MIX_SIZE+int(SI_LEVELS)]{};
    float out[SI_AUDIO_BLOCK*2]{};
    bool ready=false;
    double clock{},offset{},step=1.,tail{},fresh{},start{},lastL{},lastR{};
    Coupling left,right;
    double tone[2]{},slope[2]{1,1};
    int blend=0;

    void pose(const double* next,const double* gains,bool seek) {
        const double world=next[SI_S_TIME],speed=next[SI_S_RATE];
        const bool jump=seek || !ready || world<target[SI_S_TIME]-1e-7 ||
            std::abs(world-clock)>.31 || next[SI_S_SEED]!=target[SI_S_SEED] ||
            next[SI_S_ROOM]!=target[SI_S_ROOM] || speed!=target[SI_S_RATE] || (next[SI_S_MET]>=0 && target[SI_S_MET]<0);
        const double elapsed=world-target[SI_S_TIME];
        for (int i=0;i<2;i++) {
            const int k=i?SI_S_SECOND:SI_S_JET;
            if (jump || !target[k] || !next[k] || std::abs(next[k+1]-tone[i])>.2) {
                tone[i]=next[k+1];slope[i]=1.;
            } else if (elapsed>0) {
                const auto ratio=(next[k+1]-target[k+1])/elapsed;
                // Sound follows emission time. Bound pitch close to a caustic.
                slope[i]=std::clamp(ratio+(next[k+1]-tone[i])*3.,-2.,2.);
            }
        }
        if (jump || elapsed>0) fresh=0.;
        if (jump) {
            clock=world;
            step=1.;
            std::copy_n(next,SI_MIX_SIZE,p.begin());
            std::copy_n(gains,SI_LEVELS,level.begin());
            // A seek wipes old transients. Ordinary interlocks retain only
            // the last sample for a click-free release into silence.
            if (seek || !ready) lastL=lastR=0.;
            left={};right={};
            tail=1.;start=0.;
        } else if (elapsed>0 && speed==1.) {
            // Protect the leading wave against jitter in visual updates.
            // Device time and game time can differ by a tick at a frame edge.
            const double met=next[SI_S_MET];
            step=met>=0 && met<8. && std::abs(world-clock)<.12 ? 1. :
                std::clamp(1.+(world-clock)*.25,.985,1.015);
        }
        offset=next[SI_S_MET]>=0 ? world-next[SI_S_MET] : -1.;
        std::copy_n(next,SI_MIX_SIZE,target.begin());
        std::copy_n(gains,SI_LEVELS,goal.begin());
        blend=480;
        ready=true;
    }
    Stereo sample(double t,double age) const {
        const auto seed=static_cast<uint32_t>(p[SI_S_SEED]);
        Stereo s;
        const double outside=level[SI_BUS_AIR];
        if (p[SI_S_ROOM]>.5) {
            for (int i=0;i<3;i++) {
                const auto* a=p.data()+SI_S_STATIONS+i*SI_S_STRIDE;
                const auto key=seed+511u+static_cast<unsigned>(i)*37u;
                const double time=t-a[4];
                if (a[0]>0 && outside) {
                    const double hiss=noise(time,9200,key)-.34*noise(time,1430,key+1);
                    s.pan(.061*outside*a[0]*hiss,a[3]);
                }
                if (a[1]>0 && level[SI_BUS_AMBIENCE]) {
                    // G147 supports harmonics and broadband motor noise.
                    // Frequencies are fictional and differ between units.
                    const double bpf=344.+i*6;
                    const double fan=.006*sine(bpf,time)+.002*sine(2.*bpf,time)+
                        .012*noise(time,1830,key+2)+.004*noise(time,6510,key+3);
                    s.pan(level[SI_BUS_AMBIENCE]*a[1]*fan,a[3]);
                }
                if (level[SI_BUS_CREW])s.pan(level[SI_BUS_CREW]*a[2]*breath(time+i*1.16,key+4),a[3]);
            }
            return s;
        }
        if (outside && !p[SI_S_CABIN] && p[SI_S_FLOW]>0.) {
            // Pressure over the chase pickup. Keep the broad rumble
            // coherent across ears, with less correlated fine turbulence.
            // Fixed noise grids avoid phase jumps on a changing Mach number.
            const double high=p[SI_S_FLOW_HIGH];
            const double gain=outside*p[SI_S_FLOW]*(1.+.18*noise(t,6.4,seed+201)+.11*noise(t,28.,seed+202));
            const double low=.207*noise(t,142.,seed+203)+.141*noise(t,374.,seed+204);
            const double rush=(.048+.077*high)*noise(t,1380.,seed+205);
            s.centre(gain*(low+rush));
            const double fine=.019+.049*high;
            s.l+=gain*(.057*noise(t,603.,seed+206)+fine*noise(t,5770.,seed+207));
            s.r+=gain*(.057*noise(t,591.,seed+208)+fine*noise(t,5720.,seed+209));
        }
        if (outside && p[SI_S_VENT]>0) {
            const double v=t-p[SI_S_VENT_DELAY];
            const double shut=age<0 || p[SI_S_RESTRAINED]>.5?1.:1.-gate((age-p[SI_S_VENT_DELAY])*6.);
            const double hiss=noise(v,1943,seed+43)+noise(v,8100,seed+39)*.7;
            s.pan(outside*.046*shut*p[SI_S_VENT]*hiss*(.85+.14*sine(.33,v)),p[SI_S_VENT_PAN]);
        }
        if (outside && age>=0 && (p[SI_S_DELAY]<0 || age>=p[SI_S_DELAY])) {
            if (p[SI_S_BLAST]>0 && p[SI_S_DELAY]>=0) {
                const double y=impact(age-p[SI_S_DELAY],p[SI_S_BRIGHT],seed);
                s.pan(outside*p[SI_S_BLAST]*y,p[SI_S_PAN]);
            }
            for (int i=0;i<2;i++) {
                const int k=i?SI_S_SECOND:SI_S_JET;
                if (p[k]<=0) continue;
                const double leading=p[SI_S_DELAY]<0?1.:gate((age-p[SI_S_DELAY])*125.);
                const double attack=gate(tone[i]*16.)*leading;
                const double jet=rocket(tone[i],p[k+4],seed+86)*attack;
                s.pan(outside*.235*p[k]*jet,p[k+3]);
            }
        }
        if (p[SI_S_BREEZE]>0) {
            const double gain=p[SI_S_BREEZE]*level[SI_BUS_AMBIENCE]*
                (.019+.009*noise(t,.64,seed+32)+.003*noise(t,2.9,seed+23));
            s.centre((noise(t,190,seed+24)*.61+noise(t,444,seed+26)*.28)*gain);
            s.l+=gain*(noise(t,1980,seed+27)*.3+noise(t,630,seed+28)*.28);
            s.r+=gain*(noise(t,2100,seed+29)*.3+noise(t,615,seed+30)*.28);
        }
        if (p[SI_S_CABIN]>0) {
            const double wobble=.033*noise(t,.71,seed+17);
            const double fan=.004*sine(94,t+wobble*.01)+.002*sine(376,t+wobble*.003)
                             +.011*noise(t,779,seed+34)+.007*noise(t,3200,seed+36);
            s.pan(level[SI_BUS_AMBIENCE]*fan,-.34);
            s.pan(level[SI_BUS_CREW]*breath(t,seed+80),.12);
            const double structure=level[SI_BUS_STRUCTURE];
            if (age>=0 && (p[SI_S_STRUCTURE]>0 || p[SI_S_BUFFET]>0)) {
                const double excitation=noise(t,24,seed+163);
                const double frame=.46*noise(t,113,seed+5)+.4*sine(54,t)*excitation+
                    .25*sine(109,t)*noise(t,14,seed+97)+.12*noise(t,350,seed+61);
                const double vibrate=p[SI_S_STRUCTURE]*(.31*strike(age,42,11)+.244*frame*gate(age*30.));
                const double air=p[SI_S_BUFFET]*(.11*noise(t,274,seed+64)+.056*noise(t,973,seed+53));
                const double panel=p[SI_S_BUFFET]*noise(t,19,seed+91)*sine(177.,t)*.021;
                s.pan(structure*panel,-.52);
                s.centre(structure*(air+vibrate));
            }
            s.pan(structure*contact(t-p[SI_S_SWITCH],int(p[SI_S_CUE]),seed+31),.19);
            if (p[SI_S_LINK]>0. && level[SI_BUS_RADIO]>0.) {
                const auto code=int(p[SI_S_LINK]);
                const double elapsed=t-p[SI_S_LINK_TIME],lead=p[SI_S_LINK_LEAD];
                double monitor=receiver(elapsed,code,seed+213);
                if (code==2 && lead>0.)
                    monitor+=receiver(elapsed+lead,1,seed+213);
                s.centre(level[SI_BUS_RADIO]*monitor);
            }
        }
        return s;
    }
    void render(int frames,int hz) {
        const double seconds=1./hz;
        const double rate=target[SI_S_RATE];
        // A fast-forward never predicts future commands or replays a backlog
        // on return to 1x. Stop a disconnected source instead of droning.
        const double k=std::tan(.5*tau*17.*seconds);
        const double norm=1./(1.+1.41421356237*k+k*k);
        const bool active=ready && rate>0 && rate<=1;
        for (int i=0;i<frames;i++) {
            if (blend>0) {
                const double f=1./blend--;
                for (int k=0;k<SI_MIX_SIZE;k++) {
                    if (k==SI_S_CUE || k==SI_S_SWITCH || k==SI_S_CABIN || k==SI_S_RESTRAINED || k==SI_S_DELAY ||
                        k==SI_S_SEED || (target[SI_S_ROOM]==0. && k>=SI_S_LINK && k<=SI_S_LINK_LEAD))
                        p[k]=target[k];
                    else p[k]+=(target[k]-p[k])*f;
                }
                for (int k=0;k<SI_LEVELS;k++) level[k]+=(goal[k]-level[k])*f;
            }
            double l=0.,r=0.;
            const double master=level[SI_BUS_MASTER]*(1.-gate((fresh-.16)*20.));
            const double age=offset<0?-1.:clock-offset;
            if (active && master>0.) {
                auto pair=sample(clock,age);
                auto output=[&](double x) {
                    const double y=level[SI_BUS_QUIET]>.5?.136*std::tanh(x*5.3):x;
                    return master*y*gate(start*180.);
                };
                l=output(left.filter(pair.l,k,norm));r=output(right.filter(pair.r,k,norm));
            } else {
                left={};right={};
            }
            if (tail>0.) {
                l+=lastL*tail;r+=lastR*tail;
                tail=std::max(0.,tail-180.*seconds);
            }
            // Fold after both channel histories and the transition tail.
            // Folding the sources first leaves residual stereo filter state.
            const double mid=.5*(l+r);
            l+=(mid-l)*level[SI_BUS_MONO];
            r+=(mid-r)*level[SI_BUS_MONO];
            if (level[SI_BUS_MONO]==1.) l=r=mid;
            out[2*i]=float(limit(l));out[2*i+1]=float(limit(r));
            if (tail<=0.) { lastL=l;lastR=r; }
            if (active) {
                const double delta=step*seconds*rate;
                clock+=delta;
                for (int j=0;j<2;j++) tone[j]+=slope[j]*delta;
            }
            start+=seconds;fresh+=seconds;
        }
    }
};

int si_synth_fields(){return SI_MIX_SIZE;}
si_synth* si_synth_new(){return new(std::nothrow) si_synth;}
void si_synth_free(si_synth* s){delete s;}
double* si_synth_buffer(si_synth* s){return s?s->scratch:nullptr;}
const float* si_synth_output(const si_synth* s){return s?s->out:nullptr;}
int si_synth_pose(si_synth* s,const double* p,const double* levels,int seek) {
    if (!s || !p || !levels) return 0;
    for (int i=0;i<SI_MIX_SIZE;i++) if (!std::isfinite(p[i])) return 0;
    for (int i=0;i<SI_LEVELS;i++)
        if (!std::isfinite(levels[i]) || levels[i]<0. || levels[i]>1.) return 0;
    if (p[SI_S_SEED]<0 || p[SI_S_SEED]>4294967295. || p[SI_S_TIME]<0 ||
        p[SI_S_TIME]>604801. || p[SI_S_RATE]<0 || p[SI_S_CUE]<0 || p[SI_S_CUE]>double(SI_CUE_STAGE))
        return 0;
    s->pose(p,levels,seek!=0);
    return 1;
}
int si_synth_render(si_synth* s,int frames,int sample_rate) {
    if (!s || frames<1 || frames>SI_AUDIO_BLOCK || sample_rate<16000 || sample_rate>192000) return 0;
    s->render(frames,sample_rate);
    return frames;
}
