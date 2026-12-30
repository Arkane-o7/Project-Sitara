#include "sitara/plume.h"
#include "sitara/solar_beam.hpp"
#include "pad_frame.hpp"
#include "plume_scale.hpp"
#include "vent.hpp"
#include <array>
#include <new>

namespace {
using namespace sitara;

double smooth(double a,double b,double value){
    const double t=std::clamp((value-a)/(b-a),0.,1.);
    return t*t*(3.-2.*t);
}
struct Stream {
    uint32_t x;
    double next(){
        x=x*1664525u+1013904223u;
        uint32_t b=(x^(x>>16))*0x7feb352du;
        b=(b^(b>>15))*0x846ca68bu;
        return double(b^(b>>16))/4294967296.;
    }
    double signedUnit(){return next()*2-1;}
    int sprite(){return int(next()*12);}
};
struct Card {
    Vec3 p,r,u,rgb;
    double depth,alpha;
    int tile,order;
};
constexpr Vec3 white{1.,.966,.879},amber{1.,.329,.062};
constexpr Vec3 emission{1.,.79,.51};

} // namespace

struct si_plume {
    std::array<double,SI_FX_INPUT> state{},last{};
    std::array<double,16> spill{};
    std::array<double,3> solar{};
    bool ready=false,changed=true;
    std::array<Card,SI_FX_LIMIT> sprites{};
    std::array<float,SI_FX_LIMIT*4*SI_FX_STRIDE> vertices{};
    int counts[SI_CHANNELS]{};
    int total=0;
    double lamp=0,world=0,age=-1,pressure=0;
    Vec3 right,up,front,pad,wind,down;
    bool low=false;
    unsigned seed=0,fire=0;

    Vec3 point(int i) const {return {state[i],state[i+1],state[i+2]};}
    void card(int channel,Vec3 at,Vec3 horizontal,Vec3 vertical,Vec3 rgb,double alpha,int tile,
              double threshold=.001){
        if (alpha<threshold) return;
        if (total>=SI_FX_LIMIT){total=SI_FX_LIMIT+1;return;}
        sprites[total]={at,horizontal,vertical,rgb,at.dot(front),std::min(1.,alpha),tile,total};
        ++counts[channel];++total;
    }
    void cloud(int channel,Vec3 at,double size,double roll,Vec3 rgb,double alpha,int tile){
        const double u=size*std::cos(roll),v=size*std::sin(roll);
        card(channel,at,right*u+up*v,up*u-right*v,rgb,alpha,tile);
    }
    // Distance and lifetime are independent of sampling rate. Recreate parcels
    // from their absolute birth indices, including parcels alive at scene load.
    void vent(bool restrained){
        const VentWindow window{state[SI_FX_VENT_AGE],state.data()+SI_FX_VENT_TRAIL};
        if (restrained?pad.length()>12000.:age>6.4) return;
        const Vec3 mouth=point(SI_FX_VENT);
        const double step=low?.166:.083;
        const int last=int(std::floor(world/step));
        for(int k=last;k>=last-int(6.4/step);--k){
            const double born=k*step;
            const double t=world-born;
            if (!window.emitted(t)) continue;
            if (!restrained && age>=0 && t<=age) continue;
            Stream r{seed^uint32_t(low?2*k:k)*1177u};
            const double pulse=.69+.18*std::sin(born*1.91)+.13*std::sin(born*.72);
            const double spread=1-std::exp(-1.65*t);
            const Vec3 thrust=installed({-.88,2.23,-.25})*spread;
            const Vec3 eddy=Vec3{r.signedUnit(),r.signedUnit(),r.signedUnit()}*(.068+.31*t);
            const Vec3 pos=mouth+thrust+eddy+wind*(t-.61*spread)-Z*(.23*t+.08*t*t);
            const double alpha=pulse*smooth(0,.09,t)*(1-smooth(.03,6.4,t))/(1+1.58*t);
            cloud(SI_MIST,pos,.078+(.55+.24*r.next())*t,r.signedUnit()*.81+.32*t,
                  Vec3{.62,.733,.89},alpha*(low?.78:.47),r.sprite());
        }
    }

