#pragma once
#include "mechanics.hpp"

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

struct HabitatInput {
    double met;             // start of interval, seconds since release
    Vec3 position;          // inertial metres
    Sun sun;
    Quaternion attitude;    // positive X is the illustrative array hinge
    bool service,deploy,ground;
};

double illumination(Vec3 position,Sun sun); // fraction of solar disk visible
double vapourPressure(double kelvin);        // saturation pressure, Pa
unsigned crewAsleep(double met);             // one bit per crew member

struct Habitat {
    // Usable energy in joules. Battery and regulator remain with their
    // respective modules after disconnection. No transfer at separation.
    double serviceJ{data::service_energy}, cabinJ{data::cabin_energy};
    double generated{}, external{}, used{}, curtailed{}, losses{};
    double availableW{}, supplyW{}, demandW{}, drawnW{}, batteryW{};
    double deployed{}, hinge{}, incidence{}, light{1.};
    // kg of gas, water, captured mass and cumulative consumption.
    double o2{}, co2{}, nitrogen{}, vapour{};
    double serviceO2{data::service_oxygen}, cabinO2{data::cabin_oxygen};
    double water{data::water_store};
    double breathed{}, exhaled{}, removed{}, drunk{}, produced{}, condensed{};
    double kelvin{}, heatJ{}, metabolicW{}, rejectedW{};
    unsigned switches{ArrayDevice|OxygenDevice|ScrubDevice|CoolingDevice|RadioDevice|BusDevice};
    unsigned warnings{}, acknowledged{}, asleep{};
    bool powered{true}, depleted{}, onService{true}, usingReserve{}, externalFeed{true};
    Habitat();
    bool enabled(Device d) const { return (switches&d)!=0; }
    bool radioLive() const { return enabled(RadioDevice) && powered; }
    void set(Device d,bool on);
    void acknowledge() { acknowledged=warnings; }
    double o2Bottles() const { return serviceO2+cabinO2; }
    double availableO2() const { return cabinO2+(onService?serviceO2:0.); }
    double charge() const { return usingReserve?cabinJ/data::cabin_energy:serviceJ/data::service_energy; }
    double totalPa() const;
    double o2Pa() const;
    double co2Pa() const;
    double humidity() const;
    double energyResidual() const;
    double massResidual() const;
    void advance(const HabitatInput& env,double dt);
private:
    void collect(const HabitatInput& env,double dt);
    void power(bool ground,double dt);
    void metabolic(double dt);
    void regulate(double dt);
    void caution();
};

} // namespace sitara
