using System.Text.RegularExpressions;
using ExiledToolkit.Kit;
using FieldGuide.Core;
using Xunit;

namespace FieldGuide.Tests;

// The translation in use is one for the whole game, so these tests run on their own.
[CollectionDefinition(nameof(TextsTests), DisableParallelization = true)]
public sealed class TextsCollection
{
}

[Collection(nameof(TextsTests))]
public sealed class TextsTests : IDisposable
{
    public void Dispose() => Translation.Use("en", null);

    [Fact]
    public void Every_line_has_both_languages_and_matching_slots()
    {
        var problems = TextsCheck.Problems(typeof(Texts));

        Assert.True(problems.Count == 0, string.Join("\n", problems));
    }

    [Fact]
    public void A_translation_pack_line_shows_in_the_window_and_in_the_page_words()
    {
        Translation.Use("fr-FR", new Dictionary<string, TranslatedText> { ["Restore"] = new("Restaurer") });

        Assert.Equal("Restaurer", Texts.Get("restore", false));
        Assert.Equal("Restaurer", Texts.Get("restore", true));
        Assert.Contains("\"restore\":\"Restaurer\"", Texts.Json(false));
    }

    [Fact]
    public void The_page_s_english_stand_in_matches_the_plugin_s_english()
    {
        using var stream = typeof(TextsTests).Assembly.GetManifestResourceStream("FieldGuide.page.js")!;
        var page = new StreamReader(stream).ReadToEnd();
        var block = Regex.Match(page, @"var ENGLISH = \{(.*?)\};", RegexOptions.Singleline);
        var pairs = Regex.Matches(block.Groups[1].Value, @"(\w+): '((?:[^'\\]|\\.)*)'");

        Assert.True(pairs.Count > 10, "found " + pairs.Count + " words in the page's ENGLISH");
        foreach (Match pair in pairs)
        {
            Assert.Equal(Texts.English[pair.Groups[1].Value], pair.Groups[2].Value);
        }
    }
}
