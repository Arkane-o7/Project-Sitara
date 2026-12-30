#include "sitara/fabric.h"
#include "sitara/rig.hpp"
#include <array>
#include <new>
#include <vector>

namespace {
using namespace sitara;
constexpr Vec3 bone{.82,.77,.638}, webbing{.456,.396,.265}, slate{.072,.064,.061};
constexpr Vec3 vermilion{.86,.075,.017}, jade{.055,.245,.18};
Vec3 triple(const double* v) {return {v[0],v[1],v[2]};}
Vec3 unit(Vec3 v,Vec3 fallback) {return v.dot(v)<1e-14 ? fallback : v.unit();}

struct Mesh {
    std::vector<float> vertices;
    std::vector<uint32_t> indices;
    void reset(){vertices.clear();indices.clear();}
    uint32_t size() const{return uint32_t(vertices.size()/SI_RIG_STRIDE);}
    void point(Vec3 p,Vec3 n,Vec3 ink,double coverage=1) {
        const float src[]={float(p.x),float(p.y),float(p.z),float(n.x),float(n.y),
                           float(n.z),float(ink.x),float(ink.y),float(ink.z),float(coverage)};
        vertices.insert(vertices.end(),src,src+SI_RIG_STRIDE);
    }
    void panel(uint32_t a,uint32_t b,uint32_t c,uint32_t d) {
        const uint32_t t[]={a,b,c,c,d,a};
        indices.insert(indices.end(),t,t+6);
    }
};
struct Frame {
    Vec3 x,y,z;
    explicit Frame(Vec3 axis):z(axis) {
        x=unit((std::abs(axis.x)<.985?X:Y)-axis*(std::abs(axis.x)<.985?axis.x:axis.y),Y);
        y=z.cross(x);
    }
    Vec3 direction(double t) const{return x*std::cos(t)+y*std::sin(t);}
};
} // namespace

struct si_fabric {
    std::array<double,SI_RIG_INPUT> input{};
    Mesh sheets[2];
    Vec3 eye,up;
    double pixel{};
    bool low{};
    int bags{},coverStart{},coverCount{};

    // Screen-aligned tape. Widen a thin thread to one pixel and reduce its
    // coverage proportionally. The segment endpoints stay in world space.
    void line(Vec3 a,Vec3 b,double diameter,Vec3 ink,double upper=1.) {
        auto& mesh=sheets[1];
        const Vec3 axis=b-a, lateral=axis.cross(eye-a);
        if(lateral.dot(lateral)<1e-18) return;
        const Vec3 right=lateral.unit(), n=right.cross(axis).unit();
        const auto corner=[&](Vec3 p,double s,double light=1.){
            const double width=std::max(diameter,(p-eye).length()*pixel*1.25);
            mesh.point(p+right*(width*s),n,ink*light,std::min(1.,diameter/width));
        };
        const auto base=mesh.size();
        corner(a,-.5);corner(b,-.5,upper);corner(b,.5,upper);corner(a,.5);
        mesh.panel(base,base+1,base+2,base+3);
    }

