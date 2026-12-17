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
            // If moving the old copy back fails too, it stays in the old folder and Recover brings it back later. The
            // first error is the one worth showing, so a second one is not allowed to replace it.
            if (hadSite)
            {
                try
                {
                    Directory.Move(old, site);
                }
                catch
                {
                }
            }

            throw;
        }
    }

    /// <summary>
    /// Brings back a copy left in the old folder when a swap failed halfway and put nothing back. Called before that
    /// folder is cleared and when the mod starts, so the player's copy is never deleted while the window has none.
    /// </summary>
    public static void Recover(string site, string old)
    {
        if (HasPages(site) || !HasPages(old)) return;

        if (Directory.Exists(site)) Directory.Delete(site, true);

        Directory.Move(old, site);
    }

    private static bool HasPages(string folder) => File.Exists(Path.Combine(folder, "index.html"));
}
