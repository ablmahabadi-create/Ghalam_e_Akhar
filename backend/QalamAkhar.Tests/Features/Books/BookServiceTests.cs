using System.Text.Json;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Books.DTOs;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Application.Features.Books.Services;
using QalamAkhar.Application.Features.Books.Validators;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;
using QalamAkhar.Infrastructure.Documents;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Persistence;
using QalamAkhar.Tests.Fakes;

namespace QalamAkhar.Tests.Features.Books;

/// <summary>
/// آزمون‌های سرویس کتاب: تصمیم پیشنهاد، پیشرفت ویرایش و خروجی docx با حفظ ساختار.
/// </summary>
[TestClass]
public sealed class BookServiceTests
{
    private const string ParagraphSeparator = "\n\n";

    private static byte[] BuildDocx(Action<Body> build)
    {
        using var stream = new MemoryStream();
        using (var package = WordprocessingDocument.Create(stream, WordprocessingDocumentType.Document))
        {
            var mainPart = package.AddMainDocumentPart();
            var body = new Body();
            mainPart.Document = new DocumentFormat.OpenXml.Wordprocessing.Document(body);
            build(body);
            mainPart.Document.Save();
        }

        return stream.ToArray();
    }

    private static string CurrentUserId => "11111111-1111-1111-1111-111111111111";

    private static (BookService Service, AppDbContext Db, InMemoryBookFileStorage Storage) CreateService()
    {
        var db = TestDb.Create();
        var storage = new InMemoryBookFileStorage();
        var service = new BookService(
            db,
            new FakeCurrentUser(Guid.Parse(CurrentUserId)),
            new DateTimeService(),
            storage,
            new DocxBookExporter(),
            new BookProcessingChannel(),
            new UpdateProgressRequestValidator());

        return (service, db, storage);
    }

    private static async Task<(Guid BookId, Guid ChunkId)> SeedChunkedBookAsync(
        AppDbContext db,
        InMemoryBookFileStorage storage,
        byte[] docx)
    {
        var bookId = Guid.NewGuid();
        var storagePath = storage.SaveBytes(bookId, docx);

        var book = new BookDocument
        {
            Id = bookId,
            UserId = Guid.Parse(CurrentUserId),
            Title = "کتاب آزمایشی",
            OriginalFilePath = storagePath,
            OriginalFileName = "book.docx",
            TotalChunks = 1,
            ProcessedChunks = 1,
            Status = BookDocumentStatus.Ready
        };

        db.BookDocuments.Add(book);

        // متن چانک مطابق خروجی واقعی چانک‌بند: دو پاراگراف با جداکننده.
        var chunk = new BookChunk
        {
            BookDocumentId = bookId,
            ChunkIndex = 0,
            ChapterTitle = "فصل آزمایشی",
            OriginalText = $"اين جملهٔ اول است.{ParagraphSeparator}كتاب در حال ویرایش است.",
            EditedText = null,
            WordCount = 10,
            ElementMappingJson = "[0,1]",
            Status = BookChunkStatus.Completed
        };

        db.BookChunks.Add(chunk);

        db.ChunkSuggestions.Add(new ChunkSuggestion
        {
            BookChunkId = chunk.Id,
            Category = SuggestionCategory.Correctness,
            Status = SuggestionStatus.Pending,
            StartOffset = 1,
            EndOffset = 2,
            OriginalText = "ي",
            SuggestedText = "ی",
            Explanation = "اصلاح حرف عربی."
        });

        db.ChunkSuggestions.Add(new ChunkSuggestion
        {
            BookChunkId = chunk.Id,
            Category = SuggestionCategory.Correctness,
            Status = SuggestionStatus.Pending,
            StartOffset = 20,
            EndOffset = 21,
            OriginalText = "ك",
            SuggestedText = "ک",
            Explanation = "اصلاح حرف عربی."
        });

        await db.SaveChangesAsync();
        return (book.Id, chunk.Id);
    }