    // Ballistic sheets from opposed nozzle banks. The front and aft headers
    // become visible at different times in the M6 film. Speeds are estimates.
    void water(){
        if (age<.70 || age>7.7) return;
        const int n=low?9:18;
        for(int i=0;i<4;i++){
            const Vec3 at=point(SI_FX_BANK+3*i);
            const double delay=i<2?1.17:.70;
            const double s=i<2?1.:-1.;
            for(int j=0;j<n;j++){
                const double t=(j+.39)*.345/n;
                const double start=age-delay-t;
                const double flow=smooth(0.,.135,start)*(1.-smooth(5.3,6.05,start));
                if (flow<.002)continue;
                const double y=33.6*t;
                const double h=1.01*t-4.905*t*t;
                const double size=.26+1.3*t;
                const Vec3 p=at+installed({0,s*y,h})+wind*(.031*t);
                // Overlapping jetlets coalesce into a single fan. Two planes
                // retain the sheet edge for cameras close to deck height.
                const double flicker=.90+.095*std::sin(world*29.+i*1.32-23.*t);
                card(SI_WATER,p,installed(X)*(1.78+2.*t),installed(Y)*(s*14./n)+Z*(.086-.43*t),
                     Vec3{.72,.81,.89}*flicker,flow*.87,15);
                for(int col=low?-1:-2;col<=(low?1:2);col++){
                    const double x=(low?1.15:.66)*col;
                    const Vec3 off=installed(X)*(x*(1+t)) + Z*(.2*size*std::sin(19*world-31*t+col));
                    const double heat=smooth(4.,9.,y)*(1-smooth(2.,5.,age));
                    cloud(SI_WATER,p+off,size*(low?2.4:1.64),.1*col,
                        white*.74+Vec3{1.,.56,.17}*(2.8*heat),flow*(.4+.2*flicker),2+(j+4*col+12)%9);
                }
            }
        }
    }
    void deflection(){
        if(age<0 || age>=38.)return;
        const double interval=low?.096:.032;
        // Paired lateral outlets beneath the deck and a second, rising
        // population where the exhaust impinges on the platform.
        for(int k=0;k*interval<7.5;++k){
            const double emit=k*interval;
            double t=age-emit;
            if(t<=0 || t>29.)continue;
            Stream r{seed+uint32_t(low?3*k:k)*3157u};
            const double side=(k%2)?1.:-1.;
            const double force=std::exp(-emit*.48);
            const double x=1-std::exp(-t/(.83+1.67*r.next()));
            const double distance=(.44+.91*r.next())*(8.+34.*force)*x;
            const double height=(.5+2.36*r.next())*(.41+force)*t;
            const Vec3 drift=wind*(t-1.4*(1-std::exp(-t/1.4)));
            const Vec3 at=point(SI_FX_DUCT+(side>0?3:0));
            // Vorticity rolls material back over each outlet. Use plume
            // age and the installed basis, independent of camera and LOD.
            const double curl=(2.9*x+.26*t)*force;
            const double angle=t*1.16+emit*3.78;
            const Vec3 p=at+drift+installed({side*(distance+curl*std::sin(angle)),
                    r.signedUnit()*(2.28+distance*.24+t),
                    1.72*r.signedUnit()+height+distance*.18+curl*(1.-std::cos(angle))});
            const double rise=smooth(0.,.16,t);
            const double vol=(.74+.54*r.next())*(3.22+8.4*x+2.42*std::sqrt(t)+.61*t);
            const double fade=(1-smooth(3.,7.5,emit))*(1-smooth(7.,29.,t));
            const double shade=(.38+.65*force+.19*r.next())*
                (.63+.37*smooth(-1.,9.,p.z-at.z));
            const double hot=std::exp(-.33*t-.41*emit)*smooth(.69,2.65,age);
            const Vec3 rgb=white*shade+amber*(.67*hot);
            cloud(SI_STEAM,p,vol,r.signedUnit()+side*.177*t,rgb,
                  fade*rise*(low?.95:.74),r.sprite());
            if(k%2==0 && age>.54) {
                const double sign=r.next()>.5?1.:-1.;
                const double span=1.67*std::sqrt(t);
                const double extent=(4.5+3.16*r.next())*x;
                const Vec3 q=pad+drift+installed({sign*(3.6+extent)+span*r.signedUnit(),
                  r.signedUnit()*(1.6+span+extent),-.87+t*(1.05+2.64*r.next())});
                const double radius=(.88+3.02*std::sqrt(t)+t*1.36)*(.73+.51*r.next());
                const Vec3 body=Vec3{.29,.285,.27}*(.65+.68*r.next())+white*(.58*force);
                cloud(SI_STEAM,q,radius,sign*(.47+.17*t),body+amber*(hot*2.7),
                    fade*rise*smooth(.54,1.23,age)*(low?.86:.54),r.sprite());
            }
        }
    }

