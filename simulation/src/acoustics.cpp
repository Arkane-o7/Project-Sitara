#include "sitara/audio.h"
#include "sitara/flight.hpp"
#include "sitara/scalar.hpp"
#include "pad_frame.hpp"
#include "vent.hpp"
#include <array>

// Propagation is a read-only client of a solved flight. It never advances
// a vehicle or changes the simulation clocks. All mix levels are relative.
namespace {
using namespace sitara;

double travel(Vec3 d,double speed,Vec3 wind) {
    // |receiver - source - wind * t| = c * t. Positive solution for a
    // subsonic translating medium, including crosswind.
    const double a=speed*speed-wind.dot(wind);
    if (!(speed>0 && a>0)) return -1;
    const double p=d.dot(wind);
    return (std::sqrt(p*p+a*d.dot(d))-p)/a;
}

// Coarse occluder corresponding to the concrete lift shaft in blender/pad.py.
bool screened(Vec3 from,Vec3 to) {
    from=inPedestal(from);
    to=inPedestal(to);
    double enter=0,leave=1;
    auto slab=[&](double p,double q,double lo,double hi) {
        if (std::abs(p-q)<1e-9) return p>lo && p<hi;
        const auto a=(lo-p)/(q-p),b=(hi-p)/(q-p);
        enter=std::max(enter,std::min(a,b));
        leave=std::min(leave,std::max(a,b));
        return enter<leave;
    };
    return slab(from.y,to.y,10.45,20.45) && slab(from.x,to.x,-5.,5.) &&
           slab(from.z,to.z,-data::pedestal_height,70.-data::pedestal_height);
}
struct Node {
    double t;
    Vec3 p;
    double force,flow;
};
Node knot(const double* p) {
    return {p[0]*dt,Vec3{p[1],p[2],p[3]}*.01,p[4],p[5]*.001};
}
Node between(const Node& a,const Node& b,double f) {
    return {a.t+(b.t-a.t)*f,a.p+(b.p-a.p)*f,a.force+(b.force-a.force)*f,a.flow+(b.flow-a.flow)*f};
}

double ramp(double a,double b,double x) {
    const double v=std::clamp((x-a)/(b-a),0.,1.);
    return v*v*(3.-2.*v);
}
double height(Vec3 p) {
    return (p+Z*(data::radius+data::deck)).length()-data::radius;
}
struct Listener {
    const double* in;
    double* mix;
    Vec3 eye,right;
    double age,epoch,air,surface,cabin;
    // Earth-fixed paths. Local weather rotates with the launch meridian, so
    // evaluating the ENU wind field at the epoch-zero basis is sufficient.
    Basis basis=launchFrame(0);
    double atEye{};
    double speed{};

