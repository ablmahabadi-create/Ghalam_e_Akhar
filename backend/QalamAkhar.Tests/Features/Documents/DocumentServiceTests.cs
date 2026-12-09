using System.Text;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Features.Documents.Analysis;
using QalamAkhar.Application.Features.Documents.DTOs;
using QalamAkhar.Application.Features.Documents.Services;
using QalamAkhar.Application.Features.Documents.Validators;
using QalamAkhar.Domain.Enums;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Persistence;
using QalamAkhar.Tests.Fakes;

namespace QalamAkhar.Tests.Features.Documents;

/// <summary>
/// آزمون‌های سرویس اسناد: مالکیت، سطل زباله، تحلیل، تصمیم پیشنهاد و نسخه‌ها.
/// </summary>
[TestClass]
public sealed class DocumentServiceTests
{
    private const string SampleHtml = "<p>می خواهم كتاب بخوانم.</p>";

    private static DocumentService CreateService(AppDbContext db, Guid userId) => new(
        db,
        new FakeCurrentUser(userId),
        new DateTimeService(),
        new DocumentAnalysisService([new PersianRuleAnalyzer()]),
        new FakeDocxProcessor(),
        new LocalRewriteService(new PersianRuleAnalyzer()),
        new CreateDocumentRequestValidator(),
        new UpdateDocumentRequestValidator(),
        new RewriteRequestValidator());

    private static (AppDbContext Db, DocumentService Service, Guid UserId) CreateContext()
    {
        var db = TestDb.Create();
        var user = TestDb.AddUser(db, "author", "Passw0rd!");
        db.SaveChanges();

        return (db, CreateService(db, user.Id), user.Id);
    }

    [TestMethod]
    public async Task OpenBookChunk_ReopensSavedEditsAndChecksBookOwnershipAndTrash()
    {
        var (db, service, owner) = CreateContext();
        using var context = db;
        var book = new QalamAkhar.Domain.Entities.BookDocument
        {
            UserId = owner,
            Title = "کتاب آزمایشی",
            Status = BookDocumentStatus.Ready
        };
        var chunk = new QalamAkhar.Domain.Entities.BookChunk
        {
            BookDocument = book,
            OriginalText = "متن اولیه",
            EditedText = "متن اصلاح‌شده",
            Status = BookChunkStatus.Completed
        };
        db.BookChunks.Add(chunk);
        await db.SaveChangesAsync();

        var editor = await service.OpenBookChunkAsync(book.Id, chunk.Id, CancellationToken.None);
        Assert.AreEqual("متن اصلاح‌شده", editor.PlainText);
        await service.UpdateDocumentAsync(editor.Id, new UpdateDocumentRequest(null, SampleHtml, null, editor.Content, editor.ContentRevision), CancellationToken.None);
        var reopened = await service.OpenBookChunkAsync(book.Id, chunk.Id, CancellationToken.None);
        Assert.AreEqual(editor.Id, reopened.Id);
        Assert.AreEqual(SampleHtml, reopened.Content);
        Assert.IsTrue((await service.GetVersionsAsync(editor.Id, CancellationToken.None)).Count > 0);

        var other = CreateService(db, Guid.NewGuid());
        await Assert.ThrowsExceptionAsync<NotFoundException>(
            () => other.OpenBookChunkAsync(book.Id, chunk.Id, CancellationToken.None));
        book.IsDeleted = true;
        await db.SaveChangesAsync();
        await Assert.ThrowsExceptionAsync<NotFoundException>(
            () => service.GetDocumentAsync(editor.Id, CancellationToken.None));
    }

