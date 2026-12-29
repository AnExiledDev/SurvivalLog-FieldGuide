using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;

namespace FieldGuide.Core;

/// <summary>One piece of the offline copy: its file on the site, how many bytes it is to download, and its SHA-256.</summary>
public sealed record SitePart(string File, long Bytes, string Sha256);

/// <summary>
/// The site's offline/parts.json: the pieces the current copy is made of. A piece's file name comes from its content,
/// so a piece we already have under the same name never needs downloading again.
/// </summary>
public sealed record SiteParts(string Version, IReadOnlyList<SitePart> Parts)
{
    private static readonly Regex FormatField = new("\"format\"\\s*:\\s*1\\b");
    private static readonly Regex VersionField = new("\"version\"\\s*:\\s*\"([^\"]+)\"");
    private static readonly Regex PartObject = new("\\{[^{}]*\\}");

    // The name becomes a file name on the player's disk, so nothing but this exact shape is taken.
    private static readonly Regex FileField = new("\"file\"\\s*:\\s*\"([0-9a-f]{16}-[0-9a-f]{16}\\.bin)\"");
    private static readonly Regex BytesField = new("\"bytes\"\\s*:\\s*(\\d+)");
    private static readonly Regex ShaField = new("\"sha256\"\\s*:\\s*\"([0-9a-f]{64})\"");

    /// <summary>Null when any of it cannot be read: a copy with a piece missing is worse than no new copy.</summary>
    public static SiteParts? Parse(string? json)
    {
        var start = json?.IndexOf("\"parts\"", StringComparison.Ordinal) ?? -1;

        if (json == null || start < 0) return null;

        var version = VersionField.Match(json, 0, start);

        if (!version.Success || !FormatField.Match(json, 0, start).Success) return null;

        var parts = new List<SitePart>();

        foreach (Match item in PartObject.Matches(json, start))
        {
            var file = FileField.Match(item.Value);
            var sha = ShaField.Match(item.Value);
            var bytes = BytesField.Match(item.Value);

            if (!file.Success || !sha.Success || !bytes.Success) return null;
            if (!long.TryParse(bytes.Groups[1].Value, NumberStyles.None, CultureInfo.InvariantCulture, out var size) || size == 0) return null;

            parts.Add(new SitePart(file.Groups[1].Value, size, sha.Groups[1].Value));
        }

        return parts.Count == 0 ? null : new SiteParts(version.Groups[1].Value, parts);
    }

    /// <summary>Whether a copy made of these files is this one. The version is a date too, so it can change when nothing else did.</summary>
    public bool IsMadeOf(IReadOnlyCollection<string> files) => Parts.Select(p => p.File).ToHashSet().SetEquals(files);
}
