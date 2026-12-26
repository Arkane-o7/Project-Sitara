using UnrealBuildTool;
using System.IO;

public class Sitara : ModuleRules
{
    public Sitara(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new [] { "Core", "CoreUObject", "Engine", "InputCore" });
        PrivateDependencyModuleNames.AddRange(new [] { "Json", "ProceduralMeshComponent", "SlateCore", "Slate", "ApplicationCore" });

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
        string Packs = Path.Combine(Root, "desktop", "Content", "FlightData");
        if (Directory.Exists(Packs))
            foreach (string FilePath in Directory.GetFiles(Packs))
                RuntimeDependencies.Add(FilePath, StagedFileType.UFS);
    }
}