    [TestMethod]
    public async Task BookChunkUpdate_RejectsMissingOrStaleBaseAndPreservesSavedText()
    {
        var (db, service, owner) = CreateContext();
        using var context = db;
        var book = new QalamAkhar.Domain.Entities.BookDocument { UserId = owner, Title = "کتاب", Status = BookDocumentStatus.Ready };
        var chunk = new QalamAkhar.Domain.Entities.BookChunk
        {
            BookDocument = book, OriginalText = "متن اول", EditedText = "متن اول", Status = BookChunkStatus.Completed
        };
        db.BookChunks.Add(chunk);
        await db.SaveChangesAsync();
        var first = await service.OpenBookChunkAsync(book.Id, chunk.Id, CancellationToken.None);
        await Assert.ThrowsExceptionAsync<ConflictException>(() =>
            service.UpdateDocumentAsync(first.Id, new UpdateDocumentRequest(null, "<p>بدون مبنا</p>", null), CancellationToken.None));
        var saved = await service.UpdateDocumentAsync(first.Id, new UpdateDocumentRequest(null, "<p>ویرایش اول</p>", null, first.Content, first.ContentRevision), CancellationToken.None);
        await Assert.ThrowsExceptionAsync<ConflictException>(() =>
            service.UpdateDocumentAsync(first.Id, new UpdateDocumentRequest(null, "<p>ویرایش قدیمی</p>", null, first.Content, first.ContentRevision), CancellationToken.None));
        Assert.AreEqual(saved.Content, (await service.GetDocumentAsync(first.Id, CancellationToken.None)).Content);
        var versions = await service.GetVersionsAsync(first.Id, CancellationToken.None);
        await Assert.ThrowsExceptionAsync<ConflictException>(() =>
            service.RestoreVersionAsync(first.Id, versions[0].Id, CancellationToken.None, first.Content, first.ContentRevision));
        Assert.AreEqual(saved.Content, (await service.GetDocumentAsync(first.Id, CancellationToken.None)).Content);
        // Returning to the old HTML must not make an old revision valid again.
        var returned = await service.UpdateDocumentAsync(first.Id, new UpdateDocumentRequest(null, first.Content, null, saved.Content, saved.ContentRevision), CancellationToken.None);
        Assert.AreEqual(first.Content, returned.Content);
        Assert.AreNotEqual(first.ContentRevision, returned.ContentRevision);
        await Assert.ThrowsExceptionAsync<ConflictException>(() =>
            service.UpdateDocumentAsync(first.Id, new UpdateDocumentRequest(null, "<p>تغییر قدیمی</p>", null, first.Content, first.ContentRevision), CancellationToken.None));
        await Assert.ThrowsExceptionAsync<ConflictException>(() =>
            service.RestoreVersionAsync(first.Id, versions[0].Id, CancellationToken.None, first.Content, first.ContentRevision));
        Assert.AreEqual(first.Content, (await service.GetDocumentAsync(first.Id, CancellationToken.None)).Content);
    }

    [TestMethod]
    public async Task BookHistory_RetainsOldAndNewVersionsBeyondSixty()
    {
        var (db, service, owner) = CreateContext();
        using var context = db;
        var book = new QalamAkhar.Domain.Entities.BookDocument { UserId = owner, Title = "کتاب", Status = BookDocumentStatus.Ready };
        var chunk = new QalamAkhar.Domain.Entities.BookChunk { BookDocument = book, OriginalText = "متن فعلی", Status = BookChunkStatus.Completed };
        db.BookChunks.Add(chunk);
        await db.SaveChangesAsync();
        var editor = await service.OpenBookChunkAsync(book.Id, chunk.Id, CancellationToken.None);
        for (var n = 2; n <= 60; n++)
            db.DocumentVersions.Add(new QalamAkhar.Domain.Entities.DocumentVersion
            {
                DocumentId = editor.Id, VersionNumber = n, Title = "بخش", Content = $"<p>نسخهٔ {n}</p>"
            });
        await db.SaveChangesAsync();
        var target = await db.DocumentVersions.SingleAsync(v => v.DocumentId == editor.Id && v.VersionNumber == 2);
        var restored = await service.RestoreVersionAsync(editor.Id, target.Id, CancellationToken.None, editor.Content, editor.ContentRevision);
        Assert.AreEqual(target.Content, restored.Content);
        var history = await service.GetVersionsAsync(editor.Id, CancellationToken.None);
        Assert.AreEqual(61, history.Count);
        Assert.AreEqual(61, history[0].VersionNumber);
        Assert.AreEqual(1, history[^1].VersionNumber);
        var beforeRestore = await service.GetVersionAsync(editor.Id, history[0].Id, CancellationToken.None);
        Assert.AreEqual(editor.Content, beforeRestore.Content);
    }

