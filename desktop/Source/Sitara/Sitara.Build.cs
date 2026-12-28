using UnrealBuildTool;
using System.IO;
using System.Security.Cryptography;

public class Sitara : ModuleRules
{
    public Sitara(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new [] { "Core", "CoreUObject", "Engine", "InputCore", "AudioMixer" });
        PrivateDependencyModuleNames.AddRange(new [] { "Json", "ProceduralMeshComponent", "SlateCore", "Slate", "ApplicationCore", "RenderCore", "Renderer", "RHI",
            "MeshDescription", "StaticMeshDescription", "MeshConversion" });

        string Root = Path.GetFullPath(Path.Combine(ModuleDirectory, "..", "..", ".."));
        string Native = Path.Combine(Root, "build", "native");
        string Library = Target.Platform == UnrealTargetPlatform.Win64 ?
            Path.Combine(Native, "Release", "sitara.lib") : Path.Combine(Native, "libsitara.a");
        if (!File.Exists(Library))
            throw new BuildException("Build the SITARA native Release library with CMake before building Unreal.");
        PrivateIncludePaths.Add(Path.Combine(Root, "simulation", "include"));
        PrivateIncludePaths.Add(Path.Combine(Native, "generated"));
        PublicAdditionalLibraries.Add(Library);
        ExternalDependencies.Add(Library);
        // Invalidating a UBT makefile alone can leave the game linked to an
        // earlier static archive. Include its content in the compile actions.
        string Digest = System.Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(Library))).ToLowerInvariant();
        PrivateDefinitions.Add("SITARA_CORE_DIGEST=\"" + Digest + "\"");
        string Packs = Path.Combine(Root, "desktop", "Content", "FlightData");
        if (Directory.Exists(Packs))
            foreach (string FilePath in Directory.GetFiles(Packs))
                RuntimeDependencies.Add(FilePath, StagedFileType.UFS);
    }
}
