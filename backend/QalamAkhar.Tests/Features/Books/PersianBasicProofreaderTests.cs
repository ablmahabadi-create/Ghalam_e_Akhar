using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Features.Books.Proofreading;

namespace QalamAkhar.Tests.Features.Books;

/// <summary>
/// آزمون‌های موتور ویرایش پایهٔ فارسی: حروف عربی و قواعد نیم‌فاصله.
/// </summary>
[TestClass]
public sealed class PersianBasicProofreaderTests
{
    private static readonly PersianBasicProofreader Proofreader = new();

    [TestMethod]
    public void Proofread_ShouldNotGeneratePersianSuggestionsInBackend()
    {
        Assert.AreEqual(0, Proofreader.Proofread("ي ك می رود و کتاب ها را می خواند.").Count);
    }

    private static void AssertOffsetsValid(string text, IReadOnlyList<ProofreadSuggestionDraft> drafts)
    {
        foreach (var draft in drafts)
        {
            Assert.IsTrue(draft.StartOffset >= 0 && draft.EndOffset <= text.Length,
                $"بازهٔ پیشنهاد خارج از متن است: [{draft.StartOffset},{draft.EndOffset})");
            Assert.AreEqual(
                draft.OriginalText,
                text.Substring(draft.StartOffset, draft.EndOffset - draft.StartOffset),
                "متن اصلی پیشنهاد با بازهٔ آفست هم‌خوان نیست.");
        }
    }

    [TestMethod]
    [Ignore("Persian proofreading is handled by @nekofar/virastar in the frontend.")]
    public void Proofread_ShouldFlagArabicYehAndKaf()
    {
        var text = "اين كتاب نيز همين گونه بود.";
        var drafts = Proofreader.Proofread(text);

        AssertOffsetsValid(text, drafts);
        Assert.IsTrue(drafts.Any(d => d.RuleId == "arabic-letters" && d.OriginalText == "ي" && d.SuggestedText == "ی"));
        Assert.IsTrue(drafts.Any(d => d.RuleId == "arabic-letters" && d.OriginalText == "ك" && d.SuggestedText == "ک"));
        Assert.AreEqual(4, drafts.Count(d => d.RuleId == "arabic-letters")); // ی در این/نیز/همین + ک در کتاب
        Assert.AreEqual("اين كتاب نيز همين گونه بود.", string.Concat(text.AsSpan(0, drafts[0].StartOffset), drafts[0].OriginalText, text.AsSpan(drafts[0].EndOffset)));
    }

    [TestMethod]
    [Ignore("Persian proofreading is handled by @nekofar/virastar in the frontend.")]
    public void Proofread_ShouldJoinMiPrefixWithHalfSpace()
    {
        var text = "او نمی داند و نمی خواهد بداند؛ اما می رود.";
        var drafts = Proofreader.Proofread(text);

        AssertOffsetsValid(text, drafts);
        var miFixes = drafts.Where(d => d.RuleId == "half-space-mi").ToList();
        Assert.AreEqual(3, miFixes.Count);
        Assert.IsTrue(miFixes.All(d => d.SuggestedText.StartsWith("نمی‌") || d.SuggestedText.StartsWith("می‌")));
        Assert.IsTrue(miFixes.All(d => d.SuggestedText.EndsWith("\u200c")));
    }

    [TestMethod]
    [Ignore("Persian proofreading is handled by @nekofar/virastar in the frontend.")]
    public void Proofread_ShouldJoinSuffixesWithHalfSpace()
    {
        var text = "این کتاب ها را می‌بینم؛ این کتاب‌ها از بزرگ تر ها نیستند، اما بزرگ ترین است.";
        var drafts = Proofreader.Proofread(text);

        AssertOffsetsValid(text, drafts);
        var suffixFixes = drafts.Where(d => d.RuleId == "half-space-suffix").ToList();

        // «کتاب ها» و «بزرگ تر» و «ها» و «ترین» (کتاب‌ها با نیم‌فاصله نباید دوباره گزارش شود).
        Assert.AreEqual(4, suffixFixes.Count);
        Assert.IsTrue(suffixFixes.All(d => d.SuggestedText.StartsWith("\u200c")));
    }

    [TestMethod]
    public void Proofread_WithAlreadyCorrectText_ShouldReturnNoSuggestions()
    {
        var text = "او نمی‌داند و می‌رود؛ این کتاب‌ها بزرگ‌ترین‌اند.";
        var drafts = Proofreader.Proofread(text);

        Assert.AreEqual(0, drafts.Count);
    }

    [TestMethod]
    public void Proofread_WithEmptyText_ShouldReturnNoSuggestions()
    {
        Assert.AreEqual(0, Proofreader.Proofread("").Count);
        Assert.AreEqual(0, Proofreader.Proofread(null!).Count);
    }

    [TestMethod]
    [Ignore("Persian proofreading is handled by @nekofar/virastar in the frontend.")]
    public void Proofread_ShouldReturnSuggestionsSortedByOffset()
    {
        var text = "اين می شود كه در كتاب ها بماند.";
        var drafts = Proofreader.Proofread(text);

        var offsets = drafts.Select(d => d.StartOffset).ToList();
        CollectionAssert.AreEqual(offsets.OrderByDescending(o => o).Reverse().ToList(), offsets);
    }
}
