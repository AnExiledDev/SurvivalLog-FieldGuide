using System;
using System.Globalization;

namespace FieldGuide.Core;

/// <summary>Which copy of the site the window shows. Auto uses the downloaded copy once there is one.</summary>
public enum SiteSource
{
    Auto,
    Online,
    Offline,
}

/// <summary>Where the offline copy stands. Exactly one of these at a time.</summary>
public abstract record OfflineState
{
    private OfflineState()
    {
    }

    /// <summary>No copy on disk. Bytes is what is left to download once the site has said it, 0 before.</summary>
    public sealed record Missing(long Bytes) : OfflineState;

    /// <summary>KeptCopy: an older copy is on disk and stays in use until the new one is in place.</summary>
    public sealed record Downloading(long Done, long Total, bool KeptCopy) : OfflineState;

    /// <summary>A copy is on disk. NewerBytes is what a newer one on the site would take to download, 0 when there is none.</summary>
    public sealed record Ready(string Version, long NewerBytes) : OfflineState;

    /// <summary>The last download failed; the copy before it, if any, is still in place.</summary>
    public sealed record Failed(string Reason, bool KeptCopy) : OfflineState;

    public bool HasCopy => this is Ready || this is Failed { KeptCopy: true } || this is Downloading { KeptCopy: true };

    /// <summary>
    /// After the site's list of pieces is read: a copy the site has changed since offers an update. That update can need
    /// no download at all (the pieces are here, or only some went away), and still has to be offered.
    /// </summary>
    public OfflineState WithSite(long missingBytes, bool isCurrent) => this switch
    {
        Missing => new Missing(Math.Max(1, missingBytes)),
        Ready ready => ready with { NewerBytes = isCurrent ? 0 : Math.Max(1, missingBytes) },
        _ => this,
    };
}

public static class Offline
{
    /// <summary>
    /// The address the window loads pages from: the local copy's server, or the live site. Null when the player chose
    /// Offline and there is no copy yet, so the window asks for the download instead of going online.
    /// </summary>
    public static string? BaseFor(SiteSource source, string? localBase, string onlineBase) => source switch
    {
        SiteSource.Online => onlineBase,
        SiteSource.Offline => localBase,
        _ => localBase ?? onlineBase,
    };

    /// <summary>"31 / 85 MB": how far the download is. "0 MB" until the site has said how big it is.</summary>
    public static string Progress(long done, long total) => total <= 0 ? "0 MB" : Math.Min(done, total) / 1_000_000 + " / " + Megabytes(total);

    /// <summary>"85 MB": what the download button says it will cost.</summary>
    public static string Megabytes(long bytes) => Math.Max(1, (long)Math.Round(bytes / 1_000_000.0)).ToString(CultureInfo.InvariantCulture) + " MB";

    /// <summary>The download as a whole percent, never 100 until it is done.</summary>
    public static int Percent(long done, long total) => total <= 0 ? 0 : (int)Math.Clamp(done * 100 / total, 0, 99);
}