    Vec3 wind(Vec3 point,double time) const {
        const auto p=basis.global(point+Z*(data::radius+data::deck));
        return basis.local(windAt(p,time,surface));
    }
    double delay(Vec3 p,double emitted) const {
        const auto d=eye-p;
        if (d.dot(d)>8500.*8500.) return -1;
        // Midpoint quadrature on a straight ray. Use the same pad weather
        // sample as the vapour system for short, ground-level paths.
        const Vec3 mid=(eye+p)*.5;
        if (height(mid)<data::deck+12)
            return travel(d,speed,wind(Z*8,emitted));
        return travel(d,atmosphere(height(mid),air).sound,wind(mid,emitted));
    }
    double pan(Vec3 p) const {return std::clamp((p-eye).unit().dot(right),-1.,1.);}
    double transmission(Vec3 p) const {
        return (screened(p,eye)?.43:1.)*(cabin==2?.067:cabin==1?.41:1.);
    }
    double low(double dist) const {
        // Inverse distance in the far field with soft near-field saturation.
        // Mild power compression makes the full range usable on speakers.
        return std::pow(1.+dist*dist/(76.*76.),-.34)*atEye*(1-ramp(5600,6600,dist));
    }
    double bright(Vec3 p) const {
        return std::exp(-(p-eye).length()/820.)*transmission(p);
    }
    void emit(const Node& ray,int channel) const {
        if (!(ray.flow>0 && ray.force>0 && age>=ray.t)) return;
        const auto source=atmosphere(height(ray.p),air);
        if (source.sound<=0) return;
        const double distance=(ray.p-eye).length();
        // Approximate exhaust power F²/(2 mdot) normalised at 12.5 GW.
        // This is an envelope for synthetic noise, not a pressure prediction.
        const double power=ray.force*ray.force/(2.*ray.flow*12.5e9);
        const double ambient=std::min(1.,std::sqrt(source.rho/1.225));
        mix[channel]=std::sqrt(power)*transmission(ray.p)*low(distance)*ambient*
                     (1-ramp(17.,20.,age-ray.t));
        mix[channel+1]=ray.t;
        mix[channel+2]=distance;
        mix[channel+3]=pan(ray.p);
        mix[channel+4]=bright(ray.p);
    }
    double arrival(const Node& n) const {
        const double lag=delay(n.p,epoch+n.t);
        return lag<0 ? 30. : n.t+lag-age;
    }
    void moving(int n) const {
        if (!n) return;
        int found=0;
        auto store=[&](const Node& q) {
            if (found==2 || (found && std::abs(q.t-mix[SI_S_EMIT])<1e-6)) return;
            emit(q,found++?SI_S_SECOND:SI_S_JET);
        };
        Node b=knot(in+SI_E_PATH+(n-1)*SI_E_STRIDE);
        double fb=arrival(b);
        if (std::abs(fb)<1e-9) store(b);
        for (int i=n-2;i>=0 && found<2;--i) {
            const auto a=knot(in+SI_E_PATH+i*SI_E_STRIDE);
            const double fa=arrival(a);
            auto root=[&](Node l,double fl,Node r,double fr) {
                if (std::abs(fl)<1e-9) {store(l);return;}
                if ((fl<0)==(fr<0) || std::abs(fr)<1e-9) return;
                // Refine along the segment with the local atmospheric model.
                Node candidate{};
                for (int pass=0;pass<12;++pass) {
                    const double f=std::clamp(fl/(fl-fr),.02,.98);
                    candidate=between(l,r,f);
                    const double residual=arrival(candidate);
                    if (std::abs(residual)<1e-8) break;
                    if ((residual<0)==(fl<0)) {l=candidate;fl=residual;}
                    else {r=candidate;fr=residual;}
                }
                if (std::abs(arrival(candidate))<.0001) store(candidate);
            };
            const auto segment=b.p-a.p;
            // A supersonic emitter may pass both retarded roots in one
            // interval. Check the point of closest approach too.
            const auto dd=segment.dot(segment);
            const double f=dd>0?(eye-a.p).dot(segment)/dd:0;
            if (fa>0 && fb>0 && f>0 && f<1 && dd>std::pow(270*(b.t-a.t),2)) {
                const Node m=between(a,b,f);
                const double fm=arrival(m);
                root(m,fm,b,fb);root(a,fa,m,fm);
            } else root(a,fa,b,fb);
            b=a;fb=fa;
        }
    }
    void solve(int n,VentWindow discharge) {
        mix[SI_S_TIME]=in[SI_E_TIME];
        mix[SI_S_RATE]=in[SI_E_RATE];
        mix[SI_S_MET]=age;
        mix[SI_S_SEED]=in[SI_E_SEED];
        mix[SI_S_CABIN]=cabin;
        const bool restrained=in[SI_E_RESTRAINED]>.5;
        mix[SI_S_RESTRAINED]=restrained?1.:0.;
        mix[SI_S_DELAY]=-1;
        if (cabin) {
            mix[SI_S_STRUCTURE]=std::sqrt(std::min(2.,in[SI_E_THRUST]/1.e7));
            mix[SI_S_BUFFET]=std::sqrt(std::min(3.,in[SI_E_Q]/35000));
            mix[SI_S_SWITCH]=in[SI_E_SWITCH];
            mix[SI_S_CUE]=in[SI_E_CUE];
        }
        const auto receiver=atmosphere(height(eye),air);
        if (receiver.sound<=0 || receiver.rho<=0) return;
        atEye=std::min(1.,std::sqrt(receiver.rho/1.225));
        speed=atmosphere(data::deck+8.,air).sound;
        // Local wind at a ground microphone. No ambient loop in space.
        const auto d=eye.length();
        if (d<4500 && height(eye)<300) {
            mix[SI_S_BREEZE]=(1-ramp(50.,300.,height(eye)))*
                std::min(1.4,wind(eye,in[SI_E_TIME]).length()/5.)*atEye*(cabin==2?.025:cabin==1?.4:1.);
        }
        const Vec3 vent=installed({-.944,2.119,31.51});
        const double ventDelay=delay(vent,in[SI_E_TIME]);
        if (discharge.emitted(ventDelay) &&
            (restrained || age<=ventDelay+.18)) {
            const double scale=(vent-eye).length()/16.;
            mix[SI_S_VENT]=transmission(vent)*atEye/(1.+scale*scale);
            mix[SI_S_VENT_PAN]=pan(vent);
            mix[SI_S_VENT_DELAY]=ventDelay;
        }
        if (age<0 || !n) return;
        // The escape motors rise from zero at ignition. Use the
        // observed first flowing knot for the transient envelope.
        const auto origin=knot(in+SI_E_PATH);
        const double initial=restrained && n>1 && in[SI_E_PATH+SI_E_STRIDE]==1
            ?in[SI_E_PATH+SI_E_STRIDE+4]:origin.force;
        if (age<20. && origin.t==0 && initial>0) {
            const auto lag=delay(origin.p,epoch);
            if (lag>=0 && lag<20) {
                mix[SI_S_DELAY]=lag;
                const auto direction=(eye-origin.p).unit();
                const double lobe=.83+.24*std::abs(direction.x);
                mix[SI_S_BLAST]=std::sqrt(initial/1.e7)*lobe*low((eye-origin.p).length())*transmission(origin.p);
                mix[SI_S_PAN]=pan(origin.p);
                mix[SI_S_BRIGHT]=bright(origin.p);
            }
        }
        moving(n);
    }
};
} // namespace

