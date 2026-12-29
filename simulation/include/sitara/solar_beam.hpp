#pragma once

#include <algorithm>
#include <array>
#include <cmath>

namespace sitara {

// RGB direct-beam transmission from a high observer. No changes to the
// simulation's Sun-centre eclipse flag. Altitude and radius in metres.
inline std::array<double,3> solarBeam(double radius,double altitude,double solarSine,double distanceAU) {
    std::array<double,3> result{};
    if (!(radius>0.) || !std::isfinite(radius) || !std::isfinite(altitude) ||
        !std::isfinite(solarSine) || !(distanceAU>.00466) || !std::isfinite(distanceAU)) return result;
    const double r=radius*.001,h=std::max(0.,altitude*.001),d=r+h;
    constexpr double piValue=3.141592653589793;
    // Same nominal photosphere and ephemeris as the habitat's geometric
    // sunlight fraction. This renderer also accounts for air extinction.
    const double angularRadius=std::asin(695700000./(149597870700.*distanceAU));
    const double elevation=std::asin(std::clamp(solarSine,-1.,1.));
    const double horizon=-std::acos(r/d);
    if (elevation+angularRadius<=horizon) return result;
    // Outside the visible atmosphere the shortest ray is already clear.
    if (h>=150. && elevation-angularRadius>=-std::acos((r+150.)/d)) return {1.,1.,1.};
    // Project a uniform disc onto the vertical diameter. The strip width
    // scales as sqrt(1-y²), the weight for Chebyshev quadrature of kind 2.
    struct Strip { double offset,weight; };
    static const auto strips=[]{
        std::array<Strip,32> a{};
        const auto count=double(a.size()+1);
        for (size_t i=0;i<a.size();++i) {
            const auto y=std::cos(piValue*(i+1)/count);
            a[i]={y,2.*(1.-y*y)/count};
        }
        return a;
    }();
    constexpr std::array<double,3> rayleigh{.005802,.013558,.033100}; // A15, km^-1.
    for (const auto& strip:strips) {
        const double angle=elevation+angularRadius*strip.offset;
        if (angle<=horizon) continue;
        const double sine=std::sin(angle);
        const auto column=[&](double height) {
            if (sine>=0.) {
                // Outgoing half-ray, no optically thick tangent behind it.
                return height*std::exp(-h/height)/
                    (.58*sine+std::sqrt(.1764*sine*sine+2.*height/(piValue*d)));
            }
            const double impact=d*std::cos(angle);
            // Near the tangent, altitude grows quadratically with distance.
            // Integrate the resulting Gaussian from the observer outwards.
            const double scale=std::sqrt(2.*impact*height);
            return std::exp((r-impact)/height)*scale*.886226925452758*
                std::erfc(d*sine/scale);
        };
        const double mol=column(8.),haze=.00444*column(1.2);
        for (size_t j=0;j<result.size();++j)
            result[j]+=strip.weight*std::exp(-rayleigh[j]*mol-haze);
    }
    return result;
}

} // namespace sitara
