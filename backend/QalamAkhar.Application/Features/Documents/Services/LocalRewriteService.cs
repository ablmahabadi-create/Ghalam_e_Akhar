using System.Text;
using QalamAkhar.Application.Features.Documents.Analysis;
using QalamAkhar.Application.Features.Documents.DTOs;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Documents.Services;

/// <summary>
/// قرارداد بازنویسی متن. پیاده‌سازی پیش‌فرض کاملاً محلی و قاعده‌محور است؛
/// با ثبت پیاده‌سازی دیگری (مثلاً مبتنی بر LLM) همین قرارداد بدون تغییر در رابط کاربری کار می‌کند.
/// </summary>
public interface IRewriteService
{
    /// <summary>بازنویسی متن بر اساس حالت درخواستی.</summary>
    RewriteResponseDto Rewrite(string text, TextGoals goals, RewriteRequest request);
}

/// <summary>
/// بازنویسی قاعده‌محور: اصلاح قطعی خطاها، رسمی‌سازی، فشرده‌سازی و خلاصه‌سازی استخراجی.
/// </summary>
public sealed class LocalRewriteService : IRewriteService
{
    private static readonly string[] Modes = ["improve", "formal", "concise", "summarize"];

    private static readonly HashSet<string> StopWords = new(StringComparer.Ordinal)
    {
        "و", "در", "به", "از", "که", "این", "آن", "را", "با", "برای", "است", "بود", "شد",
        "هم", "تا", "بر", "اما", "یا", "اگر", "چون", "هر", "همه", "یک", "دو", "شده", "شود",
        "کرد", "کند", "دارد", "دارند", "داشت", "نیست", "خود", "ما", "شما", "او", "آنها",
        "من", "می", "نمی", "های", "ها", "بوده", "باشد", "هستند", "کرده", "می‌شود", "می‌کند",
    };

    private readonly PersianRuleAnalyzer _analyzer;

    /// <summary>ساخت سرویس بازنویسی محلی.</summary>
    public LocalRewriteService(PersianRuleAnalyzer analyzer)
    {
        _analyzer = analyzer;
    }

    /// <inheritdoc />
    public RewriteResponseDto Rewrite(string text, TextGoals goals, RewriteRequest request)
    {
        var mode = request.Mode.Trim().ToLowerInvariant();
        var source = string.IsNullOrWhiteSpace(request.Text) ? text : request.Text;

        if (!Modes.Contains(mode))
        {
            mode = "improve";
        }

        var (rewritten, applied) = mode switch
        {
            "formal" => ApplyFormalization(source, goals),
            "concise" => ApplyConcise(source, goals),
            "summarize" => Summarize(source),
            _ => ApplyImprovement(source, goals),
        };

        return new RewriteResponseDto(
            mode,
            source,
            rewritten,
            applied,
            "local-rules",
            "این بازنویسی با موتور قواعد فارسی و به‌صورت محلی انجام شده است؛ با ثبت یک ارائه‌دهندهٔ LLM، همین مسیر به مدل زبانی متصل می‌شود.");
    }

    private (string Text, int Applied) ApplyImprovement(string text, TextGoals goals)
    {
        var issues = _analyzer.Analyze(text, goals)
            .Where(i => i.Category != SuggestionCategory.Delivery || i.Severity == SuggestionSeverity.High)
            .ToList();

        return (ApplyIssues(text, issues), issues.Count);
    }

    private (string Text, int Applied) ApplyFormalization(string text, TextGoals goals)
    {
        var formalGoals = goals with { Tone = "رسمی" };
        var issues = _analyzer.Analyze(text, formalGoals)
            .Where(i => i.Category is SuggestionCategory.Delivery or SuggestionCategory.Correctness)
            .ToList();

        return (ApplyIssues(text, issues), issues.Count);
    }

    private (string Text, int Applied) ApplyConcise(string text, TextGoals goals)
    {
        var issues = _analyzer.Analyze(text, goals)
            .Where(i => i.Category is SuggestionCategory.Clarity or SuggestionCategory.Engagement)
            .ToList();

        return (ApplyIssues(text, issues), issues.Count);
    }

    private static (string Text, int Applied) Summarize(string text)
    {
        var sentences = PersianText.Sentences(text);
        if (sentences.Count <= 2)
        {
            return (text, 0);
        }

        var frequencies = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var span in PersianText.Words(text))
        {
            var word = text.Substring(span.Start, span.Length);
            if (word.Length < 3 || StopWords.Contains(word))
            {
                continue;
            }

            frequencies[word] = frequencies.GetValueOrDefault(word) + 1;
        }

        var scored = sentences
            .Select((span, index) => new
            {
                Span = span,
                Index = index,
                Score = PersianText.Words(text.Substring(span.Start, span.Length))
                    .Sum(w => frequencies.GetValueOrDefault(text.Substring(w.Start + span.Start, w.Length))),
            })
            .OrderByDescending(x => x.Score)
            .ToList();

        var target = Math.Clamp((int)Math.Ceiling(sentences.Count * 0.3), 2, 6);
        var chosen = scored.Take(target).OrderBy(x => x.Index).ToList();

        var builder = new StringBuilder();
        foreach (var item in chosen)
        {
            builder.Append(text, item.Span.Start, item.Span.Length).Append(' ');
        }

        return (builder.ToString().Trim(), sentences.Count - chosen.Count);
    }

    private static string ApplyIssues(string text, IReadOnlyList<TextIssue> issues)
    {
        var ordered = issues
            .Where(i => i.Start >= 0 && i.End <= text.Length && i.Length > 0)
            .OrderBy(i => i.Start)
            .ThenByDescending(i => i.Length);

        var builder = new StringBuilder(text.Length);
        var cursor = 0;

        foreach (var issue in ordered)
        {
            if (issue.Start < cursor)
            {
                continue;
            }

            builder.Append(text, cursor, issue.Start - cursor);
            builder.Append(issue.Replacement);
            cursor = issue.End;
        }

        builder.Append(text, cursor, text.Length - cursor);
        return builder.ToString();
    }
}