double si_wave_time(double x,double y,double z,double speed,double e,double n,double u) {
    return travel({x,y,z},speed,{e,n,u});
}
int si_listen(const double* p,int count,double* out) {
    return si_listen_from(p,count,out,0.);
}
int si_listen_from(const double* p,int count,double* out,double ventAge) {
    return si_listen_history(p,count,out,ventAge,nullptr);
}
int si_listen_history(const double* p,int count,double* out,double ventAge,const double* trail) {
    const VentWindow discharge{ventAge,trail};
    if (!discharge.valid()) return 0;
    if (!p || !out || count<0 || count>SI_E_KNOTS) return 0;
    std::fill_n(out,SI_MIX_SIZE,0.);
    for (int i=0;i<SI_E_PATH+count*SI_E_STRIDE;i++)
        if (!std::isfinite(p[i])) return 0;
    if (p[SI_E_AIR]<0 || p[SI_E_THRUST]<0 || p[SI_E_Q]<0 ||
        p[SI_E_RATE]<0 || p[SI_E_TIME]<0) return 0;
    double prior=-1;
    for (int i=0;i<count;i++) {
        const auto* knot=p+SI_E_PATH+i*SI_E_STRIDE;
        if (knot[0]<=prior || knot[0]*dt>p[SI_E_MET]+1e-8 || knot[4]<0 || knot[5]<0) return 0;
        prior=knot[0];
    }
    Listener receiver{p,out,{p[6],p[7],p[8]},{p[9],p[10],p[11]},
                      p[SI_E_MET],p[SI_E_TIME]-p[SI_E_MET],
                      p[SI_E_AIR],p[SI_E_WIND],p[SI_E_CABIN]};
    receiver.solve(count,discharge);
    return 1;
}
int si_listen_motion(const double* p,double* out,double speed,double distance) {
    if(!p || !out || !std::isfinite(speed) || speed<0. || !std::isfinite(distance) || distance<0. ||
       !std::isfinite(p[SI_E_AIR]) || p[SI_E_AIR]<0. || out[SI_S_ROOM]) return 0;
    out[SI_S_FLOW]=out[SI_S_FLOW_HIGH]=0.;
    if(out[SI_S_CABIN] || out[SI_S_MET]<0. || out[SI_S_RESTRAINED] ||
       !speed || distance>=160.) return 1;
    const double altitude=height({p[SI_E_EYE],p[SI_E_EYE+1],p[SI_E_EYE+2]});
    if(!std::isfinite(altitude)) return 0;
    const auto air=sitara::atmosphere(altitude,p[SI_E_AIR]);
    if(air.sound<=0. || air.rho<=0.) return 1;
    // This is flow over a moving virtual microphone, not a signal
    // propagated from the capsule through the bow shock. Its mount
    // shares the vehicle's airspeed. Do not sonify camera cuts or pans.
    const double pressure=.5*air.rho*speed*speed;
    if(!std::isfinite(pressure)) return 0;
    const double mach=speed/air.sound;
    // Artistic compression and a reduced coefficient at high Mach.
    // Fade through the continuum cutoff and out of close chase views.
    const double near=1.-ramp(60.,160.,distance);
    const double edge=1.-ramp(80000.,86000.,altitude);
    out[SI_S_FLOW]=near*edge*std::sqrt(pressure/(pressure+11000.))*(1.-.25*ramp(2.,12.,mach));
    out[SI_S_FLOW_HIGH]=ramp(.12,2.4,mach);
    return 1;
}
int si_listen_room(const double* p,double* out) {
    using sitara::Vec3;
    if (!p || !out) return 0;
    for (int i=0;i<SI_ROOM_INPUT;i++) if (!std::isfinite(p[i])) return 0;
    if (p[SI_R_RATE]<0 || p[SI_R_TIME]<0 || p[SI_R_SEED]<0 || p[SI_R_SEED]>4294967295.) return 0;
    const Vec3 eye{p[3],p[4],p[5]},right{p[6],p[7],p[8]};
    if (std::abs(right.dot(right)-1.)>1e-5) return 0;
    std::fill_n(out,SI_MIX_SIZE,0.);
    out[SI_S_TIME]=p[SI_R_TIME];
    out[SI_S_RATE]=p[SI_R_RATE];
    out[SI_S_SEED]=p[SI_R_SEED];
    out[SI_S_ROOM]=1.;
    out[SI_S_DELAY]=out[SI_S_MET]=-1.;
    for (int i=0;i<3;i++) {
        const auto* person=p+SI_R_STATIONS+SI_R_STRIDE*i;
        const Vec3 ray=Vec3{person[0],person[1],person[2]}-eye;
        const double d=ray.length();
        const double pa=person[3],mode=person[4],fan=person[5],seal=person[6],glass=person[7];
        if (!(d<100.) || pa<0 || pa>101325. || (mode!=0 && mode!=1 && mode!=2) ||
            fan<0 || fan>1 || seal<0 || seal>1 || glass<0 || glass>1) return 0;
        // Match preparation.cpp's normalized pressure law. Gains are an
        // illustrative mapping of mass flow to noise, not measured levels.
        auto flux=[](double ratio){
            const double x=sitara::scalar::pow(ratio,.4/1.4);
            return std::sqrt(x*(x-1.));
        };
        const double discharge=flux(1.+pa/101325.)/flux(1.35);
        const double fill=mode==1?.144:0.;
        const double leak=mode==1?(.008+.216*seal):mode==2?1.:0.;
        const double gain=1./std::sqrt(1.+d*d);
        auto* a=out+SI_S_STATIONS+SI_S_STRIDE*i;
        a[0]=gain*std::sqrt(fill+leak*discharge);
        a[1]=gain*fan;
        a[2]=gain*glass;
        a[3]=d>1.e-8?std::clamp(ray.dot(right)/d,-1.,1.):0.;
        a[4]=d/343.;
    }
    return 1;
}
double* si_ear_vent(){static double words[SI_VENT_WORDS];return words;}
double* si_ear_buffer(){static double p[SI_EAR_INPUT];return p;}
double* si_ear_pose(){static double p[SI_MIX_SIZE];return p;}
