namespace FieldGuide.Core;

/// <summary>
/// Everything the window's view is built from. The window's place stays the text the config holds, and it is parsed
/// only when the view is built again.
/// </summary>
public readonly record struct ViewInputs(string? SiteBase, bool IsChinese, string? Window, int TextSize, OfflineState State, string Hotkey);

/// <summary>
/// The setup call as it was last built. The session checks it four times a second, and it changes only with the
/// language, the settings or the offline copy, so the same text is handed back until one of them does.
/// </summary>
public sealed class ViewCall
{
    private ViewInputs? _inputs;
    private string _call = "";

    public string For(ViewInputs inputs)
    {
        if (inputs == _inputs) return _call;

        _inputs = inputs;

        return _call = "setup(" + GuideView.Json(inputs.SiteBase, inputs.IsChinese, WindowLayout.Parse(inputs.Window), inputs.TextSize, inputs.State, inputs.Hotkey) + ")";
    }
}