    [TestMethod]
    public async Task Upload_TwoBooksBySameUser_KeepDistinctOriginalFiles()
    {
        var (service, db, storage) = CreateService();
        using (db)
        {
            var firstBytes = BuildDocx(body => body.Append(new Paragraph(new Run(new Text("کتاب اول")))));
            var secondBytes = BuildDocx(body => body.Append(new Paragraph(new Run(new Text("کتاب دوم")))));
            var first = await service.UploadAsync("اول.docx", firstBytes.Length, new MemoryStream(firstBytes));
            var second = await service.UploadAsync("دوم.docx", secondBytes.Length, new MemoryStream(secondBytes));
            var firstRecord = await db.BookDocuments.SingleAsync(book => book.Id == first.Id);
            var secondRecord = await db.BookDocuments.SingleAsync(book => book.Id == second.Id);
            Assert.AreNotEqual(firstRecord.OriginalFilePath, secondRecord.OriginalFilePath);
            using var a = new MemoryStream();
            using var b = new MemoryStream();
            storage.Open(firstRecord.OriginalFilePath).CopyTo(a);
            storage.Open(secondRecord.OriginalFilePath).CopyTo(b);
            CollectionAssert.AreEqual(firstBytes, a.ToArray());
            CollectionAssert.AreEqual(secondBytes, b.ToArray());
        }
    }

    [TestMethod]
    public async Task StyleGuide_IsBookScopedValidatedAndRejectsStaleRevision()
    {
        var (service, db, storage) = CreateService();
        using (db)
        {
            var (bookId, _) = await SeedChunkedBookAsync(db, storage, BuildDocx(body => body.Append(new Paragraph(new Run(new Text("نمونه"))))));
            var defaults = await service.GetStyleGuideAsync(bookId);
            Assert.IsTrue(defaults.VirastarEnabled);
            Assert.IsTrue(defaults.CompoundsEnabled);
            Assert.AreEqual(0, defaults.ProtectedTerms.Count);
            var saved = await service.UpdateStyleGuideAsync(bookId, new UpdateBookStyleGuideRequest(false, true, new[] { " نام خاص ", "نام خاص" }, defaults.Revision));
            Assert.AreNotEqual(defaults.Revision, saved.Revision);
            Assert.IsFalse(saved.VirastarEnabled);
            CollectionAssert.AreEqual(new[] { "نام خاص" }, saved.ProtectedTerms.ToArray());
            var (secondBookId, _) = await SeedChunkedBookAsync(db, storage, BuildDocx(body => body.Append(new Paragraph(new Run(new Text("کتاب دوم"))))));
            var secondGuide = await service.GetStyleGuideAsync(secondBookId);
            Assert.IsTrue(secondGuide.VirastarEnabled);
            Assert.AreEqual(0, secondGuide.ProtectedTerms.Count);
            db.ChangeTracker.Clear();
            var loaded = await service.GetStyleGuideAsync(bookId);
            Assert.AreEqual(saved.Revision, loaded.Revision);
            CollectionAssert.AreEqual(new[] { "نام خاص" }, loaded.ProtectedTerms.ToArray());
            await Assert.ThrowsExceptionAsync<ConflictException>(() => service.UpdateStyleGuideAsync(bookId, new UpdateBookStyleGuideRequest(true, true, Array.Empty<string>(), defaults.Revision)));
            await Assert.ThrowsExceptionAsync<ValidationException>(() => service.UpdateStyleGuideAsync(bookId, new UpdateBookStyleGuideRequest(true, true, new[] { "دو\nخط" }, loaded.Revision)));
            var other = new BookService(db, new FakeCurrentUser(Guid.NewGuid()), new DateTimeService(), storage, new DocxBookExporter(), new BookProcessingChannel(), new UpdateProgressRequestValidator());
            await Assert.ThrowsExceptionAsync<NotFoundException>(() => other.GetStyleGuideAsync(bookId));
            await Assert.ThrowsExceptionAsync<NotFoundException>(() => other.UpdateStyleGuideAsync(bookId, new UpdateBookStyleGuideRequest(true, true, Array.Empty<string>(), loaded.Revision)));
        }
    }

