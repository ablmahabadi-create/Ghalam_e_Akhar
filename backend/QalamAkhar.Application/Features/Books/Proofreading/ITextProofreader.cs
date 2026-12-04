using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Books.Proofreading;

/// <summary>
/// یک پیشنهاد خام تولیدشدهٔ موتور ویرایش روی متن چانک.
/// آفست‌ها نسبت به متن ورودی هستند و باید <c>text.Substring(StartOffset, EndOffset - StartOffset) == OriginalText</c> برقرار باشد.
/// </summary>
public sealed record ProofreadSuggestionDraft(
    int StartOffset,
    int EndOffset,
    string OriginalText,
    string SuggestedText,
    SuggestionCategory Category,
    string Explanation,
    string RuleId);

/// <summary>
/// قرارداد موتور ویرایش متن؛ هر پیاده‌سازی (قواعد پایهٔ فارسی، کتابخانهٔ NLP فارسی یا LLM)
/// بدون تغییر در سرویس پردازش به زنجیرهٔ ویرایش افزوده می‌شود.
/// </summary>
public interface ITextProofreader
{
    /// <summary>نام موتور (برای ردیابی و گزارش).</summary>
    string Name { get; }

    /// <summary>تحلیل متن چانک و تولید پیشنهادهای ویرایشی.</summary>
    IReadOnlyList<ProofreadSuggestionDraft> Proofread(string text);
}
