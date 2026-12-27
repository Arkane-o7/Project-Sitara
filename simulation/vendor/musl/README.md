# Double precision for flight replay

A subset of [musl 1.2.6](https://musl.libc.org/releases/musl-1.2.6.tar.gz). [License](COPYRIGHT) and [notices for the build](notices.txt) accompany the routines. The C files preserve the per-file license comments. This is a private math dependency of the static simulation archive. The C++ interface is [scalar.hpp](../../include/sitara/scalar.hpp).

The original 24 C files and three table headers match the corresponding upstream files distributed with the Emscripten 7.0.5 toolchain here. The [offline importer](../../../tools/import_flight_math.py) checks the release archive digest, selects individual files, removes trailing whitespace, routes platform-specific includes through a private header and generates that header from musl's internal helpers. It replaces unused platform branches and long-double definitions with a symbol map, checks binary64, marks the force-evaluation destinations used and selects the same non-fused approximations everywhere. Keep C and C++ contraction disabled. Only the flight routines call these private symbols. The engine and operating system retain their own math libraries.

To reproduce from an existing copy of the source archive run `python3 tools/import_flight_math.py path/to/musl-1.2.6.tar.gz`. A normal build uses the included sources offline. Desktop assets carry `FlightData/flight-math.txt` and the browser includes the notices in `wasm-notices.txt`.

Check [the scalar tests](../../tests/flight_math.cpp) and [replay equivalence](../../../documentation/m2-flight-agreement.md) after any change. The initial platform pair is Apple arm64 with Clang and WebAssembly with Emscripten. Windows remains untested.
