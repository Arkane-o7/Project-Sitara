// Compile the planet Custom node against the installed DirectX shader
// compiler. This isolates shader math. It cannot validate a UE cook or Metal.
#include <dxcapi.h>
#include <fstream>
#include <iostream>
#include <iterator>
#include <string>

int main(int argc, char **argv) {
    if (argc != 2) return 2;
    std::ifstream file(argv[1]);
    if (!file) return 2;
    std::string body((std::istreambuf_iterator<char>(file)), {});
    std::string shader = R"(
#define Texture2DSampleLevel(t,s,coords,lod) t.SampleLevel(s,coords,lod)
Texture2D Albedo, AirMass, Detail, Region;
SamplerState AlbedoSampler, AirMassSampler, DetailSampler, RegionSampler;
cbuffer Planet { float3 Radial, Solar, Observer, Geo, Flow, Storm; };
float3 main(float3 ToEye:TEXCOORD0):SV_Target {
)" + body + "\n}\n";
    IDxcCompiler3 *compiler = nullptr;
    if (FAILED(DxcCreateInstance(CLSID_DxcCompiler, IID_PPV_ARGS(&compiler)))) return 2;
    DxcBuffer source{shader.data(), shader.size(), DXC_CP_UTF8};
    LPCWSTR flags[] = {L"-E", L"main", L"-T", L"ps_6_0", L"-HV", L"2021"};
    IDxcResult *result = nullptr;
    HRESULT status = compiler->Compile(&source, flags, 6, nullptr, IID_PPV_ARGS(&result));
    compiler->Release();
    if (FAILED(status)) return 2;
    IDxcBlobUtf8 *messages = nullptr;
    if (SUCCEEDED(result->GetOutput(DXC_OUT_ERRORS, IID_PPV_ARGS(&messages), nullptr)) && messages) {
        std::cerr << messages->GetStringPointer();
        messages->Release();
    }
    HRESULT compiled = E_FAIL;
    result->GetStatus(&compiled);
    IDxcBlob *code = nullptr;
    if (SUCCEEDED(compiled)) result->GetResult(&code);
    const auto bytes = code ? code->GetBufferSize() : 0;
    if (code) code->Release();
    result->Release();
    if (!bytes) return 1;
    std::cout << "Planet ps_6_0 compiled, " << bytes << " bytes\n";
}
