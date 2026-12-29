#include "sitara/entry_light.h"
#include <algorithm>
#include <cmath>
#include <new>
#include <vector>

namespace {
constexpr double tau=6.283185307179586;
double ramp(double a,double b,double x) {
    const double u=std::clamp((x-a)/(b-a),0.,1.);
    return u*u*(3.-2.*u);
}

// CM shield profile from blender/cabin.py, offset outwards by 6 mm for
// the emissive pass. z is relative to station 36.8. The final factor
// attenuates the recessed edge. Only the windward face can glow.
struct Band { double r,z,weight; };
constexpr Band skin[]={
    {0.,-.106,1.},{.48,-.106,.99},{.92,-.106,.93},{1.133,-.106,.82},
    {1.343,-.068,.76},{1.55,-.028,.65},{1.674,.033,.58},{1.738,.120,.50},
    {1.756,.209,.33},{1.751,.254,.14},{1.749,.275,0.}
};
// Representative annuli from the hot central layer through the expanding
// shock and shear layer. The camera sees both sides through optically thin
// gas. Nested, increasingly diffuse sheets approximate the depth integral.
// These are aesthetic radial falloffs, not a CFD solution.
constexpr Band flow[]={
    {0.,-.35,.21},{.58,-.33,.225},{1.04,-.29,.25},{1.35,-.229,.34},
    {1.56,-.16,.56},{1.74,-.042,.91},{1.85,.09,1.},{1.93,.23,.84},
    {1.99,.40,.66},{2.05,.60,.51},{2.115,.84,.408},{2.17,1.08,.33},
    {2.24,1.36,.28},{2.3,1.70,.224},{2.37,2.08,.186},{2.43,2.54,.145},
    {2.51,3.08,.119},{2.60,3.73,.092},{2.68,4.45,.068},{2.77,5.31,.052},
    {2.85,6.32,.039},{2.93,7.54,.026},{3.02,9.08,.011},{3.15,11.25,0.}
};
struct Axis { double x,y,a; };
constexpr int ns=sizeof skin/sizeof *skin,nf=sizeof flow/sizeof *flow;
}

