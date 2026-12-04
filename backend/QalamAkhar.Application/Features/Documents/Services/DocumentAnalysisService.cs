using QalamAkhar.Application.Features.Documents.Analysis;
using QalamAkhar.Application.Features.Documents.DTOs;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Documents.Services;

/// <summary>
/// قرارداد سرویس تحلیل سند؛ اجرای زنجیرهٔ موتورهای تحلیل، حذف هم‌پوشانی‌ها
/// و محاسبهٔ امتیاز چهار دسته و امتیاز کلی.
/// </summary>
public interface IDocumentAnalysisService
{
    /// <summary>تحلیل متن ساده و تولید نتیجهٔ کامل با امتیاز.</summary>
    TextAnalysisResult Analyze(string? plainText, TextGoals goals);

    /// <summary>ساخت پاسخ قراردادی تحلیل برای یک سند.</summary>
    AnalysisResponseDto ToResponse(Guid documentId, TextAnalysisResult result, IReadOnlyList<SuggestionDto> suggestions);
}

/// <summary>
/// پیاده‌سازی تحلیل: هر <see cref="ITextAnalyzer"/> ثبت‌شده اجرا می‌شود،
/// اشکال‌های هم‌پوشان حذف و امتیازها محاسبه می‌شوند.
/// افزودن موتور LLM فقط با ثبت یک <see cref="ITextAnalyzer"/> جدید امکان‌پذیر است.
/// </summary>
public sealed class DocumentAnalysisService : IDocumentAnalysisService
{
    private const int MaxIssues = 260;
    private const int MinimumWordBase = 30;

    private static readonly (SuggestionCategory Category, double Weight)[] CategoryWeights =
    [
        (SuggestionCategory.Correctness, 0.38),
        (SuggestionCategory.Clarity, 0.24),
        (SuggestionCategory.Engagement, 0.18),
        (SuggestionCategory.Delivery, 0.20),
    ];

    private readonly IReadOnlyList<ITextAnalyzer> _analyzers;

    /// <summary>ساخت سرویس تحلیل با فهرست موتورهای ثبت‌شده.</summary>
    public DocumentAnalysisService(IEnumerable<ITextAnalyzer> analyzers)
    {
        _analyzers = analyzers.ToList();
    }

    /// <inheritdoc />
    public TextAnalysisResult Analyze(string? plainText, TextGoals goals)
    {
        var text = plainText ?? string.Empty;
        var words = PersianText.CountWords(text);

        var rawIssues = new List<TextIssue>();
        foreach (var analyzer in _analyzers)
        {
            rawIssues.AddRange(analyzer.Analyze(text, goals));
        }

        var issues = ResolveOverlaps(rawIssues, MaxIssues);
        var metrics = BuildMetrics(text, issues);
        var categories = BuildCategoryScores(issues, words);
        var overall = words == 0
            ? 0
            : (int)Math.Round(categories.Sum(c => c.Score * WeightOf(c.Category)), MidpointRounding.AwayFromZero);

        return new TextAnalysisResult(issues, metrics, categories, Math.Clamp(overall, 0, 100));
    }

    /// <inheritdoc />
    public AnalysisResponseDto ToResponse(
        Guid documentId,
        TextAnalysisResult result,
        IReadOnlyList<SuggestionDto> suggestions)
    {
        var categories = result.Categories
            .Select(c => new CategoryScoreDto(
                c.Category.ToString(),
                SuggestionCategoryInfo.Key(c.Category),
                c.Score,
                c.IssueCount))
            .ToList();

        var metrics = new AnalysisMetricsDto(
            result.Metrics.Words,
            result.Metrics.Sentences,
            result.Metrics.Paragraphs,
            result.Metrics.AverageSentenceLength,
            result.Metrics.ReadingTimeMinutes,
            result.Metrics.LongSentences,
            result.Metrics.LexicalDiversity);

        return new AnalysisResponseDto(
            documentId,
            result.OverallScore,
            categories,
            metrics,
            suggestions,
            DateTime.UtcNow);
    }

    private static double WeightOf(SuggestionCategory category)
    {
        foreach (var (key, weight) in CategoryWeights)
        {
            if (key == category)
            {
                return weight;
            }
        }

        return 0.25;
    }

    private static List<TextIssue> ResolveOverlaps(IEnumerable<TextIssue> issues, int max)
    {
        var sorted = issues
            .Where(i => i.Length > 0 && i.Start >= 0)
            .OrderBy(i => i.Start)
            .ThenByDescending(i => i.Severity)
            .ThenByDescending(i => i.Length);

        var result = new List<TextIssue>();
        var lastEnd = -1;

        foreach (var issue in sorted)
        {
            if (issue.Start < lastEnd)
            {
                continue;
            }

            result.Add(issue);
            lastEnd = issue.End;

            if (result.Count >= max)
            {
                break;
            }
        }

        return result;
    }

    private static AnalysisMetrics BuildMetrics(string text, IReadOnlyList<TextIssue> issues)
    {
        var words = PersianText.CountWords(text);
        var sentences = PersianText.Sentences(text).Count;
        var paragraphs = PersianText.Paragraphs(text).Count;
        var average = sentences == 0 ? 0 : Math.Round((double)words / sentences, 1);

        var unique = new HashSet<string>(StringComparer.Ordinal);
        foreach (var span in PersianText.Words(text))
        {
            unique.Add(text.Substring(span.Start, span.Length));
        }

        var diversity = words == 0 ? 0 : Math.Round((double)unique.Count / words, 2);
        var longSentences = issues.Count(i => i.RuleId == "clarity.long-sentence");

        return new AnalysisMetrics(
            words,
            sentences,
            paragraphs,
            average,
            PersianText.ReadingMinutes(words),
            longSentences,
            diversity);
    }

    private static IReadOnlyList<CategoryScore> BuildCategoryScores(IReadOnlyList<TextIssue> issues, int words)
    {
        var results = new List<CategoryScore>(CategoryWeights.Length);
        var denominator = Math.Max(words, MinimumWordBase);

        foreach (var (category, _) in CategoryWeights)
        {
            var categoryIssues = issues.Where(i => i.Category == category).ToList();
            var weight = categoryIssues.Sum(i => SeverityWeight(i.Severity));
            var penalty = weight / denominator * 100.0;

            // نگاشت نمایی: امتیاز هیچ‌گاه زیر ۲۰ نمی‌رود و برای متن‌های کوتاه پرخطا سقوط ناگهانی نمی‌کند.
            var score = words == 0
                ? 100
                : (int)Math.Round(20 + (80 * Math.Exp(-penalty / 10.0)), MidpointRounding.AwayFromZero);

            results.Add(new CategoryScore(category, Math.Clamp(score, 20, 100), categoryIssues.Count));
        }

        return results;
    }

    private static double SeverityWeight(SuggestionSeverity severity) => severity switch
    {
        SuggestionSeverity.High => 1.0,
        SuggestionSeverity.Medium => 0.55,
        _ => 0.25,
    };
}
