#include "sitara/rail.hpp"
#include <cmath>
#include <iostream>
#include <cstdlib>
#include <string_view>
using namespace sitara;
#define CHECK(x) do { if (!(x)) { std::cerr<<__LINE__<<": "<<#x<<"\n";std::exit(1); } } while(0)

int main(int argc,char** argv) {
    if (argc==2 && std::string_view(argv[1])=="--samples") {
        std::cout.precision(17);
        auto report=[](double s) {
            const auto root=rail::pose(s);
            std::cout<<s<<" "<<root.enu.x<<" "<<root.enu.y<<" "<<root.enu.z<<" "<<root.yaw;
            for (unsigned i=0;i<4;++i) {
                const auto t=rail::truck(s,i);
                std::cout<<" "<<t.pivot.x<<" "<<t.pivot.y<<" "<<t.pivot.z
                         <<" "<<t.swivel<<" "<<t.roll<<" "<<t.grade;
            }
            std::cout<<"\n";
        };
        for (double s=0;s<rail::reverse;s+=.5) report(s);
        for (double s=rail::reverse;s<rail::distance;s+=.5) report(s);
        report(rail::distance);
        return 0;
    }
    const auto start=rail::pose(0);
    const auto pad=rail::pose(rail::distance);
    CHECK(pad.enu.length()<1.e-9 && pad.yaw==data::rail_yaw);
    CHECK(start.yaw>1.9 && start.yaw<2.1);
    CHECK((start.enu-Vec3{-468,-932,-1.425}).length()<35);
    CHECK(rail::reverse>490 && rail::reverse<520 && rail::distance>1930 && rail::distance<2080);
    CHECK(rail::pose(0).direction==-1);
    CHECK(rail::pose(rail::distance).direction==1);
    double worst=0;
    for(double at=.025;at<rail::distance-.025;at+=.05) {
        auto a=rail::pose(at-.005),b=rail::pose(at+.005);
        const auto p=rail::pose(at);
        if (std::abs(at-rail::reverse)<.006) continue;
        const auto tangent=(b.enu-a.enu)*100;
        worst=std::max(worst,(p.tangent-tangent).length());
        CHECK(std::abs(tangent.length()-1.)<.00002);
        CHECK(std::abs(p.yawRate)<.0017);
        CHECK(p.enu.z>=-data::rail_grade-1.e-6 && p.enu.z<=1.e-6);
    }
    CHECK(worst<.00002);
    for (double s=0;s<=data::rail_level;s+=.25) {
        const auto crossing=rail::pose(rail::distance-rail::junction+s);
        CHECK(std::abs(crossing.enu.z+data::rail_grade)<1.e-8);
        CHECK(std::abs(crossing.tangent.z)<1.e-9);
    }
    for (int i=1;i<80;i++) {
        auto a=rail::pose(rail::reverse-i),b=rail::pose(rail::reverse+i);
        CHECK((a.enu-b.enu).length()<1.e-7);
        CHECK((a.tangent+b.tangent).length()<1.e-7 && a.yaw==b.yaw);
    }
    std::cout<<"Route "<<rail::distance<<" m, switch "<<rail::reverse<<" m, worst tangent residual "<<worst<<"\n";
}