struct si_entry_light {
    const int width,layers,streaks;
    static constexpr int extent=nf-5;
    int used=0,faces=0,skinEnd=0;
    double gas=0.,surface=0.;
    std::vector<Axis> axes;
    std::vector<float> points;
    std::vector<unsigned> order;
    explicit si_entry_light(bool low):width(low?32:72),layers(low?3:6),streaks(low?8:21) {
        points.resize(((ns+layers*nf)*width+streaks*3*extent)*SI_ENTRY_VERTEX);
        for(int i=0;i<width;i++) {
            const double a=tau*i/width;
            axes.push_back({std::cos(a),std::sin(a),a});
        }
        auto section=[&](int start,int count) {
            for(int r=1;r<count;r++) for(int i=0;i<width;i++) {
                const unsigned row=(start+r-1)*width;
                const unsigned a=row+i,b=row+(i+1)%width,c=a+width,d=b+width;
                if(r>1) order.insert(order.end(),{a,b,c});
                order.insert(order.end(),{b,d,c});
            }
        };
        section(0,ns);
        skinEnd=int(order.size());
        for(int j=0;j<layers;j++) section(ns+j*nf,nf);
        for(int j=0;j<streaks;j++) for(int row=1;row<extent;row++) {
            const unsigned base=(ns+layers*nf)*width+(j*extent+row-1)*3;
            for(int k=0;k<2;k++) {
                const unsigned a=base+k;
                order.insert(order.end(),{a,a+1,a+3,a+1,a+4,a+3});
            }
        }
    }
    void vertex(double x,double y,double z,double r,double g,double b,double facing,
                double u,double v,double detail) {
        auto* p=points.data()+used++*SI_ENTRY_VERTEX;
        p[0]=float(x); p[1]=float(y); p[2]=float(z);
        p[3]=float(r); p[4]=float(g); p[5]=float(b); p[6]=float(facing);
        p[7]=float(u); p[8]=float(v); p[9]=float(detail);
    }
    int draw(double time,double q,double k,double vx,double vy,double vz,
             double ex,double ey,double ez) {
        used=faces=0;
        surface=gas=0.;
        if(!std::isfinite(time+q+k+vx+vy+vz+ex+ey+ez)) return 0;
        const double speed=std::sqrt(vx*vx+vy*vy+vz*vz);
        const double inverse=speed>0.?1./speed:0.;
        // Flux is the solver's stagnation heating estimate. Only an
        // incandescent shield retains a visible signal as the flow slows.
        gas=ramp(7600.,46000.,q)*std::min(q/410000.,1.)*
            ramp(2000.,5200.,speed)*ramp(.52,.93,vz*inverse);
        // Wien's approximation at 650 nm, relative to 1530 K, compressed
        // for a display. No thermal history is integrated on the render side.
        if(k>800.) surface=std::min(1.65,std::exp(22135.*.46*(1./1530.-1./k)))*ramp(800.,1000.,k);
        if(!(surface>0. || gas>0.)) return 0;
        const double dx=vx*inverse,dy=vy*inverse;
        const double green=.036+.126*ramp(940.,1670.,k);
        for(auto ring:skin) for(auto a:axes) {
            const double incident=-(a.x*dx+a.y*dy)*ring.r;
            const double hot=surface*ring.weight*std::clamp(1.+.88*incident,.48,1.52);
            vertex(a.x*ring.r,a.y*ring.r,ring.z,hot,hot*green,hot*green*.105,1.,
                   a.x*ring.r*.54,a.y*ring.r*.54,.32);
        }
        faces=skinEnd;
        if(gas<=0.) return used;
        // Local downstream deflection follows the air-relative wind. Reduce
        // crossflow near the solid shoulder. A reproducible time coordinate
        // allows the same view after pause, scrub, reload or accelerated play.
        // Changing speed must not multiply the absolute mission clock.
        const double phase=time*4.7;
        const double drift=std::fmod(time*.35,1.);
        const double intensity=gas*1.32/layers;
        const double violet=.47*ramp(160000.,420000.,q)*ramp(4800.,6650.,speed);
        for(int layer=0;layer<layers;++layer) {
            const double u=(layer+.5)/layers;
            const double spread=u-.40;
            const double density=1.41*std::sin(u*tau*.5);
            for(int i=0;i<nf;i++) {
                const Band b=flow[i],before=flow[std::max(0,i-1)],after=flow[std::min(nf-1,i+1)];
                const double dr=after.r-before.r,dz=after.z-before.z;
                const double trail=std::max(0.,b.z);
                const double turn=ramp(1.2,1.86,b.r);
                const double wake=ramp(.02,3.6,trail);
                const double z=b.z-.28*spread*(1.-turn);
                const double widthHere=.38+.21*trail;
                const double carry=trail*ramp(.18,2.9,trail);
                const double advect=phase-trail*.93;
                for(auto a:axes) {
                    const double wind=a.x*dx+a.y*dy;
                    const double stripe=.54*std::sin(13.*a.a+u*6.+trail*.57)
                        +.31*std::sin(7.*a.a-advect*.85+u*3.)
                        +.15*std::cos(4.*a.a+advect*2.1);
                    const double r=b.r+turn*(spread*widthHere+.013*wake*stripe*trail);
                    const double axial=z-.38*wind*b.r*(1.-wake);
                    const double incident=std::clamp(1.-wind*1.38*turn,.35,1.72);
                    const double x=a.x*r+dx*carry,y=a.y*r+dy*carry;
                    // Tangency is interpolated with its sign across the mesh.
                    // Fade each shell at the crossing to keep finite optical
                    // thickness and avoid polygon cutouts in a grazing view.
                    const double radial=dz-.38*wind*dr*(1.-wake);
                    const double along=dr+dz*(wind*wake+.21*spread);
                    const double px=ex-x,py=ey-y,pz=ez-axial;
                    const double facing=(radial*(px*a.x+py*a.y)-along*pz)/
                        std::sqrt(std::max(1e-12,(px*px+py*py+pz*pz)*(radial*radial+along*along)));
                    const double filament=1.+(.10+.93*wake)*stripe*turn;
                    const double column=1.-.86*ramp(.26,.71,std::abs(facing))*turn;
                    const double ridge=1.+.81*turn*(1.-ramp(.08,.6,trail));
                    const double weight=intensity*density*b.weight*incident*column*ridge*
                        filament*filament*(1.-.47*wake);
                    const double core=std::max(0.,1.-std::abs(u-.38)*1.48)*(1.-.87*wake);
                    const double g=.10+.56*core;
                    const double blue=.024+.16*core*core+.03*wake+
                        violet*(.32+.49*core)*(.75+.25*stripe);
                    const double wrinkle=(a.x*.81+a.y*.61)*r*.88+u*.84;
                    vertex(x,y,axial,weight,weight*g,weight*blue,facing,
                           wrinkle,axial*.124+u*.73-drift,.48+.90*wake);
                }
            }
        }
        // Bright narrow structures travel through the shear layer. Use
        // the same streamline centre for each retained strand on Low.
        // Three vertices across give zero brightness at both boundaries.
        for(int j=0;j<streaks;j++) {
            const double a=2.39996322973*j+.28;
            const double side=std::sin(5.73*j+.28);
            const double bundle=.131+.084*std::sin(j*7.4);
            for(int i=5;i<nf;i++) {
                const auto b=flow[i];
                const double z=std::max(0.,b.z);
                const double wake=ramp(.03,2.9,z),along=z*ramp(.18,2.9,z);
                const double angle=a+wake*(.037*std::sin(phase+2.*j-.85*z)+.011*z*side);
                const double x=std::cos(angle),y=std::sin(angle);
                const double wind=x*dx+y*dy;
                const double r=b.r+.09*side+z*(.017*side+.014*std::sin(phase*.81-a-z*.51));
                const double pulse=.5+.5*std::cos(phase*1.12+4.*a-z*1.28);
                const double gain=.43*gas*std::sqrt(b.weight)*ramp(0.,.64,z)*
                    (1.-.56*wake)*(.13+.87*pulse*pulse*pulse)*(1.-wind);
                const double half=bundle*(.55+.08*z);
                const double h=b.z-.38*wind*b.r*(1.-wake);
                for(int k=-1;k<=1;k++) {
                    const double power=k==0?gain:0.;
                    vertex(r*x+k*half*y+dx*along,r*y-k*half*x+dy*along,
                           h,power,.49*power,.26*power,1.,j*.87+k*.047,h*.21-drift,2.25);
                }
            }
        }
        faces=int(order.size());
        return used;
    }
};

si_entry_light* si_entry_light_new(int low) {return new(std::nothrow) si_entry_light(low!=0);}
void si_entry_light_free(si_entry_light* s){delete s;}
int si_entry_light_draw(si_entry_light* s,double t,double q,double k,double x,double y,double z,
                        double ex,double ey,double ez) {
    return s->draw(t,q,k,x,y,z,ex,ey,ez);
}
const float* si_entry_light_vertices(const si_entry_light* s){return s->points.data();}
const unsigned* si_entry_light_indices(const si_entry_light* s){return s->order.data();}
int si_entry_light_stride(){return SI_ENTRY_VERTEX;}
int si_entry_light_count(const si_entry_light* s){return s->faces;}
int si_entry_light_capacity(const si_entry_light* s){return int(s->points.size()/SI_ENTRY_VERTEX);}
int si_entry_light_index_capacity(const si_entry_light* s){return int(s->order.size());}
double si_entry_light_gas(const si_entry_light* s){return s->gas;}
double si_entry_light_skin(const si_entry_light* s){return s->surface;}
