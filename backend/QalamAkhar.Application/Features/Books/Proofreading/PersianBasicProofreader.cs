using System.Text.RegularExpressions;
using DNTPersianUtils.Core;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Books.Proofreading;

/// <summary>
/// موتور ویرایش پایهٔ فارسی با قواعد قطعی (بدون شبکه): نیم‌فاصله و اصلاح حروف عربی.
/// این پیاده‌سازی نخستین عضو زنجیرهٔ ITextProofreader است؛ موتورهای NLP/LLM آینده
/// به‌صورت پیاده‌سازی‌های دیگر همین رابط اضافه می‌شوند.
/// </summary>
public sealed partial class PersianBasicProofreader : ITextProofreader
{
    /// <inheritdoc />
    public string Name => "persian-basic";

    // حروف عربی ي (U+064A) و ك (U+0643) در واژه‌های فارسی نادرست‌اند.
    [GeneratedRegex("[يك]", RegexOptions.CultureInvariant)]
    private static partial Regex ArabicLettersRegex();

    [GeneratedRegex(@"https?://\S+|www\.\S+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|`[^`]*`|\b(?:v?\d+\.)+\d+\b|\b[A-Za-z][A-Za-z0-9_./:+-]*\b", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex ProtectedSpanRegex();

    // «می» یا «نمی» جداشده با فاصله پیش از فعل باید با نیم‌فاصله بچسبند (می‌رود، نمی‌دانم).
    [GeneratedRegex(@"(?<=^|\s)(ن?می)\s+(?=\p{L})", RegexOptions.CultureInvariant)]
    private static partial Regex MiPrefixRegex();

    // پسوند «ها/های/هایی/تر/ترین» جداشده با فاصله باید با نیم‌فاصله بچسبند (کتاب‌ها، بزرگ‌تر).
    [GeneratedRegex(@"(?<=\p{L})\s+(ها|های|هایی|تر|ترین)(?=\s|$|[،؛,.;:!؟)])", RegexOptions.CultureInvariant)]
    private static partial Regex SuffixRegex();

    /// <inheritdoc />
    public IReadOnlyList<ProofreadSuggestionDraft> Proofread(string text)
    {
        if (string.IsNullOrEmpty(text))
        {
            return [];
        }

        var drafts = new List<ProofreadSuggestionDraft>();
        var protectedSpans = ProtectedSpanRegex().Matches(text).Cast<Match>().ToArray();

        bool IsProtected(int start, int end) => protectedSpans.Any(span => start < span.Index + span.Length && end > span.Index);

        foreach (Match match in ArabicLettersRegex().Matches(text))
        {
            if (IsProtected(match.Index, match.Index + match.Length)) continue;
            var arabic = match.Value;
            var persian = PersianNormalizerUtils.NormalizePersianText(arabic, PersianNormalizers.ApplyPersianYeKe);
            drafts.Add(new ProofreadSuggestionDraft(
                match.Index,
                match.Index + 1,
                arabic,
                persian,
                SuggestionCategory.Correctness,
                "این حرف باید با معادل فارسی آن نوشته شود (ي ← ی، ك ← ک).",
                "arabic-letters"));
        }

        foreach (Match match in MiPrefixRegex().Matches(text))
        {
            if (IsProtected(match.Index, match.Index + match.Length)) continue;
            drafts.Add(new ProofreadSuggestionDraft(
                match.Index,
                match.Index + match.Length,
                match.Value,
                match.Groups[1].Value + "‌",
                SuggestionCategory.Correctness,
                "پیشوند «می/نمی» باید با نیم‌فاصله به فعل بچسبد.",
                "half-space-mi"));
        }

        foreach (Match match in SuffixRegex().Matches(text))
        {
            if (IsProtected(match.Index, match.Index + match.Length)) continue;
            drafts.Add(new ProofreadSuggestionDraft(
                match.Index,
                match.Index + match.Length,
                match.Value,
                "‌" + match.Groups[1].Value,
                SuggestionCategory.Correctness,
                "پسوند «ها/تر/ترین» باید با نیم‌فاصله به واژه بچسبد.",
                "half-space-suffix"));
        }

        return drafts
            .OrderBy(d => d.StartOffset)
            .ThenByDescending(d => d.EndOffset)
            .ToList();
    }
}
