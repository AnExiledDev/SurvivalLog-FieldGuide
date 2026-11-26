using System;
using ExiledToolkit;
using ExiledToolkit.Game;
using ExiledToolkit.Web;
using FieldGuide.Core;
using UnityEngine;

namespace FieldGuide.Adapters;

/// <summary>
/// The frame loop: hears the page, keeps the window's click area and the keyboard in step with it, watches the hotkey,
/// and sends the page a fresh view when the language, the window's place or the offline copy changes.
/// </summary>
internal sealed class GuideSession
{
    private const double ViewCheckSeconds = 0.25;
    private const string DiagPrefix = PageCommand.Prefix + "diag|";
    private const string HotkeyHolder = "FieldGuide.window";

    private readonly WebPage _page;
    private readonly PageMailbox _mailbox;
    private readonly OfflineCopy _offline;
    private readonly LocalServer _server;
    private readonly GuideSettings _settings;
    private readonly Action<string> _log;
    private readonly ClickArea _area = new();
    private readonly WebKeyboard _keyboard = new();
    private readonly ViewCall _view = new();
    private readonly CodexItems _codex;
    private bool _hasSentCodex;
    private string? _sentView;
    private double _nextViewCheckAt;
    private double _dragHeardAt = double.NegativeInfinity;
    private bool _isPhoneOpen;
    private bool _isHoldingKeyboard;
    private readonly Func<bool> _isHotkeyDown;
    private static readonly Func<bool> IsTyping = () => Typing.IsActive;

    public GuideSession(WebPage page, PageMailbox mailbox, OfflineCopy offline, LocalServer server, GuideSettings settings, Action<string> log)
    {
        _page = page;
        _mailbox = mailbox;
        _offline = offline;
        _server = server;
        _settings = settings;
        _log = log;
        _isHotkeyDown = () => Input.GetKeyDown(_settings.Hotkey);
        _codex = new CodexItems(log);
    }

    public void Update()
    {
        var now = ExiledToolkit.Kit.Clock.Now;
        var isDragging = now - _dragHeardAt <= ClickArea.StaleSeconds;

        _page.KeepInstalled(now);

        while (_mailbox.TryTake(out var message)) Handle(PageCommand.Parse(message), now);

        InputGate.SetDragging(isDragging);
        InputGate.SetArea(_area.At(now));
        HoldKeyboard(InputGate.IsPointerOver || _isPhoneOpen || isDragging);

        if (!_isHoldingKeyboard && ExiledToolkit.Kit.Hotkey.Fires(_settings.Hotkey != KeyCode.None, _isHotkeyDown, IsTyping)) _page.Call("lookup()");

        SendViewIfChanged(now);
    }

    private void Handle(PageCommand command, double now)
    {
        switch (command)
        {
            case PageCommand.Ready:
                _sentView = null;
                _hasSentCodex = false;
                _page.ForgetWords();
                _isPhoneOpen = false;
                _log("page script ready");
                break;
            case PageCommand.NoScript:
                _isPhoneOpen = false;
                _page.Install();
                break;
            case PageCommand.Toggle:
                _page.Call("toggle()");
                break;
            case PageCommand.Shown shown:
                _area.Heard(shown.Area, now);
                _dragHeardAt = double.NegativeInfinity;
                _offline.CheckSite();
                break;
            case PageCommand.Dragging:
                _dragHeardAt = now;
                break;
            case PageCommand.Hidden:
                _area.Forget();
                _dragHeardAt = double.NegativeInfinity;
                break;
            case PageCommand.Moved moved:
                _settings.SaveLayout(moved.Layout);
                break;
            case PageCommand.TextSized sized:
                _settings.SaveTextSize(sized.Percent);
                break;
            case PageCommand.Download:
                _offline.Download();
                break;
            case PageCommand.Phone phone:
                _isPhoneOpen = phone.IsOpen;

                if (phone.IsOpen) _offline.CheckSite();

                break;
            case PageCommand.Unknown unknown when unknown.Text.StartsWith(DiagPrefix, StringComparison.Ordinal):
                _log("page: " + unknown.Text.Substring(DiagPrefix.Length));
                break;
            case PageCommand.Unknown unknown:
                _log("unknown page message: " + unknown.Text);
                break;
        }
    }

    /// <summary>The keyboard goes to the page, and the game's hotkeys stop, while the player could be typing in it.</summary>
    private void HoldKeyboard(bool wantsKeyboard)
    {
        if (wantsKeyboard == _isHoldingKeyboard) return;

        _isHoldingKeyboard = wantsKeyboard;

        if (wantsKeyboard) _keyboard.Claim();
        else _keyboard.Release();

        if (wantsKeyboard) HotkeyGate.Hold(HotkeyHolder);
        else HotkeyGate.Release(HotkeyHolder);
    }

    private void SendViewIfChanged(double now)
    {
        if (now < _nextViewCheckAt) return;

        _nextViewCheckAt = now + ViewCheckSeconds;
        SendCodexIfDue();

        var state = _offline.State;
        var call = _view.For(new ViewInputs(SiteBase(state), GameLanguage.IsChinese(), _settings.LayoutText, _settings.TextSize, state, _settings.HotkeyName));

        if (call == _sentView) return;
        if (_page.Call(call)) _sentView = call;
    }

    /// <summary>Once per page script, as soon as the game has loaded its tables.</summary>
    private void SendCodexIfDue()
    {
        if (_hasSentCodex) return;

        var json = _codex.Json();

        if (json != null && _page.Call($"codexItems({json})")) _hasSentCodex = true;
    }

    private string? SiteBase(OfflineState state)
    {
        var source = _settings.Source;

        if (state.HasCopy && source != SiteSource.Online) _server.Start();

        return Offline.BaseFor(source, state.HasCopy ? _server.Base : null, GuideView.OnlineBase);
    }
}