    // Emit short ballistic paths from the planing chines and the prop.
    // Birth phases are independent of camera and render cadence, so a
    // rewind or a pause never restarts the particles. G106 guides scale.
    bool spray(Vec3 plane,Vec3 x,Vec3 y,Vec3 z,double speed,double time) {
        const double distance=(plane-eye).length();
        if(distance>135. || speed<=2.4)return false;
        const double run=std::clamp((speed-2.4)/5.,0.,1.);
        const auto jet=std::min(speed,12.);
        const int count=low?242:978;
        auto& mesh=sheets[1];
        for(int sign:{-1,1}) {
            unsigned seed=sign<0?941u:4127u;
            const auto draw=[&]() {
                seed=1664525u*seed+1013904223u;
                return (seed>>8)*(1./16777216.);
            };
            for(int i=0;i<count;i++) {
                const bool prop=i%6==0;
                const auto u=draw(),w=draw(),m=draw(),phase=draw();
                const double t=std::fmod(time+phase*1.02,1.02);
                const bool froth=i%3==1 || i%5==0;
                const double lift=jet*(prop?.107+.14*w:.133+.285*w*w);
                const double height=t*(lift-.5*g0*t);
                if(height<=0.)continue;
                const double outward=jet*(.081+.125*m);
                const double aft=jet*(prop?1.15:.42+.43*u);
                const auto p=plane+x*(sign*((prop?.11:.925+.18*u)+t*outward))
                    +y*((prop?-2.89:1.91-1.17*u)-aft*t)+z*height;
                const auto velocity=x*(sign*outward)-y*aft+z*(lift-g0*t);
                const auto n=unit(eye-p,z);
                const auto across=unit(velocity.cross(n),x);
                const auto along=n.cross(across);
                const auto tint=Vec3{.83,.947,.99}*(.87+.38*m);
                const auto base=mesh.size();
                const double fade=std::clamp(height/.032,.001,1.);
                if(froth) {
                    // A dense launch sheet breaks into separate puffs.
                    // Fade to the outer contour so no rectangle is visible.
                    const double span=(low?.128:.092)*(.73+.62*m+1.4*t);
                    const auto side=across*span;
                    const auto length=along*(span*1.56);
                    const auto opacity=run*fade*(.47+.28*u)*std::exp(-3.65*t);
                    mesh.point(p,n,tint,opacity);
                    for(int k=0;k<6;++k) {
                        constexpr double dx[]={1.,.5,-.5,-1.,-.5,.5};
                        constexpr double dy[]={0.,.866,.866,0.,-.866,-.866};
                        mesh.point(p+side*dx[k]+length*dy[k],n,tint,.001*opacity);
                        mesh.indices.insert(mesh.indices.end(),{base,base+1u+unsigned(k),base+1u+unsigned((k+1)%6)});
                    }
                } else {
                    const double size=(low?.007:.0033)*(.41+1.43*m);
                    const double span=std::max(.52*distance*pixel,size);
                    const auto side=across*span;
                    const auto length=along*(span+.00195*velocity.length());
                    const double alpha=run*fade*std::min(1.,size/span)*(.69+.27*u);
                    mesh.point(p+length+side,n,tint,alpha);
                    mesh.point(p+length-side,n,tint,alpha);
                    mesh.point(p-length-side*.34,n,tint,alpha*.14);
                    mesh.point(p-length+side*.34,n,tint,alpha*.14);
                    mesh.panel(base,base+1,base+2,base+3);
                }
            }
        }
        return true;
    }

    // G68 and G214 support a broad silver shoulder. G104 shows the
    // inside of a separating cover. The skirt joint and hidden clearances
    // are a crewed reconstruction. Offsets from the moving packing centre.
    void cover(Vec3 centre,Vec3 axis,Vec3 key) {
        Frame frame(axis);
        frame.x=unit(key-axis*key.dot(axis),frame.x);
        frame.y=axis.cross(frame.x);
        auto& mesh=sheets[0];
        struct Section { double r,h,rib; };
        constexpr Section profile[]={
            {.166,.211,0},{.32,.205,0},{.42,.196,0},{.48,.182,0},
            {.52,.162,0},{.68,.124,0},{.813,.069,0},{.97,-.011,0},
            {1.027,-.072,0},{1.089,-.118,.003},{1.145,-.189,.019},
            {1.186,-.269,.036},{1.218,-.359,.043},{1.243,-.457,.039},
            {1.248,-.490,.038},{1.219,-.490,0},
            {1.197,-.373,0},{1.156,-.27,0},{1.10,-.19,0},{1.019,-.123,0},
            {.958,-.058,0},{.805,.041,0},{.667,.104,0},{.516,.151,0},
            {.48,.171,0},{.42,.189,0},{.32,.197,0},{.166,.204,0}
        };
        constexpr int rings=std::size(profile),lip=14;
        // Concentrate angular samples on the small raised fittings. The
        // far side pattern and clocking after separation are illustrative.
        const int half=low?3:6,sector=2*half+4,count=6*sector;
        const auto start=mesh.size();
        coverStart=int(mesh.indices.size());
        for(int i=0;i<count;++i) {
            const int j=i%sector-half-2;
            const double a=std::abs(j)<=2?.029*j:std::copysign(.058+(pi/6-.058)*(std::abs(j)-2)/half,j);
            const Vec3 radial=frame.direction((i/sector+.5)*tau/6+a);
            const double lift=std::abs(j)<2?1.:0.;
            for(int k=0;k<rings;++k) {
                const auto& s=profile[k];
                const auto& u=profile[k==0||k==lip+1?k:k-1];
                const auto& v=profile[k==lip||k==rings-1?k:k+1];
                const auto normal=unit(axis*(v.r-u.r+lift*(v.rib-u.rib))-radial*(v.h-u.h),axis);
                const Vec3 finish=lift&&s.rib>.007?Vec3{.30,.34,.39}:Vec3{.55,.56,.58};
                const Vec3 inside=std::abs(j)<=1||k>23?bone*.77:slate;
                mesh.point(centre+radial*(s.r+lift*s.rib)+axis*s.h,normal,k<=lip?finish:inside);
            }
        }
        // The underside of the skirt is a sharp turn, not a tangent
        // shared with either side wall. Give it its own contact normals.
        const auto rim=mesh.size();
        for(int i=0;i<count;++i) {
            for(int k=0;k<2;++k) {
                const auto v=(start+i*rings+lip+k)*SI_RIG_STRIDE;
                const auto& a=mesh.vertices;
                mesh.point(Vec3{a[v],a[v+1],a[v+2]},-axis,slate);
            }
        }
        const auto top=mesh.size();
        mesh.point(centre+axis*.211,axis,Vec3{.55,.56,.58});
        mesh.point(centre+axis*.204,-axis,bone*.77);
        for(int i=0;i<count;++i) {
            const auto p=start+i*rings,q=start+(i+1)%count*rings;
            for(int k=0;k<rings-1;k++)if(k!=lip)mesh.panel(p+k,p+k+1,q+k+1,q+k);
            const auto x=rim+2*i,y=rim+2*((i+1)%count);
            mesh.panel(x,x+1,y+1,y);
            mesh.indices.insert(mesh.indices.end(),{top,p,q,top+1,q+rings-1,p+rings-1});
        }
        coverCount=int(mesh.indices.size())-coverStart;
    }