    [TestMethod]
    public async Task CreateDocument_PersistsAndCreatesInitialVersion()
    {
        var (db, service, _) = CreateContext();

        var created = await service.CreateDocumentAsync(new CreateDocumentRequest("مقالهٔ آزمون", SampleHtml), CancellationToken.None);

        Assert.AreEqual("مقالهٔ آزمون", created.Title);
        Assert.AreEqual(SampleHtml, created.Content);
        Assert.AreEqual(4, created.WordCount);
        Assert.AreEqual(1, await db.DocumentVersions.CountAsync());

        var list = await service.GetDocumentsAsync(new DocumentListQuery(), CancellationToken.None);
        Assert.AreEqual(1, list.Count);
        Assert.IsFalse(list[0].Preview.Contains('<'));
    }

    [TestMethod]
    public async Task GetDocuments_DoesNotExposeOtherUsersDocuments()
    {
        var (db, service, _) = CreateContext();
        var created = await service.CreateDocumentAsync(new CreateDocumentRequest("سند من", SampleHtml), CancellationToken.None);

        var stranger = TestDb.AddUser(db, "stranger", "Passw0rd!");
        await db.SaveChangesAsync();
        var strangerService = CreateService(db, stranger.Id);

        var list = await strangerService.GetDocumentsAsync(new DocumentListQuery(), CancellationToken.None);
        Assert.AreEqual(0, list.Count);

        await Assert.ThrowsExceptionAsync<NotFoundException>(
            () => strangerService.GetDocumentAsync(created.Id, CancellationToken.None));
    }

    [TestMethod]
    public async Task GetDocuments_SearchMatchesTitle()
    {
        var (_, service, _) = CreateContext();
        await service.CreateDocumentAsync(new CreateDocumentRequest("گزارش سالانه", "<p>متن</p>"), CancellationToken.None);
        await service.CreateDocumentAsync(new CreateDocumentRequest("یادداشت روزانه", "<p>متن</p>"), CancellationToken.None);

        var found = await service.GetDocumentsAsync(new DocumentListQuery(false, "سالانه"), CancellationToken.None);

        Assert.AreEqual(1, found.Count);
        Assert.AreEqual("گزارش سالانه", found[0].Title);
    }

    [TestMethod]
    public async Task DeleteDocument_MovesToTrashAndRestores()
    {
        var (_, service, _) = CreateContext();
        var created = await service.CreateDocumentAsync(new CreateDocumentRequest("قابل حذف", SampleHtml), CancellationToken.None);

        await service.DeleteDocumentAsync(created.Id, permanent: false, CancellationToken.None);

        Assert.AreEqual(0, (await service.GetDocumentsAsync(new DocumentListQuery(), CancellationToken.None)).Count);
        Assert.AreEqual(1, (await service.GetDocumentsAsync(new DocumentListQuery(Trash: true), CancellationToken.None)).Count);

        await service.RestoreDocumentAsync(created.Id, CancellationToken.None);

        Assert.AreEqual(1, (await service.GetDocumentsAsync(new DocumentListQuery(), CancellationToken.None)).Count);
        Assert.AreEqual(0, (await service.GetDocumentsAsync(new DocumentListQuery(Trash: true), CancellationToken.None)).Count);
    }

