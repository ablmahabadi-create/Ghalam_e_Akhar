using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Documents.Analysis;

/// <summary>
/// اهداف نگارشی سند که کاربر در پنجرهٔ «اهداف» انتخاب می‌کند.
/// </summary>
public sealed record TextGoals(string? Audience, string? Tone, string? Format)
{
    /// <summary>اهداف خالی (کاربر هنوز چیزی انتخاب نکرده است).</summary>
    public static TextGoals Empty { get; } = new(null, null, null);

    /// <summary>آیا لحن هدف، غیررسمی و صمیمی است.</summary>
    public bool IsInformalTone =>
        Tone is not null &&
        (Tone.Contains("صمیمی", StringComparison.Ordinal) ||
         Tone.Contains("دوستانه", StringComparison.Ordinal) ||
         Tone.Contains("غیررسمی", StringComparison.Ordinal));

    /// <summary>آیا لحن هدف، رسمی است.</summary>
    public bool IsFormalTone =>
        Tone is not null &&
        (Tone.Contains("رسمی", StringComparison.Ordinal) ||
         Tone.Contains("اداری", StringComparison.Ordinal) ||
         Tone.Contains("علمی", StringComparison.Ordinal));

    /// <summary>آیا سند باید رسمی‌سازی شود (لحن صمیمی انتخاب نشده باشد).</summary>
    public bool WantsFormalLanguage => !IsInformalTone;
}

/// <summary>
/// یک اشکال یا فرصت بهبود شناسایی‌شده در متن.
/// </summary>
public sealed record TextIssue(
    string RuleId,
    SuggestionCategory Category,
    SuggestionSeverity Severity,
    int Start,
    int Length,
    string Original,
    string Replacement,
    string Title,
    string Explanation)
{
    /// <summary>پایان بازه (غیرشامل).</summary>
    public int End => Start + Length;
}

/// <summary>
/// سنجه‌های آماری متن که در کارت «امتیاز کلی» نمایش داده می‌شوند.
/// </summary>
public sealed record AnalysisMetrics(
    int Words,
    int Sentences,
    int Paragraphs,
    double AverageSentenceLength,
    double ReadingTimeMinutes,
    int LongSentences,
    double LexicalDiversity);

/// <summary>
/// امتیاز یک دستهٔ پیشنهاد.
/// </summary>
public sealed record CategoryScore(SuggestionCategory Category, int Score, int IssueCount);

/// <summary>
/// خروجی کامل موتور تحلیل متن.
/// </summary>
public sealed record TextAnalysisResult(
    IReadOnlyList<TextIssue> Issues,
    AnalysisMetrics Metrics,
    IReadOnlyList<CategoryScore> Categories,
    int OverallScore);

/// <summary>
/// قرارداد موتور تحلیل؛ هر موتور دیگر (مثلاً LLM) می‌تواند این قرارداد را پیاده کند
/// و بدون تغییر در لایهٔ سرویس به زنجیرهٔ تحلیل اضافه شود.
/// </summary>
public interface ITextAnalyzer
{
    /// <summary>نام فنی موتور.</summary>
    string Name { get; }

    /// <summary>تحلیل متن ساده و برگرداندن اشکال‌های پیشنهادی.</summary>
    IReadOnlyList<TextIssue> Analyze(string text, TextGoals goals);
}
