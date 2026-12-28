#pragma once
#include "RecoveryWatch.h"

namespace SitaraControl {
// The simulation supplies a spherical ship-centred range plot in metres.
// Use the same nesting order and explicit distances as the browser chart.
template<class Fill,class Stroke,class Label>
void DrawSeaChart(const FRecoveryWatch& Search,Fill& Rect,Stroke& Line,Label& Text,
                  FLinearColor White,FLinearColor Blue,FLinearColor Amber,FLinearColor Green) {
    const auto& Plot=Search.Chart;
    const auto Fix=SubReport(Plot,TEXT("fix")),Boat=SubReport(Plot,TEXT("boat")),Target=SubReport(Plot,TEXT("target"));
    const double Step=Plot->GetNumberField(TEXT("step"));
    const auto Scale=25./Step;
    const auto X=[&](const Report& V){return 120.+V->GetNumberField(TEXT("east"))*Scale;};
    const auto Y=[&](const Report& V){return 165.-V->GetNumberField(TEXT("north"))*Scale;};
    const auto Tone=Search.Held || Search.Predicted?Amber:Green;
    const auto Ring=[&](double U,double V,double R,FLinearColor Ink,double Width) {
        if (R<.5) return;
        const int32 N=R>20.?48:20;
        double LastX=U+R,LastY=V;
        for(int32 I=1;I<=N;++I) {
            const double Angle=UE_DOUBLE_TWO_PI*I/N;
            const double A=U+R*FMath::Cos(Angle),B=V+R*FMath::Sin(Angle);
            Line(LastX,LastY,A,B,Ink,Width);
            LastX=A;LastY=B;
        }
    };
    const auto Ship=[&](double U,double V,double R){
        Line(U-R,V-R,U+R,V-R,White,3.);
        Line(U+R,V-R,U+R,V+R,White,3.);
        Line(U+R,V+R,U-R,V+R,White,3.);
        Line(U-R,V+R,U-R,V-R,White,3.);
    };
    const auto Diamond=[&](double U,double V,double R){
        Line(U-R,V,U,V-R,Amber,3.);
        Line(U,V-R,U+R,V,Amber,3.);
        Line(U+R,V,U,V+R,Amber,3.);
        Line(U,V+R,U-R,V,Amber,3.);
    };
    const auto Cross=[&](double U,double V){
        Rect(U-6,V-2,12,4,Tone);
        Rect(U-2,V-6,4,12,Tone);
    };
    Rect(0,0,384,45,FLinearColor(.006,.041,.108));
    Text(16,23,TEXT("SEARCH  /  N UP"),28,White,false,211.);
    Text(369,23,Search.Source(),24,Tone,true,135.);
    Rect(8,53,224,224,FLinearColor(.003,.014,.035));
    for (int32 I=-4;I<=4;I++) {
        const auto Grid=I?FLinearColor(.016,.048,.091):FLinearColor(.095,.247,.391);
        Rect(119+I*25,55,2,220,Grid);
        Rect(10,164+I*25,220,2,Grid);
    }
    if (Fix && Search.Best) Ring(X(Fix),Y(Fix),Search.Best->GetNumberField(TEXT("uncertainty"))*Scale,Tone,2.);
    Ship(120,165,15.);
    if (Target) Diamond(X(Target),Y(Target),18.);
    if (Boat) Ring(X(Boat),Y(Boat),10.,Blue,4.);
    if (Fix) Cross(X(Fix),Y(Fix));
    Text(248,67,TEXT("GRID"),22,Blue);
    Text(248,91,Step>=1000.?FString::Printf(TEXT("%d km"),int32(Step*.001)):FString::Printf(TEXT("%d m"),int32(Step)),27,White,false,125.);
    Ship(256,123,7.);
    Text(276,123,TEXT("SHIP"),24,White);
    Cross(256,154);
    Text(276,154,TEXT("FIX"),24,Tone);
    if (Boat) {
        Ring(256,185,8.,Blue,3.);
        Text(276,185,TEXT("BOAT"),24,Blue);
    }
    if (Target) {
        Diamond(256,215,9.);
        Text(276,215,TEXT("FIXED"),24,Amber);
    }
    if (Plot->HasTypedField<EJson::Number>(TEXT("boatToFix"))) {
        Text(246,240,TEXT("BOAT TO FIX"),21,Blue,false,130.);
        Text(246,265,FString::Printf(TEXT("%.1f m"),Plot->GetNumberField(TEXT("boatToFix"))),26,White,false,130.);
    }
}
}
