#pragma once
#include "session.hpp"
#include <array>

namespace sitara {
// Small, non-owning view of the live rehearsal. Both clients format the
// values and issue ordinary commands, which Live::apply rechecks at use.
struct DeskOption {
    const char* label;
    unsigned action;
    double value;
    bool enabled,confirm;
    double minimum,maximum,increment;
};
struct DeskReading {
    const char* label;
    double value;
    const char* unit;
    int decimals;
    bool valid;
};
struct ReturnDesk {
    const char* title{};
    const char* note{};
    std::array<DeskOption,10> options{};
    std::array<DeskReading,6> meters{};
    unsigned count{},readings{};
    bool caution{};
    void show(const char* label,double value,const char* unit,int digits=0,bool valid=true) {
        meters.at(readings++)={label,value,unit,digits,valid};
    }
    void order(const char* label,unsigned action,double value,bool enabled=true,bool confirm=false) {
        options.at(count++)={label,action,value,enabled,confirm,0,0,0};
    }
    void dial(const char* label,unsigned action,double value,double low,double high,double step,bool enabled) {
        options.at(count++)={label,action,value,enabled,false,low,high,step};
    }
    void describe(const char* heading,const char* hint,bool warning=false) {
        title=heading;
        note=hint;
        caution=warning;
    }
    void recovery(const Live& live);
    void landing(const Live& live);
    void embark(const Live& live);
    ReturnDesk(const Live& live,const Readings& readings);
};
} // namespace sitara
