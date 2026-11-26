using System.IO;

namespace FieldGuide.Adapters;

/// <summary>
/// Puts a newly unpacked copy of the site where the window reads it. The copy in use moves aside first. If the new one
/// then cannot move in, the old one goes back, so a failed update still leaves the window the copy it had.
/// </summary>
internal static class SiteSwap
{
    public static void Replace(string site, string fresh, string old)
    {
        var hadSite = Directory.Exists(site);

        if (hadSite) Directory.Move(site, old);

        try
        {
            Directory.Move(fresh, site);
        }
        catch
        {
            if (hadSite) Directory.Move(old, site);

            throw;
        }
    }
}