    // Estimated visible envelope in vacuum. Track the bell axis, use a
    // virtual source for dilution and sample more densely at the throat.
    // An axial view integrates a short column instead of stacking a bright
    // camera-facing disc at every station. No air, wake or deck interaction.
    void vacuum(Vec3 origin,Vec3 axis,double power,bool pulse) {
        if(power<=0)return;
        const double exit=pulse?.0555:.158; // inner rims in service.py
        const double reach=pulse?.44:jetReach[4];
        const int n=pulse?5:low?10:15;
        const int channel=pulse?SI_RCS:SI_BURN;
        const double axial=std::clamp(axis.cross(front).length(),0.,1.);
        const Vec3 side=axial<1e-6?right:axis.cross(front)/axial;
        const Vec3 face=side.cross(front).unit();
        const auto station=[=](int i){
            const double u=double(i)/n;
            return reach*u*(.42+.58*u);
        };
        for(int j=0;j<n;++j){
            const double a=station(j),b=station(j+1);
            const double d=.5*(a+b),t=d/reach;
            const double width=exit+.43*d;
            const double column=exit+.255*d;
            const double density=exit*exit/(column*column);
            const double weight=power*density*(1.-.70*t);
            const Vec3 at=origin+axis*d;
            const double spread=std::min(d,(b-a)*2.25);
            const Vec3 rgb=Vec3{1.08,.91,.77}*(1.-t)+Vec3{.42,.44,.49}*t;
            card(channel,at,side*width,axis*spread,rgb,(pulse?.42:.25)*weight,14);
            const double depth=(1.-axial)*width+axial*spread;
            const double alpha=.10*axial+.43*(1.-axial)*(b-a)/exit;
            card(channel,at,side*width,face*depth,rgb,weight*alpha,14);
        }
    }

    void service() {
        const double rate=state[SI_FX_RCS_FLOW];
        // The flight model charges both systems to one tank.
        const double main=state[SI_FX_FLOW+4]-rate;
        if((fire&16u) && main>0) {
            const double power=std::sqrt(std::clamp(main/.71,0.,1.));
            for(int i=0;i<5;++i)vacuum(point(SI_FX_NOZZLE+15+3*i),down,power,false);
        }
        if(rate<=0)return;
        const auto torque=point(SI_FX_RCS_TORQUE);
        const double count=state[SI_FX_RCS_COUNT];
        if(count<=0 || count!=2*((torque.x!=0)+(torque.y!=0)+(torque.z!=0)))return;
        // Nominal 100 N and illustrative 285 s, for visual intensity only.
        const double power=std::sqrt(std::clamp(rate*285.*9.80665/(count*100.),0.,1.));
        // Illustrate each signed ideal couple with two opposite sockets.
        // Valve assignments are illustrative. See the service plume study.
        auto nozzle=[&](int bank,int j){
            const int start=SI_FX_RCS_EXIT+12*bank;
            const auto tangential=point(start)-point(start+3);
            const auto vertical=point(start+6)-point(start+9);
            const auto normal=tangential.cross(vertical).unit();
            if(normal.length()<.9)return;
            // Half the tip separation gives the axial throw of a bell.
            // The remaining radial throw comes from blender/service.py.
            const auto axis=(normal*.083+(j<2?tangential:vertical)*(j%2?-.5:.5)).unit();
            vacuum(point(start+3*j),axis,power,true);
        };
        if(torque.x!=0){nozzle(0,torque.x>0?3:2);nozzle(2,torque.x>0?2:3);}
        if(torque.y!=0){nozzle(1,torque.y>0?3:2);nozzle(3,torque.y>0?2:3);}
        if(torque.z!=0){nozzle(0,torque.z>0?1:0);nozzle(2,torque.z>0?1:0);}
    }

