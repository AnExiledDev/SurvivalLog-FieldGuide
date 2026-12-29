using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Text;
using FieldGuide.Core;

namespace FieldGuide.Adapters;

/// <summary>
/// Reads the site's files straight out of the downloaded pieces, so the copy is about a hundred files on disk and not
/// sixty thousand. The pieces are opened when the first page is asked for. A picture used at several addresses is kept
/// once; aliases.txt, in one of the pieces, says where the others find it.
/// </summary>
internal sealed class PartsFiles : ISiteFiles, IDisposable
{
    private const string AliasFile = "aliases.txt";

    private readonly IReadOnlyList<string> _zips;
    private readonly Action<string, Exception> _broken;
    private readonly object _gate = new();
    private readonly List<ZipArchive> _open = new();
    private Dictionary<string, ZipArchiveEntry>? _entries;
    private bool _isClosed;

    /// <param name="broken">Called once with the piece that cannot be opened, after every piece is closed again.</param>
    public PartsFiles(IReadOnlyList<string> zips, Action<string, Exception> broken)
    {
        _zips = zips;
        _broken = broken;
    }

    public bool Has(string path) => Entries().ContainsKey(path);

    public byte[] Read(string path)
    {
        var entry = Entries()[path];

        // Entries of one zip share its file position, so only one is read at a time. They are small.
        lock (_gate)
        {
            if (_isClosed) throw new ObjectDisposedException(nameof(PartsFiles));

            using var source = entry.Open();
            var bytes = new MemoryStream((int)entry.Length);

            source.CopyTo(bytes);

            return bytes.ToArray();
        }
    }

    public void Dispose()
    {
        lock (_gate)
        {
            _isClosed = true;
            Close();
        }
    }

    private Dictionary<string, ZipArchiveEntry> Entries()
    {
        lock (_gate)
        {
            if (_entries != null) return _entries;
            if (_isClosed) throw new ObjectDisposedException(nameof(PartsFiles));

            // The game's disk is not case sensitive and the copy used to be plain files, so neither is this.
            var entries = new Dictionary<string, ZipArchiveEntry>(StringComparer.OrdinalIgnoreCase);

            foreach (var zip in _zips)
            {
                try
                {
                    var archive = ZipFile.OpenRead(zip);

                    _open.Add(archive);

                    foreach (var entry in archive.Entries) entries[entry.FullName] = entry;
                }
                catch (Exception ex)
                {
                    Close();

                    // Any other error can be a file another program holds for a moment, so the next page tries again.
                    if (ex is InvalidDataException or FileNotFoundException)
                    {
                        _isClosed = true;
                        _broken(zip, ex);
                    }

                    throw;
                }
            }

            AddAliases(entries);

            return _entries = entries;
        }
    }

    private static void AddAliases(Dictionary<string, ZipArchiveEntry> entries)
    {
        if (!entries.TryGetValue(AliasFile, out var aliases)) return;

        using var reader = new StreamReader(aliases.Open(), Encoding.UTF8);

        while (reader.ReadLine() is { } line)
        {
            var fields = line.Split('\t');

            if (fields.Length == 2 && entries.TryGetValue(fields[1], out var target)) entries[fields[0]] = target;
        }
    }

    private void Close()
    {
        foreach (var archive in _open) archive.Dispose();

        _open.Clear();
    }
}
