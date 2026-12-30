#include "sitara/airframe.hpp"
#include <cmath>
#include <iterator>
#include <istream>
#include <ostream>

namespace sitara::works {
namespace {
// kg, m, kg/s, effective exhaust speed (m/s), loss at 1 atm (m/s),
// engine plate mass (kg), propellant family. See research/airframe.md.
constexpr Motor motors[]={
    {780,2.61,data::core_load/data::core_span/2,data::core_thrust*data::core_span/data::core_load,24*g0,400,1},
    {425,1.95,140,305*g0,18*g0,280,1},
    {1330,3.02,470,310*g0,27*g0,550,1},
    {510,2.50,data::upper_thrust/(g0*data::upper_isp),data::upper_isp*g0,95*g0,410,2},
    {245,2.18,21,451*g0,105*g0,260,2},
    // Fictional small kerosene, medium kerosene and heavy lift
    // hardware. Last fields are mounting diameter and cluster limit.
    {41,.86,8.25,318*g0,19*g0,86,3,1.2,9},
    {57,1.24,8.5,343*g0,65*g0,56,3,1.2,1},
    {248,1.67,68,309*g0,21*g0,265,3,2.4,4},
    {156,1.86,25,339*g0,89*g0,179,3,2.4,1},
    {1760,3.96,327,454*g0,97*g0,1280,2,5.4,4},
    {630,3.84,49,458*g0,119*g0,920,2,5.4,1},
    {1810,3.62,596,332*g0,34*g0,1410,3,5.4,7}
};
constexpr Tank tanks[]={
    {7640,20.90,110000,1},{4110,10.96,55000,1},{2010,4.95,22000,1},
    {3680,10.03,32000,2},{2050,5.54,16000,2},{1210,3.27,8000,2},
    {112,1.23,800,3,1.2},{172,2.59,2000,3,1.2},{545,8.55,8000,3,1.2},
    {427,1.65,4000,3,2.4},{1180,4.40,14000,3,2.4},{2620,9.97,36000,3,2.4},
    {3960,5.62,32000,2,5.4},{7780,12.14,80000,2,5.4},{13200,22.91,158000,2,5.4},
    {7540,6.2,102000,3,5.4},{18800,15.6,300000,3,5.4}
};
constexpr Strap boosters[]={
    {data::dry[HS1],25.75,1.6,3.92,12.1,data::booster_load,data::booster_span,
        data::booster_isp,data::booster_loss,111},
    {5920,13.6,1.03,3.27,6.34,40000,80,269,20,64},
    {1920,12,.50,2.72,5.64,12200,50,258,19,41}
};
constexpr Joint rings[]={{0,0,0},{420,.65,2.2},{240,.42,.8}};
}

const Motor& Stage::engine() const {return motors[motor-1];}
const Joint& Stage::ring() const {return rings[joint];}
const Tank& Cell::tank() const {return tanks[id-1];}
const Strap& Design::booster() const {return boosters[strap?strap-1:0];}

double Stage::adapterMass() const {
    const auto length=adapterLength();
    if(!length)return 0;
    const auto diff=.5*(diameter()-above);
    const auto lateral=.5*pi*(diameter()+above)*std::sqrt(length*length+diff*diff);
    return 14.*lateral+12.*(diameter()+above);
}
double Design::diameter(unsigned first) const {
    double widest=payloadDiameter();
    for(unsigned i=first;i<stages.size();++i)widest=std::max(widest,stages[i].diameter());
    return widest;
}
double Stage::capacity() const {
    if(!motor)return tank==1?data::core_load:data::upper_load;
    double kg=0;
    for(auto c:cells)kg+=c.tank().capacity;
    return kg;
}
double Stage::loaded() const {
    if(!motor)return capacity()*(fill*.01);
    double kg=0;
    for(auto c:cells)kg+=c.loaded();
    return kg;
}
double Stage::dry() const {
    if(!motor)return tank==1?data::dry[LC]+780.*(engines-2):data::dry[CY]+510.*(engines-1);
    double kg=engine().plate+engines*engine().dry+jointMass()+finMass()+adapterMass();
    for(auto c:cells)kg+=c.tank().dry;
    return kg;
}
double Stage::length() const {
    if(!motor)return tank==1?23.51:12.53;
    double span=engine().span+jointLength()+adapterLength();
    for(auto c:cells)span+=c.tank().span;
    return span;
}
double Stage::rate() const {return engines*(motor?engine():motors[tank==1?0:3]).flow;}
double Stage::exhaust(double air) const {
    // Keep the order of operations for existing saved launches.
    if(!motor)return tank==1?data::core_thrust*data::core_span/data::core_load-24*g0*air
                             :g0*(data::upper_isp-95*air);
    return engine().vacuum-engine().loss*air;
}
double Stage::centroid(double fuel) const {
    if(!motor)return length()*.5;
    double sum=0;
    pieces(fuel,[&](double kg,double z,double,double){sum+=kg*z;});
    return sum/(dry()+fuel);
}
void Stage::parts(std::ostream& out,double fuel) const {
    if(!motor)return;
    out<<",\"motor\":"<<motor<<",\"joint\":"<<joint<<",\"fins\":"<<fins
       <<",\"diameter\":"<<diameter()<<",\"above\":"<<above
       <<",\"adapterLength\":"<<adapterLength()<<",\"adapterMass\":"<<adapterMass()
       <<",\"jointLength\":"<<jointLength()<<",\"jointMass\":"<<jointMass()
       <<",\"centre\":"<<centroid(fuel)<<",\"tanks\":[";
    double wet[8]{},position[8]{};
    contents(fuel,[&](auto i,const Cell&,double z,double kg){wet[i]=kg;position[i]=z;});
    for(unsigned i=0;i<cells.size();++i){
        out<<(i?",":"")<<"{\"id\":"<<cells[i].id<<",\"base\":"<<position[i]
           <<",\"fuel\":"<<wet[i]<<",\"loaded\":"<<cells[i].loaded()<<"}";
    }
    out<<']';
}

const char* Design::fit(std::istream& in) {
    int count=0,number=0;
    if(!(in>>payload>>number>>strap>>coreDelay>>count)||payload<0||payload>10||
       number<0||number>4||number%2||strap<0||strap>3||(!strap)!=(!number)||
       count<1||count>6)return "Check the payload, booster pair and stage count";
    pairs=number/2;
    if((!pairs&&coreDelay)||coreDelay< -1||coreDelay>booster().duration)
        return "Start the core during the booster burn";
    for(int i=0;i<count;++i){
        Stage stage;
        int n=0;
        if(!(in>>stage.motor>>stage.engines>>stage.joint>>stage.fins>>n)||stage.motor<1||stage.motor>int(std::size(motors))||
           stage.engines<1||stage.engines>stage.engine().limit||n<1||n>8)return "Fit an engine and one to eight tanks to each stage";
        if(stage.joint<0||stage.joint>2||(stage.joint!=0)!=(i<count-1))
            return "Connect each pair of stages with one separator";
        if(stage.fins<0||stage.fins>4||stage.fins%2)return "Fit fins in mirrored pairs";
        stage.tank=stage.engine().mix;
        for(int j=0;j<n;++j){
            Cell c;
            if(!(in>>c.id>>c.fill)||c.id<1||c.id>int(std::size(tanks))||c.fill<0||c.fill>100)
                return "Choose a tank and a fill from 0 to 100 percent";
            if(c.tank().mix!=stage.tank)return "The engine and tank need the same propellant";
            if(c.tank().diameter!=stage.diameter())return "Use a tank and engine of the same diameter";
            stage.cells.push_back(c);
        }
        if(!stage.loaded())return "Load fuel in each stage";
        stages.push_back(std::move(stage));
    }
    if(in.peek()!=std::char_traits<char>::eof())return "Unexpected part";
    for(unsigned i=0;i<stages.size();++i)
        stages[i].above=i+1<stages.size()?stages[i+1].diameter():payloadDiameter();
    if(height()>160)return "This vehicle exceeds the 160 m assembly envelope";
    if(pairs&&booster().span>height())return "Use shorter boosters or extend the stack";
    return nullptr;
}
void catalogue(std::ostream& out){
    out<<"{\"tanks\":[";
    for(const auto& t:tanks)
        out<<(&t==tanks?"":",")<<"{\"mix\":"<<t.mix<<",\"dry\":"<<t.dry
           <<",\"length\":"<<t.span<<",\"capacity\":"<<t.capacity<<",\"diameter\":"<<t.diameter<<"}";
    out<<"],\"engines\":[";
    for(const auto& e:motors)
        out<<(&e==motors?"":",")<<"{\"mix\":"<<e.mix<<",\"dry\":"<<e.dry
           <<",\"length\":"<<e.span<<",\"flow\":"<<e.flow<<",\"plate\":"<<e.plate
           <<",\"diameter\":"<<e.diameter<<",\"limit\":"<<e.limit
           <<",\"vacuum\":"<<e.vacuum*e.flow<<",\"sea\":"<<(e.vacuum-e.loss)*e.flow<<"}";
    out<<"],\"boosters\":[";
    for(const auto& b:boosters)
        out<<(&b==boosters?"":",")<<"{\"dry\":"<<b.dry<<",\"capacity\":"<<b.load
           <<",\"length\":"<<b.span<<",\"radius\":"<<b.radius<<",\"offset\":"<<b.offset
           <<",\"duration\":"<<b.duration<<",\"prompt\":"<<b.prompt<<",\"sea\":"<<b.jet(1)*b.flow()<<"}";
    out<<"],\"joints\":[";
    for(int i=1;i<=2;++i)
        out<<(i==1?"":",")<<"{\"dry\":"<<rings[i].dry<<",\"length\":"<<rings[i].span
           <<",\"speed\":"<<rings[i].release<<"}";
    out<<"],\"finMass\":96,\"payloads\":[";
    for(int i=0;i<=10;++i){
        Design d;
        d.payload=i;
        out<<(i?",":"")<<"{\"mass\":"<<d.payloadMass()<<",\"length\":"<<d.payloadLength()<<",\"diameter\":"<<d.payloadDiameter()<<"}";
    }
    out<<"]}";
}
}