    // Estimated CE20 luminosity. Project each expanding cross section as
    // a soft ellipsoid. Integrate density over a short length of gas, then
    // conserve its contribution across camera angles and sampling rates.
    // See research/upper-light.md for the limits of the visual fit.
    void cryogenic(Vec3 outlet,double power) {
        constexpr double lip=.690; // Inner radius in blender/cryogenic.py
        constexpr double reach=jetReach[3];
        const int n=low?20:34;
        const Vec3 normal=down.cross(front);
        const double lateral=std::clamp(normal.length(),0.,1.);
        const Vec3 side=lateral<1.e-6?right:normal/lateral;
        const Vec3 face=side.cross(front).unit();
        const double axial2=1.-lateral*lateral;
        const auto plane=[=](int i){
            const double u=double(i)/n;
            return reach*u*(.29+.71*u);
        };
        // G178. Once ambient pressure is negligible relative to the
        // reported exit pressure, spreading approaches a fixed limit.
        const double expansion=1.-std::sqrt(std::clamp(pressure/5000.,0.,1.));
        for(int j=0;j<n;++j){
            const double a=plane(j),b=plane(j+1),d=.5*(a+b);
            const double width=lip+(.19+.29*expansion)*d;
            const double column=lip+(.13+.105*expansion)*d;
            const double density=lip*lip/(column*column);
            const double length=2.28*(b-a);
            const double span=std::sqrt(axial2*width*width+lateral*lateral*length*length);
            const double weight=.285*power*density*(b-a)/span*(1.-smooth(.45,1.,d/reach));
            const double hot=lip/column;
            const Vec3 tint=Vec3{.22,.345,.59}*(1.-hot)+Vec3{.76,.81,.93}*hot;
            // Discard only negligible samples. A fixed .001 cut loses
            // more light in the axial view, where weights are distributed
            // over a larger area at the tail of each projected ellipse.
            card(SI_BURN,outlet+down*d,side*width,face*span,tint,weight,14,1.e-7);
        }
    }

