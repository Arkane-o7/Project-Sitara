#pragma once
#include "sitara/yard.hpp"
#include <array>

namespace sitara {
// Virtual lenses on the moving deck axes, with vertical angles in degrees.
// Shot selection is local. These positions are derived from the current
// state even when a replay moves backward or jumps between segments.
struct YardView {
    const char* label;
    Vec3 eye,aim;
    double vertical;
};
inline std::array<YardView,3> groundViews(const Yard& y) {
    using enum Job;
    const double floor=-data::pedestal_height-y.jack();
    const double retreat=y.retreat;
    // G34 P10 fit over the track. See tools/carrier_survey.py. The source
    // is portrait. Give the playable side view a wider vertical margin.
    const YardView side{"Trackside",{-8.596,-94.301,floor+1.568},{0,0,20.5},40.8};
    // The stationary feet at x = ±9 hide a side dolly during withdrawal.
    // Follow the leading end of the truck from beyond the outermost post.
    // During transport, look along the outer wheel faces from inside the
    // gap between the pedestal feet. The aft post hid the first two hubs.
    const YardView truck=y.job==Withdraw?
        YardView{"Bogie",{-14.-retreat,-10.2,floor+1.1},{-9.4-retreat,-7.,floor+1.2},49}:
        YardView{"Bogie",{-6.65,-9.66,floor+.96},{-6.05,-7,floor+1.2},67};
    const YardView deck{"Pedestal",{-19,-12,floor+8.6},{-3,0,-1.8},46};
    // Look back toward the doors through the open working corridor.
    // The old gallery position was behind a west guide at every height.
    const YardView hall{"High bay",{30.,15.,27.},{0.,0.,25.},92};
    const YardView line{"Service arm",{-23.5,2.2,25.},{.42,7.45,30.6},64};
    const YardView power{"Ground leads",{-9.35,6.28,3.68},{-3.92,2.56,.67},40};
    const YardView stand{"Pad",{-66.,-62.,31.},{0.,3.,24.},45};
    if (y.segment()==1) {
        // Extrema from both current vehicle exports, in metres. Target the
        // incoming component even while its mass is still on the crane.
        constexpr double low[]{0.,0.,1.25,21.47,34.,34.44};
        constexpr double high[]{0.,25.75,23.51,34.44,39.70,53.};
        const double dz=y.suspended().z;
        const double foot=low[y.index()]+dz,head=high[y.index()]+dz;
        const double x=y.job==Second?3.92:0.;
        const double z=.5*(foot+head);
        // A broad handling cover would occupy the optical centre when
        // sighting the top seam. Aim through the wall below the rim.
        const bool covered=y.job==Liquid || y.job==Upper;
        // On the core lift, keep the wide sightline above level two and
        // the interface lens inside its clear opening as the bells pass.
        const bool core=y.job==Liquid;
        const auto eye=core?Vec3{.55,-2.44,foot+1.8}:Vec3{x+1.35,-5.55,foot+3.2};
        return {{
            {"Integration",{-25.,13.65,z+(core?12.:8.)},{x,0,z+(core?8.6:-2.)},core?78.:72.},
            {"Interface",eye,{x,0,foot+(y.job==Upper?2.39:.75)},core?68.:54.},
            {"Upper end",{x-7.2,5.1,head+4.9},{x-(y.job==Second?.65:0.),0,head-(covered?2.05:.5)},covered?68.:58.}
        }};
    }
    if (y.job==Doors) return {{
        {"Gate",{-127.,-38.,19.},{-29.94,2.25,27.},55.},
        {"Door rail",{-54.,-13.,3.},{-29.94,-8.,7.},52.},hall
    }};
    if (y.job==Lift) return {deck,truck,hall};
    if (y.job==Outbound) return {{
        {"Backing out",{-96.,-12.,20.},{0,0,22.},41.},truck,
        {"Clearance",{-12.,-4.6,31.},{0.,0.,20.},74.}
    }};
    if (y.job==Points) return {{
        {"Junction",{-58.,-90.,66.},{28.,-7.375,floor},47.},truck,side
    }};
    if (y.job==Inbound) return {{side,truck,{"Approach",{-45.,-36.,50.},{0.,0.,17.},54.}}};
    if (y.job==Anchor) return {deck,truck,stand};
    if (y.job==Withdraw) return {{
        {"Withdrawal",{-34.-retreat,-36.,9.},{-7.-retreat,-7.,-5.2},44.},truck,
        {"Stand clear",{-43.,-77.,36.},{-.5*retreat,0.,8.},67.}
    }};
    if (y.job==Connect) return {line,power,stand};
    if (y.job==CoreFill) return {{
        {"Liquid core",{-14.,-24.,13.},{0.,0.,12.5},58.},line,stand
    }};
    if (y.job==Chill || y.job==Cryo) return {{
        {"Upper stage",{-11.31,4.2,33.8},{-.42,1.92,30.64},48.},line,stand
    }};
    return {stand,line,power};
}
} // namespace sitara