    // G10/G85 CMUS tests. The gas volume, pose and centre belong to the
    // solver. Stitch relief, patch layout and tether feet are estimates.
    void envelope(Vec3 centre,Vec3 pole,Vec3 top,double radius,Vec3 foot) {
        auto& mesh=sheets[0];
        const int lon=low?24:48,lat=low?12:24;
        const Vec3 side=pole.cross(top);
        const auto across=[&](double angle){return top*std::cos(angle)+side*std::sin(angle);};
        const Vec3 dye{.92,.146,.041};
        for(int j=0;j<=lon;++j) {
            const double a=tau*j/lon;
            const Vec3 ray=across(a),perp=pole.cross(ray);
            const double ridge=std::cos(a*12.);
            const double seam=std::pow(.5+.5*ridge,4.);
            for(int i=0;i<=lat;++i) {
                const double v=pi*i/lat;
                const double x=std::cos(v),w=std::sin(v);
                const Vec3 n=pole*x+ray*w;
                const bool ring=i==lat/6 || i==lat/2;
                const double crease=.5+.5*std::sin(a*7.+v*14.+.33*std::sin(a*4.));
                const double fold=.0033+(ring?.0028:.0)+w*(.0018*seam+.0008*crease);
                const Vec3 normal=(n+perp*(.037*std::sin(a*12.)*w)+
                    (ray*x-pole*w)*(.032*(crease-.5)*w)).unit();
                const double shade=(ring?.69:i<lat/6?.91:1.)*(1.-(.13*seam+.05*crease)*w);
                const auto q=mesh.size();
                mesh.point(centre+n*(radius*(1.-fold)),normal,dye*shade);
                if(i && j)mesh.panel(q-lat-2,q-lat-1,q,q-1);
            }
        }
        // A strip fixed to the envelope has a radial normal, not a
        // camera-facing cross-section. Limit each chord to 0.12 radians
        // so the centre stays clear of the underlying fabric even on Low.
        const double tape=std::min(.024,radius*.071);
        for(int arm=0;arm<3;++arm) {
            const double a=tau*arm/3.;
            const auto patch=[&](double angle0,double sweep,double spread,double width,int count) {
                Vec3 tip;
                for(int i=0;i<=count;++i) {
                    const double t=double(i)/count;
                    const double v=angle0+sweep*t, lon0=a+spread*t;
                    const Vec3 radial=pole*std::cos(v)+across(lon0)*std::sin(v);
                    const Vec3 tangent=(across(lon0)*std::cos(v)-pole*std::sin(v))*sweep
                                      +pole.cross(across(lon0))*(spread*std::sin(v));
                    const Vec3 edge=radial.cross(tangent).unit()*(.5*width/radius);
                    // The outer textile is part of the measured envelope.
                    const double standoff=radius*(spread==0.?.9995:1.);
                    tip=centre+radial*standoff;
                    const auto q=mesh.size();
                    const Vec3 ink=bone*(i==count?.73:.94);
                    for(double sign:{-1.,1.}) {
                        const Vec3 n=(radial+edge*sign).unit();
                        mesh.point(centre+n*standoff,n,ink);
                    }
                    if(i)mesh.panel(q-2,q,q+1,q-1);
                }
                return tip;
            };
            const auto tail=patch(.99,1.30,0.,tape,low?12:18);
            // G85 shows separate fingers, with orange visible between
            // their ends. The placement and textile widths are estimates.
            for(int k=-1;k<=1;++k)
                patch(1.006,-.258+.043*std::abs(k),.164*k,tape*.66,low?3:5);
            // The free end and both reinforcing sleeves still need
            // subpixel coverage when the camera pulls back.
            const auto lead=foot-tail;
            const auto first=tail+lead*.095,last=foot-lead*.147;
            line(tail,first,tape,webbing);
            line(first,last,tape*.76,bone);
            line(last,foot,tape*1.19,slate);
        }
        // The supply line reaches the inboard fitting even while the
        // valve first admits gas. Its route is illustrative.
        const auto feed=centre-foot;
        line(foot,centre-unit(feed,pole)*radius,.032,slate);
        ++bags;
    }

