using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using FieldGuide.Adapters;
using FieldGuide.Core;
using Xunit;

namespace FieldGuide.Tests;

/// <summary>The download against a real server on this machine that can cut the line, go quiet or send the wrong bytes.</summary>
public sealed class PartDownloadTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "FieldGuideParts-" + Guid.NewGuid().ToString("N"));
    private readonly PartServer _server = new();
    private readonly PartsFolder _folder;
    private readonly HttpClient _http = new() { Timeout = Timeout.InfiniteTimeSpan };

    public PartDownloadTests()
    {
        _folder = new PartsFolder(_root);
        _folder.Create();
    }

    public void Dispose()
    {
        _http.Dispose();
        _server.Dispose();
        Directory.Delete(_root, true);
    }

    [Fact]
    public async Task Downloaded_pieces_are_read_back_by_their_address_and_a_shared_picture_at_each_of_its_addresses()
    {
        var site = Site(
            _server.Add(("en/index.html", "home"), ("pic/a.webp", "picture")),
            _server.Add(("aliases.txt", "pic/b.webp\tpic/a.webp\n")));

        await Downloader().Fetch(site, (_, _) => { });
        _folder.Install(site);

        using var files = Files();

        Assert.Equal("home", Text(files, "en/index.html"));
        Assert.Equal("picture", Text(files, "pic/b.webp"));
        Assert.False(files.Has("en/missing.html"));
        Assert.Empty(Directory.GetFiles(_root, "*.bin"));
    }

    [Fact]
    public async Task A_cut_connection_carries_on_from_the_byte_it_stopped_at()
    {
        var part = _server.Add(("en/index.html", Noise(200_000)));

        _server.CutAfter = 60_000;

        var progress = new List<long>();

        await Downloader().Fetch(Site(part), (done, _) => progress.Add(done));

        // Every try after the first asks for the rest, and no byte is sent twice.
        Assert.Equal(0, _server.Starts[0]);
        Assert.All(_server.Starts.Skip(1), start => Assert.NotEqual(0, start));
        Assert.Equal(part.Bytes, _server.Sent);
        Assert.Equal(part.Bytes, progress[^1]);
        Assert.True(_folder.Has(part));
    }

    [Fact]
    public async Task A_connection_that_goes_quiet_is_dropped_and_picked_up_again()
    {
        var part = _server.Add(("en/index.html", Noise(200_000)));

        _server.QuietAfter = 60_000;

        await Downloader().Fetch(Site(part), (_, _) => { });

        Assert.True(_server.Starts.Count > 1);
        Assert.True(_folder.Has(part));
    }

    [Fact]
    public async Task A_download_that_gave_up_continues_on_the_next_try()
    {
        var part = _server.Add(("en/index.html", Noise(200_000)));

        _server.CutAfter = 60_000;
        _server.RefuseAfterRequests = 1;
        await Assert.ThrowsAsync<IOException>(() => Downloader().Fetch(Site(part), (_, _) => { }));

        var kept = _folder.PartialBytes(part);

        Assert.InRange(kept, 1, part.Bytes - 1);
        Assert.Equal(part.Bytes - kept, _folder.MissingBytes(Site(part)));

        _server.CutAfter = null;
        _server.RefuseAfterRequests = null;
        _server.Starts.Clear();
        await Downloader().Fetch(Site(part), (_, _) => { });

        Assert.Equal(kept, Assert.Single(_server.Starts));
    }

    [Fact]
    public async Task A_server_that_ignores_the_resume_starts_the_piece_over()
    {
        var part = _server.Add(("en/index.html", Noise(200_000)));

        _server.IgnoresRange = true;
        File.WriteAllBytes(_folder.PartialPath(part), new byte[50_000]);
        await Downloader().Fetch(Site(part), (_, _) => { });

        // One request is enough: the full answer replaces the half we had.
        Assert.Single(_server.Starts);
        Assert.True(_folder.Has(part));
    }

    [Fact]
    public async Task A_damaged_download_is_fetched_again_from_the_start()
    {
        var part = _server.Add(("en/index.html", Noise(200_000)));

        File.WriteAllBytes(_folder.PartialPath(part), new byte[50_000]);

        var last = 0L;

        await Downloader().Fetch(Site(part), (done, _) => last = done);

        Assert.Equal(new long[] { 50_000, 0 }, _server.Starts);
        Assert.Equal(part.Bytes, last);
        Assert.True(_folder.Has(part));
    }

    [Fact]
    public async Task A_piece_that_is_always_wrong_is_never_installed()
    {
        var real = _server.Add(("en/index.html", "home"));
        var wrong = real with { Sha256 = new string('0', 64) };

        await Assert.ThrowsAsync<IOException>(() => Downloader().Fetch(Site(wrong), (_, _) => { }));

        Assert.False(_folder.Has(wrong));
    }

    [Fact]
    public async Task An_update_downloads_only_the_new_pieces_and_removes_the_ones_no_longer_used()
    {
        var same = _server.Add(("top.html", "same"));
        var before = _server.Add(("en/index.html", "before"));
        var first = Site(same, before);

        await Downloader().Fetch(first, (_, _) => { });
        _folder.Install(first);

        var after = _server.Add(("en/index.html", "after"));
        var second = new SiteParts("v2", new[] { same, after });

        Assert.Equal(after.Bytes, _folder.MissingBytes(second));
        _server.Requests.Clear();
        await Downloader().Fetch(second, (_, _) => { });

        // Until the new copy is installed, the old one is whole.
        using (var files = Files()) Assert.Equal("before", Text(files, "en/index.html"));

        _folder.Install(second);
        _folder.KeepOnly(_folder.Installed()!.Files);

        using var updated = Files();

        Assert.Equal("after", Text(updated, "en/index.html"));
        Assert.Equal(after.File, Assert.Single(_server.Requests));
        Assert.False(_folder.Has(before));
    }

    [Fact]
    public async Task A_copy_with_a_cut_short_piece_is_not_used_and_that_piece_is_downloaded_again()
    {
        var site = Site(_server.Add(("a.html", "a")), _server.Add(("b.html", "b")));

        await Downloader().Fetch(site, (_, _) => { });
        _folder.Install(site);
        File.WriteAllBytes(_folder.ZipPath(site.Parts[1].File), new byte[3]);

        Assert.Null(_folder.Installed());
        Assert.Equal(site.Parts[1].Bytes, _folder.MissingBytes(site));
    }

    [Fact]
    public async Task A_piece_that_cannot_be_opened_is_named_and_lets_go_of_its_file()
    {
        var part = _server.Add(("a.html", "a"));
        var broken = new List<string>();

        await Downloader().Fetch(Site(part), (_, _) => { });

        var zip = _folder.ZipPath(part.File);

        File.WriteAllBytes(zip, new byte[new FileInfo(zip).Length]);

        var files = new PartsFiles(new[] { zip }, (path, _) => broken.Add(path));

        Assert.Throws<InvalidDataException>(() => files.Has("a.html"));
        Assert.Throws<ObjectDisposedException>(() => files.Has("a.html"));
        Assert.Equal(zip, Assert.Single(broken));
    }

    [Fact]
    public void A_copy_from_an_older_version_is_read_but_nothing_outside_it()
    {
        Directory.CreateDirectory(Path.Combine(_root, "site", "en"));
        File.WriteAllText(Path.Combine(_root, "site", "en", "index.html"), "old");
        File.WriteAllText(Path.Combine(_root, "secret.txt"), "no");

        var files = new FolderFiles(Path.Combine(_root, "site"));

        Assert.Equal("old", Text(files, "en/index.html"));
        Assert.False(files.Has("../secret.txt"));
    }

    [Fact]
    public async Task An_update_swaps_the_copy_the_window_reads_and_removes_the_old_one()
    {
        var game = Path.Combine(_root, "game");
        var parts = Path.Combine(game, "parts");

        Directory.CreateDirectory(Path.Combine(game, "site"));
        File.WriteAllText(Path.Combine(game, "site", "index.html"), "from 0.4.0");

        var copy = new OfflineCopy(_server.Base, game, "0.0.0", _ => { });

        Assert.Equal("from 0.4.0", Text(copy.Files!, "index.html"));

        var same = _server.Add(("top.html", "same"));
        var before = _server.Add(("index.html", "before"));

        _server.List = new SiteParts("v1", new[] { same, before });
        await Finish(copy);

        Assert.Equal(new OfflineState.Ready("v1", 0), copy.State);
        Assert.Equal("before", Text(copy.Files!, "index.html"));
        Assert.False(Directory.Exists(Path.Combine(game, "site")));

        var after = _server.Add(("index.html", "after"));

        _server.List = new SiteParts("v2", new[] { same, after });
        await Finish(copy);

        Assert.Equal("after", Text(copy.Files!, "index.html"));
        Assert.Equal("same", Text(copy.Files!, "top.html"));
        Assert.Equal(3, Directory.GetFiles(parts).Length);

        // And a new game start finds the same copy.
        Assert.Equal("after", Text(new OfflineCopy(_server.Base, game, "0.0.0", _ => { }).Files!, "index.html"));
    }

    [Fact]
    public async Task A_failed_update_keeps_the_copy_and_carrying_on_is_not_counted_as_another_download()
    {
        var copy = new OfflineCopy(_server.Base, Path.Combine(_root, "game"), "0.0.0", _ => { });

        _server.List = new SiteParts("v1", new[] { _server.Add(("index.html", "before")) });
        await Finish(copy);

        var good = _server.Add(("index.html", "after"));
        var wrong = _server.Add(("en.html", "x")) with { Sha256 = new string('0', 64) };

        _server.List = new SiteParts("v2", new[] { good, wrong });
        await Finish(copy);

        Assert.IsType<OfflineState.Failed>(copy.State);
        Assert.True(copy.State.HasCopy);
        Assert.Equal("before", Text(copy.Files!, "index.html"));

        _server.List = new SiteParts("v2", new[] { good });
        await Finish(copy);

        Assert.Equal("after", Text(copy.Files!, "index.html"));
        Assert.Equal(new[] { "parts.json?download=1", "parts.json?download=1", "parts.json" }, _server.Lists);
    }

    private static async Task Finish(OfflineCopy copy)
    {
        // The state is final a moment before the next press is allowed, so give it that moment.
        await Task.Delay(100);
        copy.Download();

        while (copy.State is OfflineState.Downloading) await Task.Delay(10);
    }

    private PartDownloader Downloader() => new(_http, _server.Address, _folder, _ => { })
    {
        QuietLimit = TimeSpan.FromMilliseconds(400),
        Wait = _ => TimeSpan.FromMilliseconds(5),
    };

    private PartsFiles Files() => new(_folder.Installed()!.Files.Select(_folder.ZipPath).ToList(), (path, ex) => throw new InvalidDataException(path, ex));

    private static SiteParts Site(params SitePart[] parts) => new("v1", parts);

    private static string Text(ISiteFiles files, string path) => Encoding.UTF8.GetString(files.Read(path));

    /// <summary>Text that does not compress away, so a piece is as big as the test needs.</summary>
    private static string Noise(int length)
    {
        var bytes = new byte[length / 2];

        new Random(1).NextBytes(bytes);

        return Convert.ToHexString(bytes);
    }

    private sealed class PartServer : IDisposable
    {
        private readonly TcpListener _listener = new(IPAddress.Loopback, 0);
        private readonly Dictionary<string, byte[]> _parts = new();
        private int _requests;

        public PartServer()
        {
            _listener.Start();
            _ = Accept();
        }

        public string Base => "http://127.0.0.1:" + ((IPEndPoint)_listener.LocalEndpoint).Port;

        public string Address => Base + "/offline/parts/";

        /// <summary>What parts.json says.</summary>
        public SiteParts? List { get; set; }

        public List<string> Lists { get; } = new();

        public int? CutAfter { get; set; }

        public int? QuietAfter { get; set; }

        public int? RefuseAfterRequests { get; set; }

        public bool IgnoresRange { get; set; }

        public List<long> Starts { get; } = new();

        public List<string> Requests { get; } = new();

        public long Sent { get; private set; }

        /// <summary>Packs files the way the site does: a zip with nothing compressed in it, then Brotli over the whole.</summary>
        public SitePart Add(params (string Path, string Text)[] files)
        {
            var zip = new MemoryStream();

            using (var archive = new ZipArchive(zip, ZipArchiveMode.Create, true))
            {
                foreach (var (path, text) in files)
                {
                    using var entry = archive.CreateEntry(path, CompressionLevel.NoCompression).Open();

                    entry.Write(Encoding.UTF8.GetBytes(text));
                }
            }

            var packed = new MemoryStream();

            using (var brotli = new BrotliStream(packed, CompressionLevel.Fastest, true)) brotli.Write(zip.ToArray());

            var bytes = packed.ToArray();
            var sha = Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
            var name = sha[^16..] + "-" + sha[..16] + ".bin";

            _parts[name] = bytes;

            return new SitePart(name, bytes.Length, sha);
        }

        public void Dispose() => _listener.Stop();

        private async Task Accept()
        {
            try
            {
                while (true) _ = Serve(await _listener.AcceptTcpClientAsync());
            }
            catch (Exception ex) when (ex is SocketException or ObjectDisposedException)
            {
                // The test is over.
            }
        }

        private async Task Serve(TcpClient client)
        {
            using var _ = client;
            var stream = client.GetStream();
            using var reader = new StreamReader(stream, Encoding.ASCII, false, 1024, true);
            var name = (await reader.ReadLineAsync())!.Split(' ')[1].Split('/')[^1];
            long start = 0;

            while (await reader.ReadLineAsync() is { Length: > 0 } header)
            {
                if (header.StartsWith("Range: bytes=", StringComparison.OrdinalIgnoreCase)) start = long.Parse(header["Range: bytes=".Length..].TrimEnd('-'));
            }

            if (name.StartsWith("parts.json", StringComparison.Ordinal))
            {
                Lists.Add(name);

                var parts = List!.Parts.Select(p => "{\"file\":\"" + p.File + "\",\"bytes\":" + p.Bytes + ",\"sha256\":\"" + p.Sha256 + "\"}");
                var json = "{\"format\":1,\"version\":\"" + List.Version + "\",\"parts\":[" + string.Join(",", parts) + "]}";

                await stream.WriteAsync(Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Length: " + json.Length + "\r\nConnection: close\r\n\r\n" + json));

                return;
            }

            name = name.Split('?')[0];

            if (Interlocked.Increment(ref _requests) > RefuseAfterRequests)
            {
                await stream.WriteAsync("HTTP/1.1 503 Busy\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"u8.ToArray());

                return;
            }

            var all = _parts[name];

            lock (Starts)
            {
                Starts.Add(start);
                Requests.Add(name);
            }

            var from = IgnoresRange ? 0 : (int)start;
            var status = from > 0 ? "206 Partial Content\r\nContent-Range: bytes " + from + "-" + (all.Length - 1) + "/" + all.Length : "200 OK";
            var count = Math.Min(all.Length - from, CutAfter ?? QuietAfter ?? int.MaxValue);

            await stream.WriteAsync(Encoding.ASCII.GetBytes("HTTP/1.1 " + status + "\r\nContent-Length: " + (all.Length - from) + "\r\nConnection: close\r\n\r\n"));
            await stream.WriteAsync(all.AsMemory(from, count));
            Sent += count;

            if (QuietAfter != null && from + count < all.Length) await Task.Delay(3000);
        }
    }
}
