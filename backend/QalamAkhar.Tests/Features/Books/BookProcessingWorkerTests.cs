using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Application.Features.Books.Proofreading;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;
using QalamAkhar.Infrastructure.BackgroundProcessing;
using QalamAkhar.Infrastructure.Documents;
using QalamAkhar.Infrastructure.Persistence;

namespace QalamAkhar.Tests.Features.Books;

/// <summary>
/// ذخیره‌ساز آزمایشی کتاب در حافظه (جایگزین LocalBookFileStorage).
/// </summary>
internal sealed class InMemoryBookFileStorage : IBookFileStorage
{
    private readonly Dictionary<string, byte[]> _files = [];

    public string Save(Guid bookId, string fileName, Stream content, CancellationToken cancellationToken = default)
    {
        using var buffer = new MemoryStream();
        content.CopyTo(buffer);
        return SaveBytes(bookId, buffer.ToArray());
    }

    public string SaveBytes(Guid bookId, byte[] bytes)
    {
        var path = $"mem://{bookId}.docx";
        _files[path] = bytes;
        return path;
    }

    public Stream Open(string storedPath) =>
        _files.TryGetValue(storedPath, out var bytes)
            ? new MemoryStream(bytes, writable: false)
            : throw new FileNotFoundException(storedPath);

    public void Delete(string storedPath) => _files.Remove(storedPath);
}

/// <summary>
/// آزمون‌های کارگر پردازش کتاب: چانک‌بندی، تولید پیشنهاد، بازیابی راه‌اندازی و شکست.
/// </summary>
[TestClass]
public sealed class BookProcessingWorkerTests
{
    private const string SampleBookText = "اين فصل اول است. كتاب نمی خواهد بماند.";

    private static byte[] BuildSimpleDocx()
    {
        using var stream = new MemoryStream();
        using (var package = DocumentFormat.OpenXml.Packaging.WordprocessingDocument.Create(
                   stream, DocumentFormat.OpenXml.WordprocessingDocumentType.Document))
        {
            var mainPart = package.AddMainDocumentPart();
            var body = new DocumentFormat.OpenXml.Wordprocessing.Body();
            mainPart.Document = new DocumentFormat.OpenXml.Wordprocessing.Document(body);

            var heading = new DocumentFormat.OpenXml.Wordprocessing.Paragraph(
                new DocumentFormat.OpenXml.Wordprocessing.ParagraphProperties(
                    new DocumentFormat.OpenXml.Wordprocessing.ParagraphStyleId { Val = "Heading1" }),
                new DocumentFormat.OpenXml.Wordprocessing.Run(
                    new DocumentFormat.OpenXml.Wordprocessing.Text("فصل آزمایشی")));
            body.Append(heading);
            body.Append(new DocumentFormat.OpenXml.Wordprocessing.Paragraph(
                new DocumentFormat.OpenXml.Wordprocessing.Run(
                    new DocumentFormat.OpenXml.Wordprocessing.Text(SampleBookText))));

            mainPart.Document.Save();
        }

        return stream.ToArray();
    }

    private static Guid SeedUploadedBook(AppDbContext db)
    {
        var bookId = Guid.NewGuid();
        db.BookDocuments.Add(new BookDocument
        {
            Id = bookId,
            UserId = Guid.NewGuid(),
            Title = "کتاب آزمایشی",
            OriginalFilePath = $"mem://{bookId}.docx",
            OriginalFileName = "book.docx",
            Status = BookDocumentStatus.Uploaded
        });
        db.SaveChanges();
        return bookId;
    }

    private static BookProcessingWorker CreateWorker(
        AppDbContext db,
        InMemoryBookFileStorage storage,
        IReadOnlyList<ITextProofreader>? proofreaders = null) =>
        new(
            new BookProcessingChannel(),
            new TestScopeFactory(db),
            new DocxBookChunker(),
            storage,
            proofreaders ?? [new PersianBasicProofreader()],
            NullLogger<BookProcessingWorker>.Instance);

    private sealed class TestScopeFactory(AppDbContext db) : IServiceScopeFactory
    {
        public IServiceScope CreateScope() => new TestScope(db);
    }

    private sealed class TestScope(AppDbContext db) : IServiceScope
    {
        public IServiceProvider ServiceProvider { get; } = new TestServiceProvider(db);

        public void Dispose()
        {
        }
    }

    private sealed class TestServiceProvider(AppDbContext db) : IServiceProvider
    {
        public object? GetService(Type serviceType) =>
            serviceType == typeof(IApplicationDbContext) || serviceType == typeof(AppDbContext)
                ? db
                : null;
    }

    [TestMethod]
    public async Task ProcessAsync_WithUploadedBook_ShouldChunkCompleteAndProduceSuggestions()
    {
        using var db = TestDb.Create();
        var bookId = SeedUploadedBook(db);
        var storage = new InMemoryBookFileStorage();
        storage.SaveBytes(bookId, BuildSimpleDocx());
        var worker = CreateWorker(db, storage);

        await worker.ProcessAsync(bookId);

        var book = await db.BookDocuments.SingleAsync(b => b.Id == bookId);
        Assert.AreEqual(BookDocumentStatus.Ready, book.Status);
        Assert.AreEqual(1, book.TotalChunks);
        Assert.AreEqual(1, book.ProcessedChunks);
        Assert.IsNull(book.ErrorMessage);

        var chunk = await db.BookChunks.SingleAsync(c => c.BookDocumentId == bookId);
        Assert.AreEqual(BookChunkStatus.Completed, chunk.Status);
        Assert.AreEqual("فصل آزمایشی", chunk.ChapterTitle);
        Assert.AreEqual(chunk.OriginalText, chunk.EditedText);
        Assert.IsNotNull(chunk.ProcessedAt);
        Assert.IsTrue(chunk.WordCount > 0);

        var suggestions = await db.ChunkSuggestions.Where(s => s.BookChunkId == chunk.Id).ToListAsync();
        Assert.IsTrue(suggestions.Count >= 3, "متن نمونه دارای ي، ك و «نمی خواهد» است و باید پیشنهاد بدهد.");
        Assert.IsTrue(suggestions.All(s => s.Status == SuggestionStatus.Pending));
    }

