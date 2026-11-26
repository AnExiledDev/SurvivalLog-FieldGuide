using ExiledToolkit.Game;
using GameCore.HotUpdate.Battle.Show;

namespace FieldGuide.Adapters;

/// <summary>
/// A key typed into one of the game's text boxes (the item search) is text, not the lookup key. Exiled's Toolkit only
/// knows about its own text boxes, so this reads the game's flag. Static because a Harmony patch has nowhere else to look.
/// </summary>
internal static class GameKeys
{
    public static void Apply(PatchKit patches) =>
        patches.Patch(typeof(GameKeys), typeof(HotKeyManager), "Update", postfix: nameof(NoteGameTyping), done: "the lookup key waits while you type in the game's text boxes", consequence: "typing the lookup key in the game's item search may also open a lookup");

    /// <summary>The game is taking typed text in one of its menus, such as the item search.</summary>
    public static bool IsGameTyping { get; private set; }

    /// <summary>A postfix, so it runs on every frame. It only reads a field and calls nothing.</summary>
    private static void NoteGameTyping(HotKeyManager __instance) => IsGameTyping = __instance != null && __instance._isTextInputActive;
}
