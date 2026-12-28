#pragma once
#include "session.hpp"
#include "desk.hpp"

namespace sitara {
struct ReturnDesk : Desk {
    void recovery(const Live& live);
    void landing(const Live& live);
    void embark(const Live& live);
    ReturnDesk(const Live& live,const Readings& readings);
};
} // namespace sitara
