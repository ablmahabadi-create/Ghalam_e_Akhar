using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Features.Documents.Analysis;
using QalamAkhar.Application.Features.Documents.Services;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Tests.Features.Documents;

/// <summary>
/// آزمون‌های امتیازدهی و زنجیرهٔ تحلیل اسناد.
/// </summary>
[TestClass]
public sealed class DocumentAnalysisServiceTests
{
    private static DocumentAnalysisService CreateService() =>
        new([new PersianRuleAnalyzer()]);

    [TestMethod]
    public void Analyze_CleanText_GetsFullScore()
    {
        var service = CreateService();
        var result = service.Analyze("این یک متن ساده و روان است.", TextGoals.Empty);

        Assert.AreEqual(100, result.OverallScore);
        Assert.AreEqual(4, result.Categories.Count);
        Assert.AreEqual(0, result.Issues.Count);
        Assert.AreEqual(7, result.Metrics.Words);
    }

    [TestMethod]
    public void Analyze_MessyText_LosesScore()
    {
        var service = CreateService();
        var result = service.Analyze("می خواهم كتاب من ،خوب است.", TextGoals.Empty);

        Assert.IsTrue(result.OverallScore < 100);
        Assert.IsTrue(result.Issues.Count > 0);

        var correctness = result.Categories.Single(c => c.Category == SuggestionCategory.Correctness);
        Assert.IsTrue(correctness.IssueCount > 0);
        Assert.IsTrue(correctness.Score < 100);
    }

    [TestMethod]
    public void Analyze_EmptyText_ReturnsZeroOverallScore()
    {
        var service = CreateService();
        var result = service.Analyze(string.Empty, TextGoals.Empty);

        Assert.AreEqual(0, result.OverallScore);
        Assert.AreEqual(0, result.Metrics.Words);
    }

    [TestMethod]
    public void Analyze_IssuesHaveValidOffsets()
    {
        const string text = "او می رود به خانه و كتاب می خواند.";
        var service = CreateService();
        var result = service.Analyze(text, TextGoals.Empty);

        Assert.IsTrue(result.Issues.Count > 0);

        foreach (var issue in result.Issues)
        {
            Assert.IsTrue(issue.Start >= 0);
            Assert.IsTrue(issue.End <= text.Length);
            Assert.AreEqual(issue.Original, text.Substring(issue.Start, issue.Length));
        }
    }

    [TestMethod]
    public void Analyze_CategoryKeys_AreStable()
    {
        Assert.AreEqual("correctness", SuggestionCategoryInfo.Key(SuggestionCategory.Correctness));
        Assert.AreEqual("clarity", SuggestionCategoryInfo.Key(SuggestionCategory.Clarity));
        Assert.AreEqual("engagement", SuggestionCategoryInfo.Key(SuggestionCategory.Engagement));
        Assert.AreEqual("delivery", SuggestionCategoryInfo.Key(SuggestionCategory.Delivery));
    }
}
