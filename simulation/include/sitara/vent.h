#pragma once

// One bit per solved 50 ms interval. Little end first, newest interval in
// bit 0 of word 0. 51.2 s covers both the 6.4 s mist and 8.5 km sound path.
enum { SI_VENT_WORDS=32 };
