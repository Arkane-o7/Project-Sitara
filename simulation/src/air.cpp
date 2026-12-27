#include "sitara/scalar.hpp"
#include "sitara/mechanics.hpp"

namespace sitara {
namespace {
// US Standard Atmosphere 1976. Dry perfect gas, geopotential lower layers.
// Constant mean molecular mass to 86 km (small bias at top of mesosphere).
constexpr double gas = 8314.32 / 28.9644;
constexpr double earth = 6356766;
constexpr std::array base{0.,11000.,20000.,32000.,47000.,51000.,71000.,84852.};
constexpr std::array lapse{-0.0065,0.,0.001,0.0028,0.,-0.0028,-0.002};
struct Layer {
    double temp, p;
    Layer at(double delta,double gradient) const {
        const double t = temp + delta*gradient;
        const double ratio = gradient == 0 ? scalar::exp(-g0*delta/(gas*temp))
            : scalar::pow(temp/t,g0/(gas*gradient));
        return {t,p*ratio};
    }
};
const auto layers = [] {
    std::array<Layer,8> result{};
    result[0] = {288.15,101325};
    for (unsigned i=0;i<lapse.size();i++)
        result[i+1] = result[i].at(base[i+1]-base[i],lapse[i]);
    return result;
}();

// Table I pp. 68–73. Pressure converted from mb to Pa.
// Sparse geometric-height log interpolation. Wind and density variation
// above the homopause require a separate solar activity model.
struct Sample { double h, rho, pressure, temperature; };
constexpr Sample high[] = {
    {86000,6.958e-6,0.3734,186.87}, {90000,3.416e-6,0.1836,186.87},
    {100000,5.604e-7,0.03201,195.08}, {110000,9.708e-8,0.007104,240},
    {120000,2.222e-8,0.002538,360}, {130000,8.152e-9,0.0012505,469.27},
    {150000,2.076e-9,4.542e-4,634.4}, {180000,5.194e-10,1.5271e-4,790.07},
    {200000,2.541e-10,8.474e-5,854.6}, {250000,6.073e-11,2.4767e-5,941.3},
    {300000,1.916e-11,8.7704e-6,976}, {350000,7.014e-12,3.4498e-6,990.06},
    {400000,2.803e-12,1.4518e-6,995.83}, {450000,1.184e-12,6.4468e-7,998.22},
    {500000,5.215e-13,3.0236e-7,999.24}, {600000,1.137e-13,8.2130e-8,999.85},
    {800000,1.136e-14,1.7036e-8,1000}, {1000000,3.561e-15,7.5138e-9,1000}
};
} // namespace

Air atmosphere(double height,double densityScale) {
    if (height < high[0].h) {
        const double z = std::max(0.,height);
        const double h = earth*z/(z+earth);
        unsigned i=0;
        while (i+1 < lapse.size() && h >= base[i+1]) ++i;
        const auto [t,p] = layers[i].at(h-base[i],lapse[i]);
        return {densityScale*p/(gas*t),densityScale*p,t,std::sqrt(1.4*gas*t)};
    }
    for (unsigned i=1; i<std::size(high); ++i) if (height<=high[i].h) {
        const auto a = high[i-1], b = high[i];
        const double f = (height-a.h)/(b.h-a.h);
        const auto blend = [=](double lo,double hi){ return densityScale*lo*scalar::pow(hi/lo,f); };
        // No continuous-fluid sound speed or Mach value above this cutoff.
        return {blend(a.rho,b.rho),blend(a.pressure,b.pressure),
                a.temperature+f*(b.temperature-a.temperature),0};
    }
    return {};
}

} // namespace sitara