    [TestMethod]
    public async Task DeleteDocument_PermanentRequiresTrashFirst()
    {
        var (_, service, _) = CreateContext();
        var created = await service.CreateDocumentAsync(new CreateDocumentRequest("سند", SampleHtml), CancellationToken.None);

        await Assert.ThrowsExceptionAsync<ConflictException>(
            () => service.DeleteDocumentAsync(created.Id, permanent: true, CancellationToken.None));

        await service.DeleteDocumentAsync(created.Id, permanent: false, CancellationToken.None);
        await service.DeleteDocumentAsync(created.Id, permanent: true, CancellationToken.None);

        Assert.AreEqual(0, (await service.GetDocumentsAsync(new DocumentListQuery(Trash: true), CancellationToken.None)).Count);
    }

    [TestMethod]
    public async Task Analyze_PersistsSuggestionsWithMatchingOffsets()
    {
        var (_, service, _) = CreateContext();
        var created = await service.CreateDocumentAsync(new CreateDocumentRequest("تحلیل", SampleHtml), CancellationToken.None);

        var analysis = await service.AnalyzeAsync(created.Id, CancellationToken.None);

        Assert.IsTrue(analysis.Suggestions.Count > 0);
        Assert.IsTrue(analysis.OverallScore < 100);
        Assert.AreEqual(4, analysis.Categories.Count);

        var plain = "می خواهم كتاب بخوانم.";
        foreach (var suggestion in analysis.Suggestions)
        {
            Assert.AreEqual(
                suggestion.OriginalText,
                plain.Substring(suggestion.StartOffset, suggestion.EndOffset - suggestion.StartOffset));
        }
    }

    [TestMethod]
    public async Task AcceptSuggestion_AppliesNewContentAndReanalyzes()
    {
        var (_, service, _) = CreateContext();
        var created = await service.CreateDocumentAsync(new CreateDocumentRequest("پذیرش", SampleHtml), CancellationToken.None);
        var analysis = await service.AnalyzeAsync(created.Id, CancellationToken.None);

        var suggestion = analysis.Suggestions.First(s => s.RuleId == "halfspace.mi-prefix");
        var plain = "می خواهم كتاب بخوانم.";
        var updated = plain
            .Remove(suggestion.StartOffset, suggestion.EndOffset - suggestion.StartOffset)
            .Insert(suggestion.StartOffset, suggestion.SuggestedText);

        var decision = await service.DecideSuggestionAsync(
            created.Id,
            suggestion.Id,
            accept: true,
            new DecideSuggestionRequest($"<p>{updated}</p>"),
            CancellationToken.None);

        Assert.AreEqual(SuggestionStatus.Accepted, decision.Suggestion.Status);
        Assert.IsFalse(decision.Suggestions.Any(s => s.RuleId == "halfspace.mi-prefix"));

        var saved = await service.GetDocumentAsync(created.Id, CancellationToken.None);
        Assert.IsTrue(saved.Content.Contains("می\u200Cخواهم"));
    }

    [TestMethod]
    public async Task DismissSuggestion_KeepsContentAndRecordsStatus()
    {
        var (db, service, _) = CreateContext();
        var created = await service.CreateDocumentAsync(new CreateDocumentRequest("رد", SampleHtml), CancellationToken.None);
        var analysis = await service.AnalyzeAsync(created.Id, CancellationToken.None);
        var suggestion = analysis.Suggestions[0];

        var decision = await service.DecideSuggestionAsync(
            created.Id,
            suggestion.Id,
            accept: false,
            new DecideSuggestionRequest(null),
            CancellationToken.None);

        Assert.AreEqual(SuggestionStatus.Dismissed, decision.Suggestion.Status);
        Assert.AreEqual(SuggestionStatus.Dismissed, await db.DocumentSuggestions
            .Where(s => s.Id == suggestion.Id)
            .Select(s => s.Status)
            .SingleAsync());
    }