    void collar(Vec3 centre,Vec3 x,Vec3 y,Vec3 z,double fill) {
        const int sector=low?4:8,around=sector*12,radial=low?10:18;
        const double radius=data::buoy_ring[0],breadth=data::buoy_ring[1]*std::sqrt(fill);
        auto& mesh=sheets[0];
        const Vec3 dye{.85,.125,.018};
        for(int i=0;i<=around;++i) {
            const auto angle=tau*i/around;
            const auto ray=x*std::cos(angle)+y*std::sin(angle);
            const auto stem=centre+ray*radius;
            for(int j=0;j<=radial;++j) {
                const auto roll=tau*j/radial;
                const auto normal=ray*std::cos(roll)+z*std::sin(roll);
                const bool seam=i%sector==0;
                const double shade=seam?.66:.96;
                const auto v=mesh.size();
                mesh.point(stem+normal*(breadth*(seam?.977:1.)),normal,dye*shade);
                if(i && j)mesh.panel(v-radial-2,v-1,v,v-radial-1);
            }
            if(i==around) continue;
            if(i%sector==0) {
                const auto r=ray*(breadth*1.013),h=z*breadth;
                line(stem-r,stem+h,.046,webbing);
                line(stem+h,stem+r,.041,bone);
                line(stem+r,stem-h,.041,slate);
            }
            const auto next=x*std::cos(angle+tau/around)+y*std::sin(angle+tau/around);
            const auto lead=[&](Vec3 v,int k) {
                return centre+v*(radius+breadth*1.025)+z*(breadth*(.38-.46*std::sin(pi*(k%sector)/sector)));
            };
            line(lead(ray,i),lead(next,i+1),.017,slate);
        }
    }

    // Positive stretch straightens a line. Under slack, estimate a lateral
    // loop with a shallow sag while preserving the displayed free length.
    // This has no influence on the independently calculated cable tension.
    void hawser(Vec3 eyelet,Vec3 bridle,double rest) {
        const Vec3 chord=bridle-eyelet;
        const double d=chord.length();
        const int count=low?16:32;
        const Vec3 across=unit(chord.cross(up),X);
        const Vec3 down=unit(chord.cross(across),-up);
        std::array<Vec3,33> bend;
        for(int i=0;i<=count;i++) {
            const double t=double(i)/count;
            bend[i]=across*(.81*std::sin(tau*t)*std::sin(pi*t))+down*(.09*std::sin(pi*t));
        }
        const Vec3 step=chord/count;
        double arc=0.;
        if(d<rest) {
            double lo=0.,hi=rest;
            for(int j=0;j<17;j++) {
                arc=.5*(lo+hi);
                double extent=0.;
                for(int i=1;i<=count;i++)extent+=(step+(bend[i]-bend[i-1])*arc).length();
                if(extent<rest)lo=arc;
                else hi=arc;
            }
        }
        Vec3 last=eyelet;
        for(int i=1;i<=count;++i) {
            const auto next=i==count?bridle:eyelet+step*i+bend[i]*arc;
            const bool splice=i==1 || i==count;
            line(last,next,splice?.037:.018,splice?slate:Vec3{.944,.713,.247});
            last=next;
        }
    }

