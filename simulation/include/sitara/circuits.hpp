#pragma once

namespace sitara {

// Switched loads and caution flags are distinct. A reset silences a warning
// until its condition clears. It never changes the measured quantity.
enum Device : unsigned {
    ArrayDevice=1, OxygenDevice=2, ScrubDevice=4, CoolingDevice=8, RadioDevice=16,
    ScienceDevice=32, BusDevice=64, ReserveDevice=128
};
enum Caution : unsigned {
    BusOff=1, BatteryLow=2, LowOxygen=4, HighCO2=8, Pressure=16,
    Temperature=32, Humidity=64, OxygenReserve=128, WaterReserve=256, SorbentLow=512
};

} // namespace sitara
