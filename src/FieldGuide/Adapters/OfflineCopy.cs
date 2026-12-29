using System;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using FieldGuide.Core;

namespace FieldGuide.Adapters;

/// <summary>
/// The downloaded copy of the site, in BepInEx/FieldGuide/parts. Downloads run on a background task; the session reads
/// <see cref="State"/> each frame and the window's server reads <see cref="Files"/>. Only pieces that are new on the
/// site are downloaded, and the copy in use stays until all of them are here.
/// </summary>
internal sealed class OfflineCopy
{
    private readonly HttpClient _http;
    private readonly string _address;
    private readonly string _folder;
    private readonly PartsFolder _parts;
    private readonly Action<string> _log;
    private readonly object _gate = new();
    private OfflineState _state;
    private ISiteFiles? _files;
    private int _isDownloading;
    private int _hasCheckedSite;

    public OfflineCopy(string siteBase, string folder, string modVersion, Action<string> log)
    {
        _address = siteBase + "/offline/";
        // Limits are per read (PartDownloader), because a download on a slow connection can take any time at all.
        _http = new HttpClient(new SocketsHttpHandler { ConnectTimeout = TimeSpan.FromSeconds(15) }) { Timeout = Timeout.InfiniteTimeSpan };
        _http.DefaultRequestHeaders.UserAgent.ParseAdd("SurvivalLog-FieldGuide/" + modVersion);
        _folder = folder;
        _parts = new PartsFolder(Path.Combine(folder, "parts"));
        _log = log;
        _state = ReadDisk();
    }

    public OfflineState State
    {
        get
        {
            lock (_gate) return _state;
        }
    }

    /// <summary>The copy's files, or null when there is no copy.</summary>
    public ISiteFiles? Files
    {
        get
        {
            lock (_gate) return _files;
        }
    }

    /// <summary>Asks the site once per game start what a download would weigh and whether our copy is older.</summary>
    public void CheckSite()
    {
        if (Interlocked.Exchange(ref _hasCheckedSite, 1) == 1) return;

        var before = State;

        Task.Run(async () =>
        {
            try
            {
                var site = await FetchList("");
                var missing = _parts.MissingBytes(site);
                var isCurrent = _parts.Installed() is { } copy && site.IsMadeOf(copy.Files);

                lock (_gate)
                {
                    // A download that ran in the meantime knows better.
                    if (_state == before) _state = _state.WithSite(missing, isCurrent);
                }
            }
            catch (Exception ex)
            {
                _log("could not read the site's offline version, the download button shows no size: " + ex.Message);
            }
        });
    }

    public void Download()
    {
        if (Interlocked.Exchange(ref _isDownloading, 1) == 1) return;

        Set(new OfflineState.Downloading(0, 0, State.HasCopy));
        Task.Run(async () =>
        {
            try
            {
                var version = await DownloadAndInstall();

                _log("offline copy " + version + " installed");
            }
            catch (Exception ex)
            {
                Set(new OfflineState.Failed(ex.Message, Files != null));
                _log("offline download failed, what was downloaded is kept for the next try: " + ex);
            }
            finally
            {
                Interlocked.Exchange(ref _isDownloading, 0);
            }
        });
    }

    private OfflineState ReadDisk()
    {
        try
        {
            if (_parts.Installed() is { } copy)
            {
                _files = Open(copy);
                Task.Run(DeleteOlderCopy);

                return new OfflineState.Ready(copy.Version, 0);
            }

            // From Field Guide 0.4.0 or older. An update that failed there could leave the copy in site-old.
            var older = new[] { "site", "site-old" }.Select(name => Path.Combine(_folder, name)).FirstOrDefault(path => File.Exists(Path.Combine(path, "index.html")));

            if (older != null)
            {
                _files = new FolderFiles(older);

                return new OfflineState.Ready("", 0);
            }
        }
        catch (Exception ex)
        {
            _log("could not read the offline copy, treating it as missing: " + ex.Message);
        }

        return new OfflineState.Missing(0);
    }

    private PartsFiles Open(InstalledCopy copy) => new(copy.Files.Select(_parts.ZipPath).ToList(), (zip, ex) =>
    {
        _log("the offline copy has a damaged file and needs a new download, which only fetches that file: " + zip + ": " + ex.Message);

        // While a download runs it says itself how it ends.
        lock (_gate)
        {
            _files = null;
            _state = _state is OfflineState.Downloading going ? going with { KeptCopy = false } : new OfflineState.Missing(0);
        }

        try
        {
            File.Delete(zip);
        }
        catch (Exception deleteError)
        {
            _log("could not delete it: " + deleteError.Message);
        }
    });

    private void Set(OfflineState state)
    {
        lock (_gate) _state = state;
    }

    private async Task<SiteParts> FetchList(string query)
    {
        using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(60));
        var json = await _http.GetStringAsync(_address + "parts.json" + query, limit.Token);

        return SiteParts.Parse(json) ?? throw new InvalidDataException("the site's parts.json could not be read");
    }

    private async Task<string> DownloadAndInstall()
    {
        _parts.Create();

        // The site counts downloads by this address, and carrying on with an old one is not a new download.
        var site = await FetchList(_parts.HasUnfinished() ? "" : "?download=1");

        var inUse = _parts.Installed()?.Files ?? Array.Empty<string>();

        // Pieces of an older download that was never finished.
        _parts.KeepOnly(inUse.Concat(site.Parts.Select(p => p.File)));
        await new PartDownloader(_http, _address + "parts/", _parts, _log).Fetch(site, (done, total) =>
        {
            lock (_gate)
            {
                // Whole megabytes, because the window redraws whenever the state changes.
                if (_state is OfflineState.Downloading now) _state = now with { Done = done / 1_000_000 * 1_000_000, Total = total };
            }
        });
        _parts.Install(site);
        Use(new InstalledCopy(site.Version, site.Parts.Select(p => p.File).ToList()));

        return site.Version;
    }

    private void Use(InstalledCopy copy)
    {
        ISiteFiles? before;

        lock (_gate)
        {
            before = _files;
            _files = Open(copy);
            _state = new OfflineState.Ready(copy.Version, 0);
        }

        (before as IDisposable)?.Dispose();
        _parts.KeepOnly(copy.Files);
        DeleteOlderCopy();
    }

    /// <summary>What Field Guide 0.4.0 and older left: the copy as sixty thousand files, and a zip that never finished.</summary>
    private void DeleteOlderCopy()
    {
        try
        {
            foreach (var name in new[] { "site", "site-old", "site-new" }.Select(name => Path.Combine(_folder, name)).Where(Directory.Exists)) Directory.Delete(name, true);
            foreach (var name in new[] { "download.zip", "version.txt" }) File.Delete(Path.Combine(_folder, name));
        }
        catch (Exception ex)
        {
            _log("the older offline copy could not be removed yet, the next game start tries again: " + ex.Message);
        }
    }
}
