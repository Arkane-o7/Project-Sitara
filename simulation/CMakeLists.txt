cmake_minimum_required(VERSION 3.22)
project(SitaraDynamics VERSION 0.1.0 LANGUAGES CXX)
include(CTest)

find_package(Python3 3.9 REQUIRED COMPONENTS Interpreter)
set(kit "${CMAKE_CURRENT_SOURCE_DIR}/..")
set(inputs "${kit}/missions/gaganyaan")
set(pack "${CMAKE_CURRENT_BINARY_DIR}/generated/sitara/data.hpp")
add_custom_command(OUTPUT "${pack}" VERBATIM
  COMMAND "${Python3_EXECUTABLE}" "${kit}/tools/scenario.py" "${inputs}" "${pack}"
  DEPENDS "${kit}/tools/scenario.py" "${kit}/research/sources.json"
    "${inputs}/reference.json" "${inputs}/vehicle.json" "${inputs}/propulsion.json"
    "${inputs}/mission.json" "${inputs}/environment.json")
add_library(sitara STATIC src/orbit.cpp src/mechanics.cpp src/air.cpp "${pack}")
target_include_directories(sitara PUBLIC include "${CMAKE_CURRENT_BINARY_DIR}/generated")
target_compile_features(sitara PUBLIC cxx_std_20)
set_target_properties(sitara PROPERTIES CXX_EXTENSIONS OFF)
if(MSVC)
  target_compile_options(sitara PRIVATE /W4 /fp:precise)
else()
  target_compile_options(sitara PRIVATE -Wall -Wextra -Wpedantic -ffp-contract=off)
endif()

add_executable(orbit app/orbit.cpp)
target_link_libraries(orbit PRIVATE sitara)
if(EMSCRIPTEN)
  target_link_options(orbit PRIVATE -sENVIRONMENT=node -sEXIT_RUNTIME)
endif()
if(BUILD_TESTING)
  add_test(NAME scenario COMMAND "${Python3_EXECUTABLE}" "${kit}/tests/scenario.py")
  add_executable(mechanics tests/mechanics.cpp)
  target_link_libraries(mechanics PRIVATE sitara)
  add_test(NAME mechanics COMMAND mechanics)
  add_test(NAME ideal-orbit COMMAND ${Python3_EXECUTABLE}
    ${CMAKE_CURRENT_SOURCE_DIR}/../tests/orbit.py $<TARGET_FILE:orbit>)
endif()

if(NOT EMSCRIPTEN)
  add_executable(clouds ../tools/clouds.cpp)
  target_link_libraries(clouds PRIVATE sitara)
endif()