    [TestMethod]
    public async Task StartAsyncRecovery_WithInterruptedProcessing_ShouldResetStuckChunksAndFinish()
    {
        using var db = TestDb.Create();
        var bookId = SeedUploadedBook(db);
        var storage = new InMemoryBookFileStorage();
        storage.SaveBytes(bookId, BuildSimpleDocx());
        var worker = CreateWorker(db, storage);

        // شبیه‌سازی وضعیت نیمه‌کاره پس از قطعی: چانک‌بندی انجام شده و چانک در Processing مانده است.
        var chunk = new BookChunk
        {
            BookDocumentId = bookId,
            ChunkIndex = 0,
            ChapterTitle = "فصل آزمایشی",
            OriginalText = SampleBookText,
            WordCount = 8,
            ElementMappingJson = "[0,1]",
            Status = BookChunkStatus.Processing
        };
        db.BookChunks.Add(chunk);
        var book = await db.BookDocuments.SingleAsync(b => b.Id == bookId);
        book.TotalChunks = 1;
        book.Status = BookDocumentStatus.Processing;
        await db.SaveChangesAsync();

        await worker.RecoverInterruptedAsync();

        var recoveredChunk = await db.BookChunks.SingleAsync(c => c.Id == chunk.Id);
        Assert.AreEqual(BookChunkStatus.Pending, recoveredChunk.Status);

        // پس از بازیابی، پردازش باید ادامه یابد و کتاب آماده شود.
        await worker.ProcessAsync(bookId);

        var finished = await db.BookDocuments.SingleAsync(b => b.Id == bookId);
        Assert.AreEqual(BookDocumentStatus.Ready, finished.Status);
        Assert.AreEqual(1, finished.ProcessedChunks);
    }

    [TestMethod]
    public async Task StartAsyncRecovery_WithInterruptedChunking_ShouldDeletePartialChunksAndRebuild()
    {
        using var db = TestDb.Create();
        var bookId = SeedUploadedBook(db);
        var storage = new InMemoryBookFileStorage();
        storage.SaveBytes(bookId, BuildSimpleDocx());
        var worker = CreateWorker(db, storage);

        // شبیه‌سازی قطع در میان چانک‌بندی: چانک ناقص با وضعیت Chunking مانده است.
        db.BookChunks.Add(new BookChunk
        {
            BookDocumentId = bookId,
            ChunkIndex = 0,
            ChapterTitle = "ناقص",
            OriginalText = "نیمه‌کاره",
            ElementMappingJson = "[0]",
            Status = BookChunkStatus.Pending
        });
        var book = await db.BookDocuments.SingleAsync(b => b.Id == bookId);
        book.Status = BookDocumentStatus.Chunking;
        await db.SaveChangesAsync();

        await worker.RecoverInterruptedAsync();

        var recoveredBook = await db.BookDocuments.SingleAsync(b => b.Id == bookId);
        Assert.AreEqual(BookDocumentStatus.Uploaded, recoveredBook.Status);
        Assert.AreEqual(0, recoveredBook.TotalChunks);
        Assert.AreEqual(0, await db.BookChunks.CountAsync(c => c.BookDocumentId == bookId));

        // پردازش دوباره باید چانک‌بندی را از نو انجام دهد.
        await worker.ProcessAsync(bookId);

        var finished = await db.BookDocuments.SingleAsync(b => b.Id == bookId);
        Assert.AreEqual(BookDocumentStatus.Ready, finished.Status);
        Assert.AreEqual(1, finished.TotalChunks);
    }

    [TestMethod]
    public async Task ProcessAsync_WithThrowingProofreader_ShouldMarkBookFailed()
    {
        using var db = TestDb.Create();
        var bookId = SeedUploadedBook(db);
        var storage = new InMemoryBookFileStorage();
        storage.SaveBytes(bookId, BuildSimpleDocx());
        var worker = CreateWorker(db, storage, [new ThrowingProofreader()]);

        await worker.ProcessAsync(bookId);

        var book = await db.BookDocuments.SingleAsync(b => b.Id == bookId);
        Assert.AreEqual(BookDocumentStatus.Failed, book.Status);
        Assert.IsNotNull(book.ErrorMessage);

        var chunk = await db.BookChunks.SingleAsync(c => c.BookDocumentId == bookId);
        Assert.AreEqual(BookChunkStatus.Failed, chunk.Status);
    }

    private sealed class ThrowingProofreader : ITextProofreader
    {
        public string Name => "throwing";

        public IReadOnlyList<ProofreadSuggestionDraft> Proofread(string text) =>
            throw new InvalidOperationException("موتور آزمایشی همیشه شکست می‌خورد.");
    }
}