    void canopy(unsigned id,Vec3 centre,Vec3 root,double fill,bool attached,double released) {
        const auto group=canopyGroup(id);
        const bool main=group==Mains, ribbon=group==Drogues;
        const auto length=data::tether[group];
        const double open=std::sqrt(fill);
        const double r=std::max(main?.14:.072,.5*data::chute_size[group]*data::chord_ratio[group]*open);
        const double span=(centre-root).length();
        const Vec3 axis=attached?unit(centre-root,up):
            unit(unit(centre,up)*std::exp(-released*1.3)+up*(1.-std::exp(-released*1.3)),up);
        const Frame frame(axis);
        // The core supplies projected area. Reefing produces a longer and
        // narrower profile. Below line stretch show the deployment bag.
        const double depth=.795*r+(main?.98:.31)*std::pow(1.-open,2.);
        const double angle=1.36;
        const double slack=1.-std::exp(-released*1.6);
        const double sag=attached?std::clamp(1.-span/length,0.,1.):slack;
        if(!attached) {
            // The free end leaves the cluster near the original bridle.
            // Never jump a substantial fraction of the tether on the cut tick.
            const double available=std::max(0.,span-data::rig_height-.045);
            root=centre-axis*std::min(length*(1.01-.18*slack),available*(1.-.15*slack));
        }
        const Vec3 bend=(frame.x*.5-up*.25)*(sag*std::min(span,length)*.2);
        const Vec3 riser=root+(centre-root)*(main?.19:.21)+bend*.6;
        const double width=main?.076:.051;
        const auto section=[&](double t) {return root+(riser-root)*t;};
        line(root,section(.30),width,webbing);
        line(section(.30),section(.34),width*1.12,slate);
        line(section(.34),section(.89),width,bone);
        line(section(.89),section(.943),width*1.18,slate);
        line(section(.943),riser,width*.85,webbing);

        auto& mesh=sheets[0];
        const bool packed=fill<.0001;
        const int gores=packed?12:main?80:ribbon?28:20;
        const int slices=low?2:main?4:3;
        const int rows=packed?4:ribbon?(low?8:14):main?(low?8:16):(low?5:9);
        const double turn=id*.346;
        for (int k=0;k<gores;k++) {
            const double a=turn+tau*k/gores;
            const Vec3 radial=frame.direction(a);
            const Vec3 edge=centre+radial*r-axis*(.56*depth);
            // The centre of pressure and the attachment are authoritative.
            // A slack fan bows with excess line, and detaches from the hull.
            const Vec3 split=riser+(edge-riser)*.23+bend*.4;
            if(!packed || k%3==0) {
                const double thread=main?.0085:.007;
                if(sag>.04 || !low) {
                    line(riser,split,thread,webbing);
                    // Cloth shades the upper fan. Leave the lower sleeves lighter.
                    line(split,edge,thread*.69,webbing*.74,.16);
                } else line(riser,edge,thread*.73,webbing*.88,.135);
            }
            // Duplicate gore edges for sharp seams without inter-gore cracks.
            Vec3 fan[5],tangent[5];
            double relief[5],slope[5];
            for (int j=0;j<=slices;j++) {
                const double v=double(j)/slices;
                fan[j]=frame.direction(a+tau*v/gores);
                tangent[j]=axis.cross(fan[j]);
                relief[j]=std::sin(pi*v);
                slope[j]=.32*std::cos(pi*v);
            }
            const int splitRow=rows/2;
            const int strips=rows+(main && !packed?1:0);
            for(int p=0;p<=strips;p++) {
                const bool invert=main && !packed && p>splitRow;
                const int row=p-(invert?1:0);
                // Closely spaced open ribbon vents, bridged by radial tapes.
                const bool gap=ribbon && !packed && row>1 && row<rows && row%2==0;
                const double t=(row-(gap?.71:0.))/rows;
                const double theta=.057+(angle-.057)*t;
                const double radius=packed?r*(.64+.36*std::sin(t*pi)):r*std::sin(theta)/std::sin(angle);
                const double h=packed?depth*(.44-t):depth*(.44-(1.-std::cos(theta))/(1.-std::cos(angle)));
                Vec3 colour;
                if(packed) colour=webbing;
                else if(main) colour=bool((k/5)%2)!=invert?vermilion:bone;
                else if(ribbon) colour=t<.56?jade:vermilion;
                else colour=(k/5)%2?bone:vermilion;
                const double shade=(row==0?.56:row==rows?.70:.985+.015*std::cos(a*17.));
                for(int j=0;j<=slices;j++) {
                    const Vec3 baseNormal=packed?fan[j]:
                        unit(fan[j]*(std::sin(theta)*depth/(1.-std::cos(angle)))+
                             axis*(std::cos(theta)*r/std::sin(angle)),axis);
                    const double rise=radius*(.60/gores)*relief[j];
                    const Vec3 pos=centre+fan[j]*radius+axis*h+baseNormal*rise+
                                   axis*(.014*r*relief[j]*t*t*t);
                    const Vec3 normal=unit(baseNormal-tangent[j]*slope[j],baseNormal);
                    const auto next=mesh.size();
                    mesh.point(pos,normal,colour*(shade*(.88+.12*relief[j])));
                    if(j && p && !gap && !(invert && row==splitRow)) {
                        const auto prev=next-slices-1;
                        mesh.panel(prev-1,next-1,next,prev);
                    }
                }
                if(gap) {
                    const double previous=theta-.29*(angle-.057)/rows;
                    const Vec3 before=centre+radial*(r*std::sin(previous)/std::sin(angle))+
                            axis*(depth*(.44-(1.-std::cos(previous))/(1.-std::cos(angle))));
                    line(before,centre+radial*radius+axis*h,.025,webbing);
                }
            }
        }
    }
};

