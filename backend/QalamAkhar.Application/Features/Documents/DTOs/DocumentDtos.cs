using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Documents.DTOs;

/// <summary>اهداف نگارشی سند.</summary>
public sealed record DocumentGoalsDto(string? Audience, string? Tone, string? Format);

/// <summary>کارت فهرست اسناد.</summary>
public sealed record DocumentSummaryDto(
    Guid Id,
    string Title,
    string Preview,
    int WordCount,
    int OverallScore,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    DateTime? DeletedAt);

/// <summary>پیشنهاد ویرایشی در قرارداد API.</summary>
public sealed record SuggestionDto(
    Guid Id,
    SuggestionCategory Category,
    string CategoryKey,
    SuggestionStatus Status,
    string Severity,
    string Title,
    string RuleId,
    int StartOffset,
    int EndOffset,
    string OriginalText,
    string SuggestedText,
    string Explanation);

/// <summary>جزئیات کامل سند همراه پیشنهادهای باز.</summary>
public sealed record DocumentDetailDto(
    Guid Id,
    string Title,
    string Content,
    string PlainText,
    int WordCount,
    int OverallScore,
    DocumentGoalsDto Goals,
    bool IsDeleted,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    IReadOnlyList<SuggestionDto> Suggestions,
    Guid ContentRevision);

/// <summary>درخواست ایجاد سند.</summary>
public sealed record CreateDocumentRequest(string? Title, string? Content);

/// <summary>درخواست به‌روزرسانی سند (همهٔ فیلدها اختیاری‌اند).</summary>
public sealed record UpdateDocumentRequest(string? Title, string? Content, DocumentGoalsDto? Goals, string? ExpectedContent = null, Guid? ExpectedRevision = null);

/// <summary>مبنای متنی که کاربر پیش از بازگردانی نسخهٔ بخش کتاب دیده است.</summary>
public sealed record RestoreVersionRequest(string? ExpectedContent, Guid? ExpectedRevision = null);

/// <summary>درخواست پذیرش پیشنهاد؛ محتوای جدید ویرایشگر برای همگام‌سازی ارسال می‌شود.</summary>
public sealed record DecideSuggestionRequest(string? Content);

/// <summary>خلاصهٔ یک نسخهٔ تاریخی.</summary>
public sealed record DocumentVersionSummaryDto(
    Guid Id,
    Guid DocumentId,
    string DocumentTitle,
    int VersionNumber,
    int WordCount,
    int OverallScore,
    string? ChangeNote,
    DateTime CreatedAt);

/// <summary>جزئیات کامل یک نسخه.</summary>
public sealed record DocumentVersionDetailDto(
    Guid Id,
    Guid DocumentId,
    string DocumentTitle,
    int VersionNumber,
    string Title,
    string Content,
    string PlainText,
    int WordCount,
    int OverallScore,
    string? ChangeNote,
    DateTime CreatedAt);

/// <summary>امتیاز یک دسته در پاسخ تحلیل.</summary>
public sealed record CategoryScoreDto(string Category, string CategoryKey, int Score, int IssueCount);

/// <summary>سنجه‌های آماری متن.</summary>
public sealed record AnalysisMetricsDto(
    int Words,
    int Sentences,
    int Paragraphs,
    double AverageSentenceLength,
    double ReadingTimeMinutes,
    int LongSentences,
    double LexicalDiversity);

/// <summary>پاسخ کامل تحلیل یک سند.</summary>
public sealed record AnalysisResponseDto(
    Guid DocumentId,
    int OverallScore,
    IReadOnlyList<CategoryScoreDto> Categories,
    AnalysisMetricsDto Metrics,
    IReadOnlyList<SuggestionDto> Suggestions,
    DateTime AnalyzedAt);

/// <summary>پاسخ پذیرش یا رد پیشنهاد.</summary>
public sealed record SuggestionDecisionDto(
    SuggestionDto Suggestion,
    int OverallScore,
    IReadOnlyList<SuggestionDto> Suggestions);

/// <summary>درخواست بازنویسی متن.</summary>
public sealed record RewriteRequest(string Mode, string? Text);

/// <summary>پاسخ بازنویسی متن.</summary>
public sealed record RewriteResponseDto(
    string Mode,
    string OriginalText,
    string RewrittenText,
    int AppliedChanges,
    string Provider,
    string Note);

/// <summary>یک تطابق متنی با سند دیگر کتابخانهٔ کاربر.</summary>
public sealed record SimilarityMatchDto(Guid DocumentId, string Title, double Similarity);

/// <summary>نتیجهٔ مقایسهٔ درون‌کتابخانه‌ای.</summary>
public sealed record SimilarityResultDto(IReadOnlyList<SimilarityMatchDto> Matches, string Note);

/// <summary>یک عامل مؤثر در سنجهٔ heuristic شباهت به متن ماشینی.</summary>
public sealed record AiFactorDto(string Key, string Label, double Value, string Description);

/// <summary>نتیجهٔ سنجهٔ heuristic متن ماشینی.</summary>
public sealed record AiDetectionResultDto(int Score, string Label, string Note, IReadOnlyList<AiFactorDto> Factors);

/// <summary>پاسخ تب «بررسی سرقت ادبی/هوش مصنوعی».</summary>
public sealed record InsightsDto(SimilarityResultDto Similarity, AiDetectionResultDto AiDetection);

/// <summary>فایل آمادهٔ دانلود.</summary>
public sealed record DocumentFileDto(string FileName, string ContentType, byte[] Content);
