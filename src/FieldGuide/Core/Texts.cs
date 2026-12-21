using System.Collections.Generic;
using System.Linq;
using ExiledToolkit.Kit;
using ExiledToolkit.Web;

namespace FieldGuide.Core;

/// <summary>
/// Every word the window, the HUD button and the phone app show, in the game's two languages. A community translation
/// pack's line wins over both.
/// </summary>
public static class Texts
{
    private static readonly Dictionary<string, Phrase> Words = new()
    {
        ["title"] = new("Field Guide", "野外指南"),
        ["tip"] = new("The Survival Log Database. Hover an item, a map location or a Codex entry and press {0} to look it up", "生存日志数据库。悬停在物品、地图地点或图鉴条目上按 {0} 即可查看"),
        ["tipNoKey"] = new("The Survival Log Database", "生存日志数据库"),
        ["home"] = new("Home", "首页"),
        ["close"] = new("Close", "关闭"),
        ["smaller"] = new("Smaller text", "缩小文字"),
        ["bigger"] = new("Larger text", "放大文字"),
        ["online"] = new("Online", "在线"),
        ["offline"] = new("Offline copy", "离线版"),
        ["download"] = new("Download for offline ({0})", "下载离线版（{0}）"),
        ["downloadSize"] = new("Download for offline", "下载离线版"),
        ["downloading"] = new("Downloading {0}%", "下载中 {0}%"),
        ["update"] = new("Update offline copy ({0})", "更新离线版（{0}）"),
        ["failed"] = new("Download failed, try again", "下载失败，点击重试"),
        ["needCopy"] = new("Source is set to Offline and there is no offline copy yet. Download it here, or set Source to Auto to read the site online.", "来源设为 Offline，但还没有离线版。可在此下载，或把 Source 设为 Auto 在线浏览。"),
        ["back"] = new("Back", "返回"),
        ["minimize"] = new("Minimize", "最小化"),
        ["maximize"] = new("Maximize", "最大化"),
        ["restore"] = new("Restore", "还原"),
        ["expand"] = new("Open in the large window", "在大窗口中打开"),
    };

    /// <summary>Every word's English by key. The page keeps a copy to show until the plugin sends its words.</summary>
    public static IReadOnlyDictionary<string, string> English => Words.ToDictionary(pair => pair.Key, pair => pair.Value.En);

    public static string Get(string key, bool isChinese) => Words.TryGetValue(key, out var pair) ? pair.Pick(isChinese) : key;

    /// <summary>The words as a JavaScript object literal for the page script.</summary>
    public static string Json(bool isChinese) =>
        "{" + string.Join(",", Words.Select(pair => JsText.Literal(pair.Key) + ":" + JsText.Literal(pair.Value.Pick(isChinese)))) + "}";
}
