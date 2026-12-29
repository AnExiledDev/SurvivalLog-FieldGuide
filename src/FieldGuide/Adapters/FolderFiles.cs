using System;
using System.IO;
using FieldGuide.Core;

namespace FieldGuide.Adapters;

/// <summary>A copy downloaded by Field Guide 0.4.0 or older: a folder with every file in it. Used until the next download replaces it.</summary>
internal sealed class FolderFiles : ISiteFiles
{
    private readonly string _root;

    public FolderFiles(string root) => _root = Path.GetFullPath(root);

    public bool Has(string path)
    {
        var full = FullPath(path);

        return full.StartsWith(_root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) && File.Exists(full);
    }

    public byte[] Read(string path) => File.ReadAllBytes(FullPath(path));

    private string FullPath(string path) => Path.GetFullPath(Path.Combine(_root, path));
}
