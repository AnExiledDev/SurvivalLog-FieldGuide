using FieldGuide.Adapters;
using Xunit;

namespace FieldGuide.Tests;

public sealed class SiteSwapTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "FieldGuideSwap-" + Guid.NewGuid().ToString("N"));

    public SiteSwapTests() => Directory.CreateDirectory(_root);

    private string Site => Path.Combine(_root, "site");

    private string Fresh => Path.Combine(_root, "site-new");

    private string Old => Path.Combine(_root, "site-old");

    public void Dispose() => Directory.Delete(_root, true);

    [Fact]
    public void A_downloaded_copy_takes_the_place_of_the_one_in_use()
    {
        Page(Site, "old");
        Page(Fresh, "new");

        SiteSwap.Replace(Site, Fresh, Old);

        Assert.Equal("new", Read(Site));
        Assert.False(Directory.Exists(Fresh));
    }

    /// <summary>A new copy that could not move in used to leave no site folder at all, which lost the copy the player had.</summary>
    [Fact]
    public void A_copy_that_cannot_move_in_puts_the_old_one_back()
    {
        Page(Site, "old");

        Assert.ThrowsAny<IOException>(() => SiteSwap.Replace(Site, Fresh, Old));
        Assert.Equal("old", Read(Site));
        Assert.False(Directory.Exists(Old));
    }

    [Fact]
    public void A_first_download_moves_in_with_nothing_to_set_aside()
    {
        Page(Fresh, "new");

        SiteSwap.Replace(Site, Fresh, Old);

        Assert.Equal("new", Read(Site));
        Assert.False(Directory.Exists(Old));
    }

    /// <summary>
    /// When putting the old copy back also failed, it was left in the old folder, and the next download deleted it. The
    /// player lost a copy that was still on disk.
    /// </summary>
    [Fact]
    public void A_copy_left_in_the_old_folder_comes_back()
    {
        Page(Old, "old");

        SiteSwap.Recover(Site, Old);

        Assert.Equal("old", Read(Site));
        Assert.False(Directory.Exists(Old));
    }

    [Fact]
    public void A_copy_left_in_the_old_folder_replaces_a_site_folder_with_no_pages()
    {
        Directory.CreateDirectory(Site);
        Page(Old, "old");

        SiteSwap.Recover(Site, Old);

        Assert.Equal("old", Read(Site));
    }

    [Fact]
    public void The_copy_in_use_is_never_replaced_by_the_old_folder()
    {
        Page(Site, "current");
        Page(Old, "old");

        SiteSwap.Recover(Site, Old);

        Assert.Equal("current", Read(Site));
        Assert.Equal("old", Read(Old));
    }

    private static void Page(string folder, string text)
    {
        Directory.CreateDirectory(folder);
        File.WriteAllText(Path.Combine(folder, "index.html"), text);
    }

    private static string Read(string folder) => File.ReadAllText(Path.Combine(folder, "index.html"));
}
