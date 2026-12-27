#include "loader.hpp"
#include <bit>
#include <charconv>

using namespace sitara;
namespace {
constexpr std::string_view tag="SITARA-1 ";
constexpr std::size_t maxBytes=16*1024*1024;
// CRC detects accidental truncation/corruption. Saves have no trust privileges.
std::uint32_t crc(std::string_view bytes) {
    std::uint32_t x=~0u;
    for (unsigned char c:bytes) {
        x^=c;
        for (int i=0;i<8;i++) x=(x>>1)^((x&1)?0xedb88320u:0u);
    }
    return ~x;
}
struct Reader {
    std::string_view text;
    template<class T> bool pop(T& v) {
        const char* last=text.data()+text.size();
        const auto result=std::from_chars(text.data(),last,v);
        if (result.ec!=std::errc{} || result.ptr==last || *result.ptr!=' ') return false;
        text.remove_prefix(result.ptr-text.data()+1);
        return true;
    }
    bool skip(std::string_view prefix) {
        if (!text.starts_with(prefix)) return false;
        text.remove_prefix(prefix.size());
        return true;
    }
};
}

std::string si_session::save(Tick tick,std::size_t count) const {
    if(count>log.size() || tick<0 || tick>state.flight.tick) return {};
    std::string out(tag);
    out+=data::checksum;
    out+=" ";
    auto put=[&](auto n){out+=std::to_string(n);out+=' ';};
    put(state.flight.seed);
    put(run);
    put(branch);
    put(tick);
    put(count);
    for (std::size_t i=0;i<count;++i) {
        const auto& c=log[i];
        put(c.issued); put(c.at); put(c.sequence); put(c.actor);
        put(c.target); put(c.action); put(std::bit_cast<std::uint64_t>(c.value));
    }
    const auto checksum=crc(out);
    out+='#';
    out+=std::to_string(checksum);
    return out;
}
int si_loader::decode(std::string_view bytes) {
    if (bytes.size()>maxBytes) return SI_DAMAGED;
    const auto divider=bytes.rfind('#');
    if (divider==bytes.npos || divider+1==bytes.size()) return SI_DAMAGED;
    std::uint32_t sum;
    const char* last=bytes.data()+bytes.size();
    auto result=std::from_chars(bytes.data()+divider+1,last,sum);
    Reader rd{bytes.substr(0,divider)};
    if (result.ec!=std::errc{} || result.ptr!=last || sum!=crc(rd.text)) return SI_DAMAGED;
    if (!rd.skip(tag) || !rd.skip(data::checksum) || !rd.skip(" ")) return SI_INCOMPATIBLE;
    std::uint32_t seed,runId,branchId,count;
    if (!rd.pop(seed) || !rd.pop(runId) || !rd.pop(branchId) || !rd.pop(target) ||
        !rd.pop(count) || !seed || !runId || !branchId || count>maxCommands ||
        target<0 || target>maxTick) return SI_DAMAGED;
    candidate=std::make_unique<si_session>(seed,runId,branchId);
    commands.reserve(count);
    for (std::uint32_t i=0;i<count;i++) {
        Command c;
        std::uint64_t bits;
        if (!rd.pop(c.issued) || !rd.pop(c.at) || !rd.pop(c.sequence) || !rd.pop(c.actor) ||
            !rd.pop(c.target) || !rd.pop(c.action) || !rd.pop(bits) || c.issued>target ||
            c.issued<0) return SI_DAMAGED;
        c.value=std::bit_cast<double>(bits);
        if (!commands.empty() && c.issued<commands.back().issued) return SI_DAMAGED;
        commands.push_back(c);
    }
    return rd.text.empty()?SI_OK:SI_DAMAGED;
}