    [TestMethod]
    public async Task DecideSuggestion_Accept_ShouldRebuildEditedTextWithoutBreakingOtherOffsets()
    {
        var (service, db, storage) = CreateService();
        var docx = BuildDocx(body =>
        {
            body.Append(new Paragraph(new Run(new Text("اين جملهٔ اول است."))));
            body.Append(new Paragraph(new Run(new Text("كتاب در حال ویرایش است."))));
        });
        var (bookId, chunkId) = await SeedChunkedBookAsync(db, storage, docx);

        var suggestion = await db.ChunkSuggestions.SingleAsync(s => s.BookChunkId == chunkId && s.StartOffset == 1);
        var decision = await service.DecideSuggestionAsync(bookId, chunkId, suggestion.Id, accept: true);

        Assert.AreEqual(SuggestionStatus.Accepted, decision.Status);
        Assert.AreEqual($"این جملهٔ اول است.{ParagraphSeparator}كتاب در حال ویرایش است.", decision.EditedText);

        // متن ویراسته در پایگاه داده هم ذخیره شده باشد.
        var chunk = await db.BookChunks.SingleAsync(c => c.Id == chunkId);
        Assert.AreEqual(decision.EditedText, chunk.EditedText);

        // پذیرش پیشنهاد دوم روی آفست پیش از خودش باید بدون تداخل کار کند.
        var second = await db.ChunkSuggestions.SingleAsync(s => s.BookChunkId == chunkId && s.StartOffset == 20);
        var decision2 = await service.DecideSuggestionAsync(bookId, chunkId, second.Id, accept: true);
        Assert.AreEqual($"این جملهٔ اول است.{ParagraphSeparator}کتاب در حال ویرایش است.", decision2.EditedText);
    }

    [TestMethod]
    public async Task DecideSuggestion_Accept_ShouldWorkForChunkOpenedInEditor()
    {
        var (service, db, storage) = CreateService();
        var docx = BuildDocx(body => body.Append(new Paragraph(new Run(new Text("متن آزمایشی")))));
        var (bookId, chunkId) = await SeedChunkedBookAsync(db, storage, docx);
        db.Documents.Add(new QalamAkhar.Domain.Entities.Document
        {
            BookChunkId = chunkId,
            UserId = Guid.Parse(CurrentUserId),
            Title = "فصل آزمایشی",
            Content = "<p>متن آزمایشی</p>"
        });
        await db.SaveChangesAsync();

        var suggestion = await db.ChunkSuggestions.FirstAsync(item => item.BookChunkId == chunkId);
        var decision = await service.DecideSuggestionAsync(bookId, chunkId, suggestion.Id, accept: true);

        Assert.AreEqual(SuggestionStatus.Accepted, decision.Status);
    }

    [TestMethod]
    public async Task DecideSuggestion_Dismiss_ShouldKeepTextUnchanged()
    {
        var (service, db, storage) = CreateService();
        var docx = BuildDocx(body =>
        {
            body.Append(new Paragraph(new Run(new Text("اين جملهٔ اول است."))));
            body.Append(new Paragraph(new Run(new Text("كتاب در حال ویرایش است."))));
        });
        var (bookId, chunkId) = await SeedChunkedBookAsync(db, storage, docx);

        var suggestion = await db.ChunkSuggestions.SingleAsync(s => s.BookChunkId == chunkId && s.StartOffset == 1);
        var decision = await service.DecideSuggestionAsync(bookId, chunkId, suggestion.Id, accept: false);

        Assert.AreEqual(SuggestionStatus.Dismissed, decision.Status);
        Assert.AreEqual($"اين جملهٔ اول است.{ParagraphSeparator}كتاب در حال ویرایش است.", decision.EditedText);
    }

