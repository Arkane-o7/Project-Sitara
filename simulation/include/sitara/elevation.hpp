#pragma once

namespace sitara {
// Estimated land height above the spherical datum. Degrees north and east.
// This is a candidate height. The coastline determines land or open sea.
double relief(double latitudeDeg,double longitudeDeg);
}
