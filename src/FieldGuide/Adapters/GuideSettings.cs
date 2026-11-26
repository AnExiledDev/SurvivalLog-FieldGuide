using System;
using BepInEx.Configuration;
using FieldGuide.Core;
using UnityEngine;

namespace FieldGuide.Adapters;

/// <summary>The mod's config entries, read where they are used so a change made in game applies at once.</summary>
internal sealed class GuideSettings
{
    private readonly ConfigEntry<KeyCode> _hotkey;
    private readonly ConfigEntry<SiteSource> _source;
    private readonly ConfigEntry<string> _window;
    private readonly ConfigEntry<int> _textSize;
    private KeyCode? _namedKey;
    private string _hotkeyName = "";

    public GuideSettings(ConfigFile config)
    {
        _hotkey = config.Bind("Controls", "Hotkey", Enum.Parse<KeyCode>(Core.Hotkey.DefaultKey),
            "Opens the Field Guide page for what the pointer is over: an item in the backpack, on a trader's shelf or in a workbench, a place on the map, or a Survival Codex entry. Over anything else it opens and closes the window. It does nothing while the pointer is over the window or while you type in a text box. Set it to None to use only the HUD button.\n" +
            "打开指针所指之物的野外指南页面：背包、交易货架或工作台里的物品，地图上的地点，或生存图鉴里的条目。指向其他地方时打开或关闭窗口。指针在窗口上或在输入框里打字时不起作用。设为 None 则只用 HUD 按钮。");
        _source = config.Bind("Site", "Source", SiteSource.Auto,
            "Where pages come from. Auto uses the offline copy once it is downloaded and the website before that. Online always uses the website. Offline only uses the downloaded copy.\n" +
            "页面来源。Auto 在下载离线版后使用离线版，之前使用网站。Online 始终使用网站。Offline 只使用已下载的离线版。");
        _window = config.Bind("Window", "Layout", WindowLayout.Default.Format(),
            "Where the window sits and its size, as fractions of the screen: left, top, width, height. Saved when you move or resize the window.\n" +
            "窗口的位置和大小，以屏幕比例表示：左、上、宽、高。移动或调整窗口大小时自动保存。");
        _textSize = config.Bind("Window", "TextSize", Core.TextSize.Default,
            new ConfigDescription(
                "How big the site's text is in the window, in percent. The A- and A+ buttons on the title bar change it and save it here.\n" +
                "窗口中网站文字的大小（百分比）。标题栏的 A- 和 A+ 按钮会调整并保存此值。",
                new AcceptableValueRange<int>(Core.TextSize.Min, Core.TextSize.Max)));
    }

    public KeyCode Hotkey => _hotkey.Value;

    /// <summary>The key as the window's tip names it. It is read four times a second, so it is named again only when the setting changes.</summary>
    public string HotkeyName
    {
        get
        {
            var key = _hotkey.Value;

            if (key != _namedKey)
            {
                _hotkeyName = Core.Hotkey.Name(key.ToString());
                _namedKey = key;
            }

            return _hotkeyName;
        }
    }

    public SiteSource Source => _source.Value;

    /// <summary>The window's place as the config holds it, so a check can compare it without parsing it.</summary>
    public string LayoutText => _window.Value;

    public int TextSize => Core.TextSize.Clamp(_textSize.Value);

    public void SaveTextSize(int percent) => _textSize.Value = Core.TextSize.Clamp(percent);

    public void SaveLayout(WindowLayout layout) => _window.Value = layout.Format();
}