    [TestMethod]
    public async Task DecideSuggestion_WithForeignBook_ShouldThrowNotFound()
    {
        var (service, db, storage) = CreateService();
        var docx = BuildDocx(body => body.Append(new Paragraph(new Run(new Text("اين است.")))));
        var (bookId, chunkId) = await SeedChunkedBookAsync(db, storage, docx);

        // کاربر دیگری سعی می‌کند به کتاب دسترسی پیدا کند.
        var service2 = new BookService(
            db,
            new FakeCurrentUser(Guid.NewGuid()),
            new DateTimeService(),
            storage,
            new DocxBookExporter(),
            new BookProcessingChannel(),
            new UpdateProgressRequestValidator());

        var suggestion = await db.ChunkSuggestions.SingleAsync(s => s.BookChunkId == chunkId && s.StartOffset == 1);

        await Assert.ThrowsExceptionAsync<NotFoundException>(
            () => service2.DecideSuggestionAsync(bookId, chunkId, suggestion.Id, accept: true));
    }

    [TestMethod]
    public async Task UpdateProgress_WithOutOfRangeIndex_ShouldThrowValidation()
    {
        var (service, db, storage) = CreateService();
        var docx = BuildDocx(body => body.Append(new Paragraph(new Run(new Text("اين است.")))));
        var (bookId, _) = await SeedChunkedBookAsync(db, storage, docx);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.UpdateProgressAsync(bookId, new(5)));

