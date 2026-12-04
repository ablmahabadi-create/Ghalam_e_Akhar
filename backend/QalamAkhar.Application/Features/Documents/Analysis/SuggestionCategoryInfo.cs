using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Documents.Analysis;

/// <summary>
/// نام و کلید لاتین دسته‌های پیشنهاد؛ کلیدها در رابط کاربری برای رنگ‌بندی به کار می‌روند.
/// </summary>
public static class SuggestionCategoryInfo
{
    /// <summary>کلید لاتین کوچک برای CSS و فیلتر.</summary>
    public static string Key(SuggestionCategory category) => category switch
    {
        SuggestionCategory.Correctness => "correctness",
        SuggestionCategory.Clarity => "clarity",
        SuggestionCategory.Engagement => "engagement",
        _ => "delivery",
    };

    /// <summary>برچسب فارسی دسته.</summary>
    public static string Label(SuggestionCategory category) => category switch
    {
        SuggestionCategory.Correctness => "صحت",
        SuggestionCategory.Clarity => "وضوح",
        SuggestionCategory.Engagement => "جذابیت",
        _ => "لحن",
    };
}
