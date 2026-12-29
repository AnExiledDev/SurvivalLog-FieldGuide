using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Threading;
using FieldGuide.Core;

namespace FieldGuide.Adapters;

/// <summary>The copy the window reads: its version and the pieces it is made of.</summary>
internal sealed record InstalledCopy(string Version, IReadOnlyList<string> Files);

/// <summary>
/// The pieces of the offline copy on disk. A piece downloads into "name.bin" and may stay there half done, then is
/// unpacked to "name.zip". installed.txt says which pieces the copy in use is made of. It is replaced in one step after
/// every piece is in place, so a download that stops at any point leaves the copy the player had.
/// </summary>
internal sealed class PartsFolder
{
    private readonly string _folder;

    public PartsFolder(string folder) => _folder = folder;

    private string ListPath => Path.Combine(_folder, "installed.txt");

    public string PartialPath(SitePart part) => Path.Combine(_folder, part.File);

    public string ZipPath(string file) => Path.Combine(_folder, Path.ChangeExtension(file, ".zip"));

    public bool Has(SitePart part) => File.Exists(ZipPath(part.File));

    /// <summary>What is left to download of this list, with half-done pieces counted for the half they still need.</summary>
    public long MissingBytes(SiteParts site) => site.Parts.Where(p => !Has(p)).Sum(p => Math.Max(0, p.Bytes - PartialBytes(p)));

    public long PartialBytes(SitePart part)
    {
        var file = new FileInfo(PartialPath(part));

        return file.Exists ? file.Length : 0;
    }

    /// <summary>Turns a downloaded piece into the zip the window's server reads, and drops the download.</summary>
    public void Unpack(SitePart part)
    {
        var zip = ZipPath(part.File);
        var half = zip + ".new";

        using (var source = new BrotliStream(File.OpenRead(PartialPath(part)), CompressionMode.Decompress))
        using (var target = File.Create(half))
        {
            source.CopyTo(target);
            target.Flush(true);
        }

        MoveOver(half, zip);
        File.Delete(PartialPath(part));
    }

    /// <summary>The copy in use, or null when there is none or a piece of it is missing or has the wrong size.</summary>
    public InstalledCopy? Installed()
    {
        if (!File.Exists(ListPath)) return null;

        var lines = File.ReadAllLines(ListPath);
        var files = new List<string>();

        foreach (var line in lines.Skip(1))
        {
            var fields = line.Split('\t');
            var zip = new FileInfo(ZipPath(fields[0]));

            if (fields.Length != 2 || !zip.Exists) return null;

            if (zip.Length.ToString(CultureInfo.InvariantCulture) != fields[1])
            {
                // Gone, so the next download fetches it again.
                zip.Delete();

                return null;
            }

            files.Add(fields[0]);
        }

        return files.Count == 0 ? null : new InstalledCopy(lines[0], files);
    }

    public void Install(SiteParts site)
    {
        var lines = site.Parts.Select(p => p.File + "\t" + new FileInfo(ZipPath(p.File)).Length.ToString(CultureInfo.InvariantCulture));

        File.WriteAllLines(ListPath + ".new", lines.Prepend(site.Version));
        MoveOver(ListPath + ".new", ListPath);
    }

    /// <summary>Whether an earlier download stopped before it was finished and left pieces for the next one.</summary>
    public bool HasUnfinished() => Directory.Exists(_folder) && NotOf(Installed()?.Files ?? Array.Empty<string>()).Any();

    /// <summary>Deletes every piece, whole or half done, that is not one of these. A file another program holds open stays for next time.</summary>
    public void KeepOnly(IEnumerable<string> files)
    {
        foreach (var path in NotOf(files))
        {
            try
            {
                File.Delete(path);
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                // It only takes up space.
            }
        }
    }

    public void Create() => Directory.CreateDirectory(_folder);

    private List<string> NotOf(IEnumerable<string> files)
    {
        var keep = files.SelectMany(f => new[] { f, Path.GetFileName(ZipPath(f)) }).Append(Path.GetFileName(ListPath)).ToHashSet(StringComparer.OrdinalIgnoreCase);

        return Directory.GetFiles(_folder).Where(p => !keep.Contains(Path.GetFileName(p))).ToList();
    }

    /// <summary>A virus scanner can hold a new file for a moment, and Windows refuses the move until it lets go.</summary>
    private static void MoveOver(string from, string to)
    {
        for (var tries = 1; ; tries++)
        {
            try
            {
                File.Move(from, to, true);

                return;
            }
            catch (Exception ex) when (tries < 10 && ex is IOException or UnauthorizedAccessException)
            {
                Thread.Sleep(200);
            }
        }
    }
}