extern "C" {
si_fabric* si_fabric_new(){return new(std::nothrow) si_fabric{};}
void si_fabric_free(si_fabric* f){delete f;}
double* si_fabric_input(si_fabric* f){return f?f->input.data():nullptr;}
int si_fabric_floats(const si_fabric* f){return f?f->bags:0;}
int si_fabric_cover_start(const si_fabric* f){return f?f->coverStart:0;}
int si_fabric_cover_count(const si_fabric* f){return f?f->coverCount:0;}
int si_fabric_size(const si_fabric* f,int group){return f && unsigned(group)<2?int(f->sheets[group].size()):0;}
int si_fabric_indices(const si_fabric* f,int group){
    return f && unsigned(group)<2?int(f->sheets[group].indices.size()):0;
}
const float* si_fabric_vertices(const si_fabric* f,int group){
    return f && unsigned(group)<2?f->sheets[group].vertices.data():nullptr;
}
const uint32_t* si_fabric_triangles(const si_fabric* f,int group){
    return f && unsigned(group)<2?f->sheets[group].indices.data():nullptr;
}

int si_fabric_render(si_fabric* f,int low) {
    if(!f) return -1;
    for(auto& m:f->sheets)m.reset();
    f->bags=f->coverStart=f->coverCount=0;
    for(auto v:f->input) if(!std::isfinite(v)||std::abs(v)>1.e10) return -1;
    const auto* d=f->input.data();
    const Vec3 origin=triple(d+SI_RIG_CM);
    const Quaternion site{d[SI_RIG_SITE],triple(d+SI_RIG_SITE+1)};
    if(std::abs(site.norm2()-1.)>.001 || origin.length()<1.)return -1;
    f->eye=triple(d+SI_RIG_EYE);
    f->up=site.back(origin.unit());
    f->pixel=std::clamp(d[SI_RIG_PIXEL],1.e-6,.03);
    f->low=low;
    const auto pos=[&](const double* p) {return site.back(triple(p)-origin);};
    const auto node=[&](int i){return d+SI_RIG_NODES+i*SI_RIG_NODE;};
    int objects=0;
    for(unsigned i=0;i<=coverNode;++i) {
        const auto* n=node(i);
        if(!n[0])continue;
        if(i==coverNode && n[1]==2.) {
            const Quaternion body{n[3],triple(n+4)};
            if(std::abs(body.norm2()-1.)>.001)return -1;
            const Vec3 offset=station(CM)+Z*data::cover_rise-triple(n+7);
            f->cover(site.back(body.apply(offset)),site.back(body.apply(Z)),site.back(body.apply(X)));
            ++objects;
            continue;
        }
        const Vec3 centre=pos(n+3);
        // Subpixel objects leave the near pass once they recede. Never cull
        // a connected line crossing the view of the crew.
        const double distance=(centre-f->eye).length();
        if(distance>3000. || (!n[1] && distance*f->pixel>2.*(i<coverNode?data::chute_size[canopyGroup(i)]:2.)))continue;
        ++objects;
        if(i==coverNode) {
            Vec3 direction;
            for(int j=0;j<2;j++)if(node(j)[0])direction=direction+pos(node(j)+3)-centre;
            // The point-mass solver has no free spin state. Use the
            // capsule right axis as a roll reference for the short lift.
            const Quaternion orientation{d[SI_RIG_BODY],triple(d+SI_RIG_BODY+1)};
            const auto key=std::abs(orientation.norm2()-1.)<.001?site.back(orientation.apply(X)):X;
            f->cover(centre,unit(direction,f->up),key);
        } else {
            f->canopy(i,centre,n[1]?pos(n+6):Vec3{},std::clamp(n[2],0.,1.),n[1]!=0,std::max(0.,n[9]));
        }
    }
    const Quaternion body{d[SI_RIG_BODY],triple(d+SI_RIG_BODY+1)};
    const auto rotate=[&](Vec3 v) {return site.back(body.apply(v));};
    for(int i=0;i<6;i++) {
        const double* bag=d+SI_RIG_FLOATS+i*SI_RIG_FLOAT;
        const double r=bag[3];
        if(!r)continue;
        if(r<0 || r>1. || std::abs(body.norm2()-1.)>.001) return -1;
        const Vec3 mount=triple(bag);
        const auto outward=unit(Vec3{mount.x,mount.y,0},X);
        // Terminate at the sealed profile, just inside the 39.368 m
        // (primary) and 39.211 m (secondary) shoulder stations.
        const int k=i<3?12:10;
        const double height=data::stations[CM]+data::float_mount[(i/3)*2+1];
        const Vec3 foot=outward*(data::hull_r[k]-.008)+Z*(mount.z+data::hull_z[k]-height);
        f->envelope(rotate(mount),rotate(outward),rotate(Z),r,rotate(foot));
        ++objects;
    }
    if(d[SI_RIG_COLLAR]>0.) {
        if(d[SI_RIG_COLLAR]>1. || std::abs(body.norm2()-1.)>.001)return -1;
        f->collar(rotate(Z*d[SI_RIG_COLLAR+1]),rotate(X),rotate(Y),rotate(Z),d[SI_RIG_COLLAR]);
        ++objects;
    }
    for(int j=0;j<5;j++) {
        const auto* l=d+SI_RIG_LINES+j*SI_RIG_LINE;
        if(l[6]<=0.)continue;
        f->hawser(pos(l),pos(l+3),l[6]);
        ++objects;
    }
    const auto* spray=d+SI_RIG_SPRAY;
    if(spray[7]>2.4) {
        const Quaternion q{spray[3],triple(spray+4)};
        if(std::abs(q.norm2()-1.)>.001 || std::abs(spray[9])>30. || triple(spray).length()<1.)return -1;
        const auto attitude=q*Quaternion::about(X,-rad*spray[9]);
        const auto base=pos(spray)+site.back(q.apply(Z*.48)-triple(spray).unit()*(.48+spray[10]));
        if(f->spray(base,site.back(attitude.apply(X)),site.back(attitude.apply(Y)),site.back(attitude.apply(Z)),
                    spray[7],spray[8]))++objects;
    }
    if(f->sheets[0].size()>SI_RIG_LIMIT || f->sheets[1].size()>SI_RIG_LIMIT){
        for(auto& m:f->sheets)m.reset();
        return -1;
    }
    return objects;
}
} // extern "C"