    void jets(){
        if(age<0 || !fire) return;
        // Normalisation flows set the visual envelope only. A closed engine
        // never emits. Pressure widens the envelope as the vehicle rises.
        constexpr double scale[]={1850.,1850.,567.,49.};
        constexpr double radius[]={1.19,1.19,.604};
        constexpr int owner[]={0,1,2,2,3};
        const double expansion=1.-std::clamp(std::pow(pressure/101325.,.33),0.,1.);
        for(int b=0;b<5;++b){
            const int stage=owner[b];
            if(!(fire&(1u<<stage)))continue;
            const double power=std::sqrt(std::clamp(state[SI_FX_FLOW+stage]/scale[stage],0.,1.7));
            if(power<1e-5) continue;
            const Vec3 outlet=point(SI_FX_NOZZLE+3*b);
            if(stage==3){cryogenic(outlet,power);continue;}
            const bool solid=stage<2;
            const double r=radius[stage], roll=world*24.+b*5.;
            const double l=jetReach[stage]*(.56+.44*power)*(.95+.036*std::sin(roll));
            const Vec3 tint=solid?Vec3{1.,.24,.035}:Vec3{1.,.39,.135};
            const Vec3 hot=solid?emission:Vec3{.95,.65,.39};
            const double flux=(solid?8.9:3.2)*power;
            // The deck is local to the launcher. A vehicle in orbit can
            // be millions of metres below its original tangent plane.
            const auto offset=outlet-pad;
            const bool nearDeck=offset.dot(offset)<80.*80.;
            const double h=offset.z;
            if(solid && nearDeck) lamp+=2870.*power*(1.-smooth(3.,79.,h))*(.93+.059*std::sin(roll));
            const int n=low?21:39;
            for(int j=0;j<n;j++){
                const double u=(j+.36)/n;
                const double d=l*u;
                // Deflection takes over below the exhaust opening.
                if(nearDeck && d>h+5.8)break;
                const double pulse=std::sin(roll*.97-26.*u)*std::cos(roll*.3-41.*u);
                const double shear=solid?smooth(0.,.74,u)*(1.-.66*expansion):0.;
                const double ripple=std::sin(17.*world-39.*u+b*3.9);
                const double variation=1.+.098*pulse+.13*shear*ripple;
                const double wide=variation*(r+.011*d)*(1.+(.42+(solid?3.4:2.12)*expansion)*u);
                // Camera-facing cards, camera-independent centreline.
                // Axial flow dominates close to the throat. Entrained
                // crosswind and roll increase at the outer mixing layer.
                const Vec3 deviation=installed({std::sin(roll*.4-16*u),std::cos(roll*.32-20*u),0.});
                const Vec3 lateral=deviation-down*deviation.dot(down);
                const Vec3 crosswind=wind-down*wind.dot(down);
                const Vec3 centre=outlet+down*d+lateral*(wide*u*(.18+.12*shear))
                    +crosswind*(.045*u*shear);
                const double thinning=std::exp(-u*expansion*(solid?1.9:3.7));
                const double edge=(1-smooth(.26,1.,u))*(1-.35*expansion)*thinning;
                // A streak along the thrust axis plus soft frontal volume.
                Vec3 side=down.cross(front).unit();
                if(side.length()<.9)side=right;
                const double axial=down.cross(front).length();
                const double visibility=std::max(1.-axial,.31);
                const Vec3 radiance=hot*(flux*(1.-.8*u)*variation)+tint*(flux*u);
                card(SI_BURN,centre,side*(1.56*wide),down*(l*1.83/n),radiance,edge*.96,12);
                const double pulseWidth=1.36*wide;
                const Vec3 along=side.cross(front).unit()*(pulseWidth*(1.-axial)+axial*l*1.77/n);
                card(SI_BURN,centre,side*pulseWidth,along,radiance,edge*visibility*(low?.84:.53),13);
                if(solid && j%3==0){
                    cloud(SI_HALO,centre,wide*(3.1+u*2.3),.2,tint*flux,edge*(low?.17:.099),14);
                }
            }
            if(!solid || h<=16 || pressure<=700)continue;
            const double strength=smooth(700.,7500.,pressure)*smooth(16.,58.,h)*power;
            const int kMax=low?22:50;
            // A short, entraining near wake. Far detached trails are separate work.
            for(int k=0;k<kMax;k++){
                const double phase=world*1.78+double(k)/kMax;
                const double u=phase-std::floor(phase);
                const double d=l*(.65+u*4.8);
                if(h+4.<d)continue;
                Stream rgen{seed+uint32_t(std::floor(phase))*773u+uint32_t(k*7+b)};
                const Vec3 q=outlet+down*d+wind*(.32*u)+Vec3{rgen.signedUnit(),
                    rgen.signedUnit(),rgen.signedUnit()}*(1.2+5.8*u);
                const double a=smooth(0.,.07,u)*(1.-smooth(.44,1.,u))*strength;
                cloud(SI_EXHAUST,q,(6.+u*21.)*(.74+.4*rgen.next()),.57*rgen.signedUnit()+u*.47,
                    white*(.65-.28*u)+amber*(1.4*std::exp(-u*20.)),a*(low?.78:.58),rgen.sprite());
            }
        }
    }
    void ejectors(){
        // Separate, hot near-fields at the six moving exits per booster.
        // Visible length and opacity are illustrative. Zero mass flow is dark.
        for (int j=0;j<12;j++) {
            const int base=SI_FX_EJECT+7*j;
            const double flow=state[base+6];
            if (!(flow>0)) continue;
            const auto origin=point(base),axis=point(base+3).unit();
            if (axis.dot(axis)<.99) continue;
            const double power=std::sqrt(std::min(flow/40.,1.8));
            const double phase=world*27.+j*3.72;
            const double reach=(.83+power*4.46)*(1.+.061*std::sin(phase));
            const double vacuum=1.-std::clamp(std::sqrt(pressure/101325.),0.,1.);
            const Vec3 normal=axis.cross(front);
            const Vec3 side=normal.length()<.01?right:normal.unit();
            const double transverse=normal.length();
            const double axial=std::sqrt(std::max(0.,1.-transverse*transverse));
            const int n=low?11:21;
            for (int k=0;k<n;++k) {
                const double u=(k+.42)/n;
                const auto centre=origin+axis*(reach*u);
                const double irregular=1.+.085*std::sin(phase-u*31.);
                const double width=(.078+(.023+vacuum*.035)*reach*u)*irregular;
                const double glow=power*irregular*(1.-u);
                const Vec3 tint=emission*(10.*glow*glow*(1.-u))+amber*(2.9*glow);
                const auto spread=side.cross(front).unit()*(reach*1.55/n*transverse+width*axial);
                card(SI_EJECTION,centre,side*(width*1.2),spread,tint,
                    (1.-smooth(.065,1.,u))*.79*power/(1.+4.*u),12+(j+k)%2);
                // Faint shear around the filament keeps each triplet distinct.
                if(k%2==0)
                    card(SI_EJECTION,centre,side*(width*2.3),spread*1.72,amber*(2.7*glow),
                         (.36-.17*u)*glow,12+(j+k/2)%2);
                if(k%3==0) {
                    cloud(SI_EJECTION,centre,width*4.2,phase+u,amber*(4.*glow),
                          glow*.22,14);
                    const Vec3 wake=centre+axis*(reach*.42*u);
                    cloud(SI_EJECTION,wake,width*(3.5+u*5.),phase*.051+u,
                          white*.24+amber*(.68*glow),.21*glow,(k+j)%12);
                }
            }
        }
    }
    void escapeJets(){
        // Reference profiles in research/escape.md. The four HEMs are
        // independent. Each LEM or CJM group shares a total axial force.
        // Normalise the force by that same group's reference axial load.
        constexpr double nominal[]={260700.,875100.,732400.,8500.};
        constexpr double lip[]={.306,.242,.144,.082};
        constexpr double length[]={11.2,10.7,9.6,2.05};
        const double expansion=1.-std::clamp(std::sqrt(pressure/101325.),0.,1.);
        for(int i=0;i<13;++i) {
            const int slot=SI_FX_ESCAPE+7*i, group=i/4;
            const double force=state[slot+6];
            if(!(force>0.))continue;
            const auto outlet=point(slot),axis=point(slot+3).unit();
            if(axis.dot(axis)<.99) continue;
            const double power=std::sqrt(std::min(force/nominal[group],1.6));
            const double phase=world*34.+i*5.4;
            const double reach=length[group]*power*(1.+.05*std::cos(phase));
            auto side=axis.cross(front);
            const double across=side.length();
            side=across<.01?right:side.unit();
            const auto along=side.cross(front).unit();
            // Four light slots. Merge simultaneous plumes along the same
            // meridian, following the hot axis a short way beyond the lip.
            auto* lampSlot=spill.data()+4*(i==12?2:i%4);
            const auto pos=outlet+axis*(reach*.22);
            const double cd=(group==3?22.:group==0?635.:480.)*power*power;
            const double weight=cd/(cd+lampSlot[3]);
            lampSlot[0]+=(pos.x-lampSlot[0])*weight;
            lampSlot[1]+=(pos.y-lampSlot[1])*weight;
            lampSlot[2]+=(pos.z-lampSlot[2])*weight;
            lampSlot[3]+=cd;
            const int n=low?10:18;
            for(int k=0;k<n;++k){
                const double u=(k+.40)/n,d=reach*u;
                const double shear=1.+.083*std::sin(phase-u*38.);
                const auto p=outlet+axis*d;
                const double core=(lip[group]+(.05+.235*expansion)*d)*shear;
                const double strength=power*shear*(1.-smooth(.34,1.,u))*std::exp(-expansion*3.*u);
                const auto spread=along*(reach*1.54/n*across+core*std::abs(axis.dot(front)));
                const auto hot=emission*(15.*(1.-u))+amber*(5.3*u);
                card(SI_BURN,p,side*(core*1.32),spread,hot*strength,.97*strength,12+k%2);
                if(k%2==0) {
                    card(SI_HALO,p,side*(core*2.5),spread*1.87,amber*(4.5*strength),.56*strength,13);
                    cloud(SI_HALO,p,core*(4.2+u),u+phase,amber*(5.4*strength),.22*strength,14);
                }
                // Entrained particles closely follow each inclined plume.
                // The older smoke below follows recorded emission positions.
                if(k%2==1 && pressure>700. && group!=3) {
                    const auto end=p+axis*(.38*reach*u);
                    const double f=power*smooth(.36,.92,u)*(1.-expansion);
                    cloud(SI_EXHAUST,end,core*(2.2+u*1.45),phase*.062+u,
                          white*.35+amber*(1.3*strength),.66*f,(i+k)%12);
                }
            }
        }
    }
    void wake(){
        // Use original emission points and attitudes even when the camera
        // follows a different vehicle. A sub-tick always has the same seed.
        const int count=int(state[SI_FX_SAMPLES]);
        const int hz=low?1:2;
        for(int i=1;i<count;++i) {
            const int a=SI_FX_PATH+SI_FX_STEP*(i-1),b=a+SI_FX_STEP;
            const double ticks=state[b]-state[a];
            if(ticks<=0. || ticks>5. || (state[a+4]<=0. && state[b+4]<=0.))continue;
            const int samples=int(ticks*hz);
            if(!samples)continue;
            const bool free=state[b+5]>.5;
            // Approximate the swept volume of gas between samples. Fast
            // flight must not leave unconnected spheres on the lower tier.
            const auto span=(point(b+1)-point(a+1))*(.01/samples);
            const auto projected=span-front*front.dot(span);
            const double travel=projected.length();
            const auto vertical=travel>.1?projected.unit():up;
            const auto horizontal=front.cross(vertical).unit();
            for(int j=0;j<samples;++j){
                const double u=(j+.5)/samples,tick=state[a]+ticks*u;
                const double elapsed=age-tick*.05;
                if(elapsed<=0. || elapsed>=17.) continue;
                const double flow=(state[a+4]*(1.-u)+state[b+4]*u)*.001;
                if(flow<=0.)continue;
                const double strength=std::sqrt(std::min(1.15,flow/600.));
                const auto lerp=[&](int offset){return point(a+offset)*(1.-u)+point(b+offset)*u;};
                const auto source=pad+lerp(1)*.01;
                const auto east=lerp(6).unit(),north=lerp(9).unit();
                const auto normal=east.cross(north).unit();
                const auto current=lerp(12)*.01;
                const uint32_t id=uint32_t(tick*hz);
                Stream random{seed+id*5231u};
                const double widen=1.-std::exp(-elapsed*4.4);
                const double radius=(4.8+6.4*widen+1.23*elapsed)*(.73+.27*strength);
                const double roll=random.signedUnit()*.58+elapsed*.22;
                const auto eddy=Vec3{random.signedUnit(),random.signedUnit(),random.signedUnit()}*(radius*.31);
                // Short momentum carry followed by local advection. Preserve
                // four diverging lobes as the jettison jets pass the capsule.
                const auto radial=id%2==0?east:north;
                const auto centre=source+current*elapsed+eddy+Z*(.74*elapsed)
                    -normal*((free?7.:9.)+(free?12.:16.)*widen);
                const double envelope=smooth(.003,.106,elapsed)*(1.-smooth(6.,17.,elapsed));
                const double lit=std::exp(-elapsed*6.);
                const auto colour=white*(.24+.16*random.next())+amber*(1.33*lit);
                const double alpha=strength*envelope*(low?.89:.63)/(1.+.15*elapsed);
                const double size=radius*(.96+.48*random.next());
                const int tile=random.sprite();
                const auto side=(horizontal*std::cos(roll)+vertical*std::sin(roll))*size;
                const auto along=(vertical*std::cos(roll)-horizontal*std::sin(roll))*(size+travel*1.12);
                if(free){
                    const auto offset=radial*(7.+9.5*widen);
                    // Split emission into two lobes. Their column density
                    // falls with projected area, especially near apogee
                    // where the carrier leaves many samples in one place.
                    const double area=4.8*4.8/(radius*radius);
                    const double density=alpha*area*(low?.33:.235);
                    card(SI_EXHAUST,centre-offset,side,along,colour,density,tile);
                    card(SI_EXHAUST,centre+offset,side,along,colour,density,random.sprite());
                }else{
                    const double distance=(id%4<2?-1.:1.)*(2.7+1.6*widen);
                    card(SI_EXHAUST,centre+radial*distance,side,along,colour,alpha,tile);
                }
            }
        }
    }
    int build(){
        total=0;lamp=0;spill.fill(0.);std::fill_n(counts,SI_CHANNELS,0);
        right=point(SI_FX_RIGHT);up=point(SI_FX_UP);front=up.cross(right);
        pad=point(SI_FX_PAD);wind=point(SI_FX_WIND);down=point(SI_FX_AXIS);
        const bool restrained=state[SI_FX_RESTRAINED]>.5;
        vent(restrained);
        if(age>=0 && !restrained){water();deflection();jets();service();ejectors();}
        if(age>=0) {
            escapeJets();
            if(restrained)wake();
        }
        if (total>SI_FX_LIMIT)return -1;
        std::sort(sprites.begin(),sprites.begin()+total,[](const Card& a,const Card& b){
            return a.depth==b.depth?a.order<b.order:a.depth>b.depth;
        });
        float* out=vertices.data();
        for(int i=0;i<total;++i){
            const auto& c=sprites[i];
            for(int j=0;j<4;++j){
                const int x=j==1||j==2,y=j>=2;
                const Vec3 p=c.p+c.r*(2.*x-1.)+c.u*(1.-2.*y);
                *out++=float(p.x);*out++=float(p.y);*out++=float(p.z);
                *out++=float((c.tile%4+.012+.976*x)*.25);
                *out++=float((c.tile/4+.012+.976*y)*.25);
                *out++=float(c.rgb.x);*out++=float(c.rgb.y);*out++=float(c.rgb.z);
                *out++=float(c.alpha);
            }
        }
        return total;
    }
};

