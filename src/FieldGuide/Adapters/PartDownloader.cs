using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using FieldGuide.Core;

namespace FieldGuide.Adapters;

/// <summary>
/// Downloads the missing pieces of the offline copy, a few at a time. A connection that drops or goes quiet is picked up
/// where it stopped, for as long as each try brings something. What was downloaded stays on disk, so a download that
/// failed, or that the player ended by closing the game, carries on next time.
/// </summary>
internal sealed class PartDownloader
{
    private const int AtOnce = 4;
    private const int TriesWithNothing = 6;
    private const int BadCopies = 3;

    private readonly HttpClient _http;
    private readonly string _address;
    private readonly PartsFolder _folder;
    private readonly Action<string> _log;

    /// <summary>How long a connection may bring nothing before it is dropped and asked for again.</summary>
    public TimeSpan QuietLimit { get; init; } = TimeSpan.FromSeconds(20);

    /// <summary>The wait before trying again, by how many tries in a row brought nothing.</summary>
    public Func<int, TimeSpan> Wait { get; init; } = tries => TimeSpan.FromSeconds(Math.Min(15, 1 << (tries - 1)));

    /// <param name="address">Where the pieces are: the site's "/offline/parts/".</param>
    public PartDownloader(HttpClient http, string address, PartsFolder folder, Action<string> log)
    {
        _http = http;
        _address = address;
        _folder = folder;
        _log = log;
    }

    /// <summary>Returns once every piece is downloaded, checked and unpacked. Progress hears bytes done and bytes in all.</summary>
    public async Task Fetch(SiteParts site, Action<long, long> progress)
    {
        var missing = site.Parts.Where(p => !_folder.Has(p)).ToList();
        var total = missing.Sum(p => p.Bytes);
        var done = missing.Sum(_folder.PartialBytes);

        void Add(long bytes) => progress(Interlocked.Add(ref done, bytes), total);

        progress(done, total);
        await Parallel.ForEachAsync(missing, new ParallelOptions { MaxDegreeOfParallelism = AtOnce }, async (part, stop) =>
        {
            await FetchPart(part, Add, stop);
            _folder.Unpack(part);
        });
    }

    private async Task FetchPart(SitePart part, Action<long> add, CancellationToken stop)
    {
        var path = _folder.PartialPath(part);
        var failures = 0;
        var badCopies = 0;

        while (true)
        {
            var before = _folder.PartialBytes(part);

            try
            {
                if (before < part.Bytes) await FetchRest(part, badCopies, add, stop);
                if (_folder.PartialBytes(part) == part.Bytes && Sha256(path) == part.Sha256) return;

                // Whole but wrong. Start the piece over, at an address no cache on the way has an answer for.
                add(-_folder.PartialBytes(part));
                File.Delete(path);
                badCopies++;

                throw new InvalidDataException("the piece does not match its checksum");
            }
            catch (Exception ex) when (!stop.IsCancellationRequested && ex is HttpRequestException or IOException or InvalidDataException or OperationCanceledException)
            {
                failures = _folder.PartialBytes(part) > before ? 0 : failures + 1;

                if (failures >= TriesWithNothing || badCopies >= BadCopies) throw new IOException(part.File + ": " + ex.Message, ex);
                if (failures <= 1) _log("offline download: " + part.File + " stopped at " + _folder.PartialBytes(part) + " of " + part.Bytes + " bytes, trying again: " + ex.Message);

                if (failures > 0) await Task.Delay(Wait(failures), stop);
            }
        }
    }

    private async Task FetchRest(SitePart part, int badCopies, Action<long> add, CancellationToken stop)
    {
        using var quiet = CancellationTokenSource.CreateLinkedTokenSource(stop);

        quiet.CancelAfter(QuietLimit);

        var have = _folder.PartialBytes(part);
        using var request = new HttpRequestMessage(HttpMethod.Get, _address + part.File + (badCopies == 0 ? "" : "?again=" + badCopies));

        if (have > 0) request.Headers.Range = new RangeHeaderValue(have, null);

        using var response = await _http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, quiet.Token);

        response.EnsureSuccessStatusCode();

        var isRest = response.StatusCode == HttpStatusCode.PartialContent && response.Content.Headers.ContentRange?.From == have;

        if (have > 0 && !isRest) add(-have);

        await using var source = await response.Content.ReadAsStreamAsync(quiet.Token);
        await using var target = new FileStream(_folder.PartialPath(part), isRest ? FileMode.Append : FileMode.Create);
        var buffer = new byte[1 << 16];
        var left = part.Bytes - (isRest ? have : 0);
        int read;

        while ((read = await source.ReadAsync(buffer, quiet.Token)) > 0)
        {
            left -= read;

            if (left < 0) throw new InvalidDataException("the site sent more than the piece holds");

            await target.WriteAsync(buffer.AsMemory(0, read), stop);
            add(read);
            quiet.CancelAfter(QuietLimit);
        }

        if (left > 0) throw new IOException("the connection ended early");
    }

    private static string Sha256(string path)
    {
        using var stream = File.OpenRead(path);
        using var sha = SHA256.Create();

        return Convert.ToHexString(sha.ComputeHash(stream)).ToLowerInvariant();
    }
}