        var status = await service.UpdateProgressAsync(bookId, new(0));
        Assert.AreEqual(0, status.LastEditedChunkIndex);
    }

    [TestMethod]
    public async Task Export_ShouldReplaceOnlyEditedParagraphsAndKeepStructure()
    {
        var (service, db, storage) = CreateService();
        var docx = BuildDocx(body =>
        {
            // پاراگراف ویراستهٔ نخست با دو Run (بولد + عادی).
            var paragraph = new Paragraph();
            paragraph.Append(new Run(
                new RunProperties(new Bold()),
                new Text("اين") { Space = SpaceProcessingModeValues.Preserve }));
            paragraph.Append(new Run(new Text(" جملهٔ اول است.") { Space = SpaceProcessingModeValues.Preserve }));
            body.Append(paragraph);

            body.Append(new Paragraph(new Run(new Text("كتاب در حال ویرایش است."))));

            // جدول و پاراگراف پایانی: پس از خروجی باید دست‌نخورده بمانند.
            var cell = new TableCell(new Paragraph(new Run(new Text("متن جدول"))));
            body.Append(new Table(new TableRow(cell)));
            body.Append(new Paragraph(new Run(new Text("پاراگراف پایانی دست‌نخورده."))));
        });
        var (bookId, chunkId) = await SeedChunkedBookAsync(db, storage, docx);

        // پیشنهاد سوم برای پاراگراف جدول — نباید پذیرفته شود چون جدول نباید تغییر کند؛ در واقع
        // آفست‌ها به متن چانک اشاره دارند و جدول در متن چانک نیست (متن چانک دو پاراگراف بدنه است).
        var first = await db.ChunkSuggestions.SingleAsync(s => s.BookChunkId == chunkId && s.StartOffset == 1);
        var second = await db.ChunkSuggestions.SingleAsync(s => s.BookChunkId == chunkId && s.StartOffset == 20);
        await service.DecideSuggestionAsync(bookId, chunkId, first.Id, accept: true);
        await service.DecideSuggestionAsync(bookId, chunkId, second.Id, accept: true);

        var (content, fileName, contentType) = await service.ExportAsync(bookId);

        Assert.IsTrue(fileName.EndsWith(".docx"));
        Assert.AreEqual("application/vnd.openxmlformats-officedocument.wordprocessingml.document", contentType);

        using var stream = new MemoryStream(content);
        using var package = WordprocessingDocument.Open(stream, false);
        var body = package.MainDocumentPart!.Document!.Body!;

        var paragraphs = body.Descendants<Paragraph>().ToList();

        // پاراگراف نخست: متن ویراسته در همان پاراگراف و قالب بولد نخستین Run حفظ شده است.
        Assert.AreEqual("این جملهٔ اول است.", paragraphs[0].InnerText);
        Assert.IsNotNull(paragraphs[0].Descendants<Run>().First().RunProperties?.Bold);

        // پاراگراف دوم: متن ویراستهٔ دوم.
        Assert.AreEqual("کتاب در حال ویرایش است.", paragraphs[1].InnerText);

        // جدول: متن آن عیناً مانده و ساختار جدول حفظ شده است.
        var table = body.Elements<Table>().Single();
        Assert.AreEqual("متن جدول", table.Descendants<Paragraph>().First().InnerText);
        Assert.AreEqual("متن جدول", paragraphs[2].InnerText);

        // پاراگراف پایانی: کاملاً دست‌خورده.
        Assert.AreEqual("پاراگراف پایانی دست‌نخورده.", paragraphs[3].InnerText);

        // هیچ پاراگرافی اضافه یا کم نشده باشد.
        Assert.AreEqual(4, paragraphs.Count);
    }

    [TestMethod]
    public async Task Export_SharedLegacyOriginalPath_IsRejectedEvenWhenOtherBookIsInTrash()
    {
        var (service, db, storage) = CreateService();
        using (db)
        {
            var (bookId, _) = await SeedChunkedBookAsync(db, storage, BuildDocx(body => body.Append(new Paragraph(new Run(new Text("کتاب"))))));
            var book = await db.BookDocuments.SingleAsync(item => item.Id == bookId);
            db.BookDocuments.Add(new BookDocument
            {
                UserId = book.UserId, Title = "کتاب دیگر", OriginalFilePath = book.OriginalFilePath,
                OriginalFileName = "other.docx", IsDeleted = true, Status = BookDocumentStatus.Ready
            });
            await db.SaveChangesAsync();
            await Assert.ThrowsExceptionAsync<ConflictException>(() => service.ExportAsync(bookId));
        }
    }

    [TestMethod]
    public async Task Export_EditorParagraphCountChange_ReturnsErrorWithoutChangingBook()
    {
        var (service, db, storage) = CreateService();
        using (db)
        {
            var source = BuildDocx(body => { body.Append(new Paragraph(new Run(new Text("اول")))); body.Append(new Paragraph(new Run(new Text("دوم")))); });
            var (bookId, chunkId) = await SeedChunkedBookAsync(db, storage, source);
            var html = "<p>اول</p><p>دوم</p><p>بند جدید</p>";
            db.Documents.Add(new QalamAkhar.Domain.Entities.Document { UserId = Guid.Parse(CurrentUserId), BookChunkId = chunkId, Title = "بخش", Content = html });
            await db.SaveChangesAsync();
            await Assert.ThrowsExceptionAsync<ConflictException>(() => service.ExportAsync(bookId));
            Assert.AreEqual(html, (await db.Documents.SingleAsync(d => d.BookChunkId == chunkId)).Content);
        }
    }

    [TestMethod]
    public async Task Export_WithUnchangedChunk_ShouldLeaveParagraphRunsUntouched()
    {
        var (service, db, storage) = CreateService();
        var docx = BuildDocx(body =>
        {
            body.Append(new Paragraph(new Run(new Text("اين جملهٔ اول است."))));
            body.Append(new Paragraph(new Run(new Text("كتاب در حال ویرایش است."))));
        });
        var (bookId, chunkId) = await SeedChunkedBookAsync(db, storage, docx);

        // هر دو پیشنهاد رد می‌شوند؛ خروجی باید عین فایل اصلی باشد.
        foreach (var suggestion in await db.ChunkSuggestions.Where(s => s.BookChunkId == chunkId).ToListAsync())
        {
            await service.DecideSuggestionAsync(bookId, chunkId, suggestion.Id, accept: false);
        }

        var (content, _, _) = await service.ExportAsync(bookId);

        using var stream = new MemoryStream(content);
        using var package = WordprocessingDocument.Open(stream, false);
        var paragraphs = package.MainDocumentPart!.Document!.Body!.Descendants<Paragraph>().ToList();

        Assert.AreEqual("اين جملهٔ اول است.", paragraphs[0].InnerText);
        Assert.AreEqual("كتاب در حال ویرایش است.", paragraphs[1].InnerText);
    }
}