extern "C" {
double si_twilight(double solarSine) {
    // A36, Patat et al. Table 1, V-band zenith fit only for depression
    // 5 to 15 degrees. Exposure rolloff and adaptation are art direction.
    const double d=-std::asin(std::clamp(solarSine,-1.,1.))*180./3.141592653589793;
    const double x=std::clamp(d-5.,0.,10.);
    const double mag=11.84+x*(1.518-.057*x);
    return std::pow(10.,-.061*(mag-16.4))*smooth(1.,5.,d)*(1.-smooth(11.,15.,d));
}
const double* si_plume_sun(si_plume* scene,double radius,double altitude,double solarSine,double distanceAU) {
    if (!scene) return nullptr;
    scene->solar=sitara::solarBeam(radius,altitude,solarSine,distanceAU);
    return scene->solar.data();
}
si_plume* si_plume_new(){return new(std::nothrow) si_plume;}
void si_plume_free(si_plume* scene){delete scene;}
int si_plume_input_size(){return SI_FX_INPUT;}
double* si_plume_input(si_plume* scene){return scene?scene->state.data():nullptr;}
const float* si_plume_vertices(const si_plume* scene){return scene?scene->vertices.data():nullptr;}
int si_plume_count(const si_plume* scene,int channel){
    return scene && channel>=0 && channel<SI_CHANNELS ? scene->counts[channel]:0;
}
int si_plume_changed(const si_plume* scene){return scene && scene->changed;}
const double* si_plume_spill(const si_plume* scene){return scene?scene->spill.data():nullptr;}
double si_plume_lamp(const si_plume* scene){return scene?scene->lamp:0.;}
int si_plume_render(si_plume* scene,double world,double age,double pressure,uint32_t seed,uint32_t fire,int low){
    if(!scene || !std::isfinite(world) || world<0 || world>1.e8 || !std::isfinite(age) ||
       !std::isfinite(pressure) || pressure<0 || age>world+.001) return -1;
    for(double x:scene->state)if(!std::isfinite(x) || std::abs(x)>1.e10)return -1;
    const VentWindow window{scene->state[SI_FX_VENT_AGE],scene->state.data()+SI_FX_VENT_TRAIL};
    if (!window.valid()) return -1;
    const double samples=scene->state[SI_FX_SAMPLES];
    if(samples<0 || samples>83 || samples!=std::floor(samples))return -1;
    for(int i=0;i<int(samples);++i) {
        const double tick=scene->state[SI_FX_PATH+SI_FX_STEP*i];
        if(tick<0 || tick>1.e9)return -1;
    }
    // Multiple video frames may share a fixed tick. Camera and socket
    // movement during pause must still invalidate the sorted geometry.
    scene->changed=!(scene->ready && scene->world==world && scene->age==age &&
        scene->pressure==pressure && scene->seed==seed && scene->fire==fire &&
        scene->low==(low!=0) && scene->state==scene->last);
    if (!scene->changed)return scene->total;
    scene->last=scene->state;
    scene->world=world;scene->age=age;scene->pressure=pressure;
    scene->seed=seed;scene->fire=fire;scene->low=low!=0;
    const int n=scene->build();
    scene->ready=n>=0;
    return n;
}
}
