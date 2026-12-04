using System.Text;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Features.Documents.Analysis;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Tests.Features.Documents;

/// <summary>
/// آزمون‌های موتور قواعد فارسی: نیم‌فاصله، حروف عربی، فاصله‌گذاری، علائم،
/// جملهٔ طولانی و هم‌خوانی با اهداف لحن.
/// </summary>
[TestClass]
public sealed class PersianRuleAnalyzerTests
{
    private static readonly PersianRuleAnalyzer Analyzer = new();

    private static string Apply(string text, IEnumerable<TextIssue> issues)
    {
        var builder = new StringBuilder(text.Length + 16);
        var cursor = 0;

        foreach (var issue in issues.OrderBy(i => i.Start))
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

    [TestMethod]
    public void Analyze_MiPrefixWithSpace_ProposesZwnj()
    {
        const string text = "او می رود به خانه.";
        var issues = Analyzer.Analyze(text, TextGoals.Empty);

        var issue = issues.Single(i => i.RuleId == "halfspace.mi-prefix");
        Assert.AreEqual(SuggestionCategory.Correctness, issue.Category);
        Assert.AreEqual("می ", issue.Original);
        Assert.AreEqual("می\u200C", issue.Replacement);
        Assert.AreEqual("او می\u200Cرود به خانه.", Apply(text, issues));
    }

    [TestMethod]
    public void Analyze_ArabicLetters_AreReplacedWithPersianOnes()
    {
        const string text = "كتاب من يادداشت است.";
        var issues = Analyzer.Analyze(text, TextGoals.Empty);

        Assert.IsTrue(issues.Any(i => i.RuleId == "char.arabic-kaf"));
        Assert.IsTrue(issues.Any(i => i.RuleId == "char.arabic-yeh"));
        Assert.AreEqual("کتاب من یادداشت است.", Apply(text, issues));
    }

    [TestMethod]
    public void Analyze_PunctuationSpacing_IsNormalized()
    {
        const string text = "سلام ،دنیا";
        var issues = Analyzer.Analyze(text, TextGoals.Empty);

        Assert.IsTrue(issues.Any(i => i.RuleId == "space.before-punctuation"));
        Assert.IsTrue(issues.Any(i => i.RuleId == "punct.missing-space"));
        Assert.AreEqual("سلام، دنیا", Apply(text, issues));
    }

    [TestMethod]
    public void Analyze_RepeatedWord_IsCollapsed()
    {
        const string text = "این این کتاب است.";
        var issues = Analyzer.Analyze(text, TextGoals.Empty);

        Assert.IsTrue(issues.Any(i => i.RuleId == "word.repeated"));
        Assert.AreEqual("این کتاب است.", Apply(text, issues));
    }

    [TestMethod]
    public void Analyze_LongSentence_IsSplitAtComma()
    {
        var firstHalf = string.Join(" ", Enumerable.Repeat("داده", 15));
        var secondHalf = string.Join(" ", Enumerable.Repeat("نتیجه", 15));
        var text = $"{firstHalf}، {secondHalf}.";

        var issues = Analyzer.Analyze(text, TextGoals.Empty);
        var issue = issues.Single(i => i.RuleId == "clarity.long-sentence");

        Assert.AreEqual(SuggestionCategory.Clarity, issue.Category);
        Assert.IsTrue(issue.Replacement.Contains('.', StringComparison.Ordinal));
        Assert.IsFalse(issue.Replacement.Contains('،', StringComparison.Ordinal));
        Assert.AreNotEqual(issue.Original, issue.Replacement);
    }

    [TestMethod]
    public void Analyze_InformalPhrase_IsFormalizedForFormalTone()
    {
        const string text = "این کار می‌شه انجام داد.";

        var formalIssues = Analyzer.Analyze(text, new TextGoals("مدیر", "رسمی", "گزارش"));
        var delivery = formalIssues.Single(i => i.RuleId.StartsWith("phrase.delivery", StringComparison.Ordinal));
        Assert.AreEqual("می‌شود", delivery.Replacement);

        var friendlyIssues = Analyzer.Analyze(text, new TextGoals("دوست", "صمیمی", "پیام"));
        Assert.IsFalse(friendlyIssues.Any(i => i.RuleId.StartsWith("phrase.delivery", StringComparison.Ordinal)));
    }

    [TestMethod]
    public void Analyze_LongPhrase_IsShortened()
    {
        const string text = "در حال حاضر وضعیت خوب است.";
        var issues = Analyzer.Analyze(text, TextGoals.Empty);

        var issue = issues.Single(i => i.Original == "در حال حاضر");
        Assert.AreEqual("اکنون", issue.Replacement);
        Assert.AreEqual("اکنون وضعیت خوب است.", Apply(text, issues));
    }

    [TestMethod]
    public void Analyze_ArabicDigits_AreConverted()
    {
        const string text = "سال ١٤٠٣";
        var issues = Analyzer.Analyze(text, TextGoals.Empty);

        Assert.AreEqual("سال ۱۴۰۳", Apply(text, issues));
    }

    [TestMethod]
    public void Analyze_MultipleSpaces_ProduceSingleSpaceSuggestion()
    {
        const string text = "سلام    دنیا";
        var issues = Analyzer.Analyze(text, TextGoals.Empty);

        Assert.AreEqual("سلام دنیا", Apply(text, issues));
    }

    [TestMethod]
    public void Analyze_EmptyText_ReturnsNoIssues()
    {
        Assert.AreEqual(0, Analyzer.Analyze(string.Empty, TextGoals.Empty).Count);
        Assert.AreEqual(0, Analyzer.Analyze("   ", TextGoals.Empty).Count);
    }
}