    [TestMethod]
    public async Task RestoreVersion_BringsBackPreviousContent()
    {
        var (_, service, _) = CreateContext();
        var created = await service.CreateDocumentAsync(new CreateDocumentRequest("نسخه‌ها", "<p>متن اولیه</p>"), CancellationToken.None);

        var versions = await service.GetVersionsAsync(created.Id, CancellationToken.None);
        Assert.AreEqual(1, versions.Count);

        await service.UpdateDocumentAsync(created.Id, new UpdateDocumentRequest(null, "<p>متن دوم</p>", null), CancellationToken.None);

        var restored = await service.RestoreVersionAsync(created.Id, versions[0].Id, CancellationToken.None);
        Assert.AreEqual("<p>متن اولیه</p>", restored.Content);

        var history = await service.GetVersionsAsync(created.Id, CancellationToken.None);
        Assert.IsTrue(history.Count >= 2);
    }

    [TestMethod]
    public async Task UpdateDocument_ClearsStaleSuggestions()
    {
        var (db, service, _) = CreateContext();
        var created = await service.CreateDocumentAsync(new CreateDocumentRequest("به‌روزرسانی", SampleHtml), CancellationToken.None);
        await service.AnalyzeAsync(created.Id, CancellationToken.None);
        Assert.IsTrue(await db.DocumentSuggestions.AnyAsync());

        await service.UpdateDocumentAsync(created.Id, new UpdateDocumentRequest(null, "<p>متن تازه</p>", null), CancellationToken.None);

        Assert.IsFalse(await db.DocumentSuggestions.AnyAsync());
    }

    [TestMethod]
    public async Task Upload_DocxExtractsHtmlAndSetsTitle()
    {
        var (_, service, _) = CreateContext();
        using var stream = new MemoryStream(Encoding.UTF8.GetBytes("docx"));

        var created = await service.UploadDocumentAsync("گزارش ماهانه.docx", stream.Length, stream, CancellationToken.None);

        Assert.AreEqual("گزارش ماهانه", created.Title);
        Assert.IsTrue(created.Content.Contains("متن آزمایشی"));
    }

    [TestMethod]
    public async Task Upload_UnsupportedExtension_IsRejected()
    {
        var (_, service, _) = CreateContext();
        using var stream = new MemoryStream(Encoding.UTF8.GetBytes("pdf"));

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.UploadDocumentAsync("file.pdf", stream.Length, stream, CancellationToken.None));
    }

    [TestMethod]
    public async Task Rewrite_FormalMode_RemovesColloquialWords()
    {
        var (_, service, _) = CreateContext();
        var created = await service.CreateDocumentAsync(
            new CreateDocumentRequest("بازنویسی", "<p>این کار می‌شه انجام داد.</p>"),
            CancellationToken.None);

        var result = await service.RewriteAsync(created.Id, new RewriteRequest("formal", null), CancellationToken.None);

        Assert.AreEqual("local-rules", result.Provider);
        Assert.IsFalse(result.RewrittenText.Contains("می‌شه"));
        Assert.IsTrue(result.RewrittenText.Contains("می‌شود"));
    }

    [TestMethod]
    public async Task GetInsights_ReturnsSimilarityAndAiEstimate()
    {
        var (_, service, _) = CreateContext();
        var first = await service.CreateDocumentAsync(
            new CreateDocumentRequest("اول", "<p>مدیریت زمان یکی از مهارت‌های کلیدی در محیط کار امروز است.</p>"),
            CancellationToken.None);

        await service.CreateDocumentAsync(
            new CreateDocumentRequest("دوم", "<p>مدیریت زمان یکی از مهارت‌های کلیدی در محیط کار امروز به شمار می‌رود.</p>"),
            CancellationToken.None);

        var insights = await service.GetInsightsAsync(first.Id, CancellationToken.None);

        Assert.AreEqual(1, insights.Similarity.Matches.Count);
        Assert.IsTrue(insights.Similarity.Matches[0].Similarity > 0);
        Assert.IsFalse(string.IsNullOrWhiteSpace(insights.AiDetection.Note));
    }
}
