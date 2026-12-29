namespace FieldGuide.Core;

/// <summary>The files of a downloaded copy, by their path on the site ("en/items/rope/index.html").</summary>
public interface ISiteFiles
{
    bool Has(string path);

    byte[] Read(string path);
}
