using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Application.Features.Books.Proofreading;
using QalamAkhar.Application.Features.Documents.Analysis;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Infrastructure.BackgroundProcessing;

/// <summary>
/// سرویس پس‌زمینهٔ پردازش کتاب‌ها با صف Channel و تک‌خواننده.
/// در StartAsync بازیابی راه‌اندازی انجام می‌شود: چانک‌های گیرکرده در وضعیت Processing
/// به Pending برمی‌گردند، چانک‌های ناقص کتاب‌های Chunking حذف می‌شوند و همهٔ کتاب‌های
/// نیمه‌کاره (Uploaded/Chunking/Processing) دوباره در صف قرار می‌گیرند.
/// پردازش هر چانک در یک ذخیره‌سازی اتمیک انجام می‌شود: وضعیت Completed چانک،
/// پیشنهادهای تولیدشده و افزایش ProcessedChunks کتاب در یک تراکنش ثبت می‌گردند.
/// </summary>
public sealed class BookProcessingWorker : BackgroundService
{
    private readonly BookProcessingChannel _channel;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IBookChunker _chunker;
    private readonly IBookFileStorage _storage;
    private readonly IEnumerable<ITextProofreader> _proofreaders;
    private readonly ILogger<BookProcessingWorker> _logger;

    public BookProcessingWorker(
        BookProcessingChannel channel,
        IServiceScopeFactory scopeFactory,
        IBookChunker chunker,
        IBookFileStorage storage,
        IEnumerable<ITextProofreader> proofreaders,
        ILogger<BookProcessingWorker> logger)
    {
        _channel = channel;
        _scopeFactory = scopeFactory;
        _chunker = chunker;
        _storage = storage;
        _proofreaders = proofreaders;
        _logger = logger;
    }

    /// <summary>اجرای بازیابی راه‌اندازی پیش از آغاز حلقهٔ مصرف صف.</summary>
    public override async Task StartAsync(CancellationToken cancellationToken)
    {
        await RecoverInterruptedAsync(cancellationToken);
        await base.StartAsync(cancellationToken);
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var bookId in _channel.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await ProcessAsync(bookId, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception exception)
            {
                _logger.LogError(exception, "پردازش کتاب {BookId} با خطای غیرمنتظره متوقف شد.", bookId);
            }
        }
    }

    /// <summary>
    /// بازیابی کتاب‌های نیمه‌کاره پس از قطعی فرآیند (Idempotent).
    /// </summary>
    public async Task RecoverInterruptedAsync(CancellationToken cancellationToken = default)
    {
        await using var scope = _scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();

        // چانک‌های گیرکرده در Processing هرگز به Completed نرسیده‌اند؛ به Pending برمی‌گردند.
        var stuckChunks = await db.BookChunks
            .Where(c => c.Status == BookChunkStatus.Processing)
            .ToListAsync(cancellationToken);

        foreach (var chunk in stuckChunks)
        {
            chunk.Status = BookChunkStatus.Pending;
        }

        var interruptedBooks = await db.BookDocuments
            .Where(b => b.Status == BookDocumentStatus.Uploaded ||
                        b.Status == BookDocumentStatus.Chunking ||
                        b.Status == BookDocumentStatus.Processing)
            .ToListAsync(cancellationToken);

        foreach (var book in interruptedBooks)
        {
            if (book.Status == BookDocumentStatus.Chunking)
            {
                // چانک‌بندی اتمیک است؛ اگر شکسته باشد چانک‌های ناقص حذف و از نو ساخته می‌شوند.
                var partialChunks = await db.BookChunks
                    .Where(c => c.BookDocumentId == book.Id)
                    .ToListAsync(cancellationToken);

                db.BookChunks.RemoveRange(partialChunks);
                book.TotalChunks = 0;
                book.ProcessedChunks = 0;
                book.Status = BookDocumentStatus.Uploaded;
            }
        }

        await db.SaveChangesAsync(cancellationToken);

        foreach (var book in interruptedBooks)
        {
            _logger.LogInformation(
                "کتاب {BookId} با وضعیت {Status} برای ادامهٔ پردازش دوباره در صف قرار گرفت.",
                book.Id,
                book.Status);

            _channel.Writer.TryWrite(book.Id);
        }

        if (stuckChunks.Count > 0)
        {
            _logger.LogInformation("{Count} چانک گیرکرده در وضعیت Processing به Pending برگردانده شد.", stuckChunks.Count);
        }
    }

    /// <summary>پردازش کامل یک کتاب: چانک‌بندی در صورت نیاز و پردازش چانک‌های در انتظار.</summary>
    public async Task ProcessAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        await using var scope = _scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();

        var book = await db.BookDocuments
            .Include(b => b.Chunks)
            .SingleOrDefaultAsync(b => b.Id == bookId, cancellationToken);

        if (book is null || book.Status is BookDocumentStatus.Ready or BookDocumentStatus.Failed)
        {
            return;
        }

        if (book.TotalChunks == 0 || book.Chunks.Count == 0)
        {
            await ChunkAsync(book, db, cancellationToken);
            if (book.Status is BookDocumentStatus.Failed)
            {
                return;
            }
        }

        var pendingChunks = await db.BookChunks
            .Where(c => c.BookDocumentId == bookId && c.Status == BookChunkStatus.Pending)
            .OrderBy(c => c.ChunkIndex)
            .ToListAsync(cancellationToken);

        foreach (var chunk in pendingChunks)
        {
            cancellationToken.ThrowIfCancellationRequested();

            // علامت‌گذاری Processing پیش از کار سنگین؛ در صورت قطعی، بازیابی به Pending برمی‌گرداند.
            chunk.Status = BookChunkStatus.Processing;
            await db.SaveChangesAsync(cancellationToken);

            try
            {
                var drafts = new List<ProofreadSuggestionDraft>();
                foreach (var proofreader in _proofreaders)
                {
                    drafts.AddRange(proofreader.Proofread(chunk.OriginalText));
                }

                foreach (var draft in drafts)
                {
                    if (draft.StartOffset < 0 ||
                        draft.EndOffset <= draft.StartOffset ||
                        draft.EndOffset > chunk.OriginalText.Length ||
                        chunk.OriginalText.Substring(draft.StartOffset, draft.EndOffset - draft.StartOffset) != draft.OriginalText)
                    {
                        continue;
                    }

                    db.ChunkSuggestions.Add(new ChunkSuggestion
                    {
                        BookChunkId = chunk.Id,
                        Category = draft.Category,
                        Status = SuggestionStatus.Pending,
                        StartOffset = draft.StartOffset,
                        EndOffset = draft.EndOffset,
                        OriginalText = draft.OriginalText,
                        SuggestedText = draft.SuggestedText,
                        Explanation = draft.Explanation
                    });
                }

                // متن ویراسته آغازاً همان متن اصلی است؛ با پذیرش پیشنهادها بازسازی می‌شود.
                chunk.EditedText = chunk.OriginalText;
                chunk.WordCount = chunk.WordCount > 0 ? chunk.WordCount : CountWords(chunk.OriginalText);
                chunk.Status = BookChunkStatus.Completed;
                chunk.ProcessedAt = DateTime.UtcNow;

                // تراکنش اتمیک: Completed چانک و افزایش ProcessedChunks کتاب همیشه با هم.
                book.ProcessedChunks++;
                await db.SaveChangesAsync(cancellationToken);

                _logger.LogInformation(
                    "چانک {ChunkIndex} کتاب {BookId} پردازش شد؛ {Suggestions} پیشنهاد تولید شد.",
                    chunk.ChunkIndex,
                    bookId,
                    drafts.Count);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                chunk.Status = BookChunkStatus.Failed;
                book.Status = BookDocumentStatus.Failed;
                book.ErrorMessage = "پردازش چانک با خطا مواجه شد: " + exception.Message;
                await db.SaveChangesAsync(cancellationToken);

                _logger.LogError(exception, "پردازش چانک {ChunkIndex} کتاب {BookId} شکست خورد.", chunk.ChunkIndex, bookId);
                return;
            }
        }

        var remaining = await db.BookChunks
            .CountAsync(c => c.BookDocumentId == bookId &&
                (c.Status == BookChunkStatus.Pending || c.Status == BookChunkStatus.Processing), cancellationToken);

        if (remaining == 0 && book.Status == BookDocumentStatus.Processing)
        {
            book.Status = BookDocumentStatus.Ready;
            book.ErrorMessage = null;
            await db.SaveChangesAsync(cancellationToken);

            _logger.LogInformation("کتاب {BookId} آمادهٔ ویرایش شد ({Total} چانک).", bookId, book.TotalChunks);
        }
    }

    private async Task ChunkAsync(BookDocument book, IApplicationDbContext db, CancellationToken cancellationToken)
    {
        book.Status = BookDocumentStatus.Chunking;
        await db.SaveChangesAsync(cancellationToken);

        try
        {
            await using var stream = _storage.Open(book.OriginalFilePath);
            var result = _chunker.Chunk(stream);

            foreach (var draft in result.Chunks)
            {
                db.BookChunks.Add(new BookChunk
                {
                    BookDocumentId = book.Id,
                    ChunkIndex = draft.ChunkIndex,
                    ChapterTitle = draft.ChapterTitle,
                    OriginalText = draft.Text,
                    WordCount = draft.WordCount,
                    ElementMappingJson = draft.ElementMappingJson,
                    Status = BookChunkStatus.Pending
                });
            }

            book.TotalChunks = result.Chunks.Count;
            book.Status = BookDocumentStatus.Processing;
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            book.Status = BookDocumentStatus.Failed;
            book.ErrorMessage = "چانک‌بندی کتاب با خطا مواجه شد: " + exception.Message;
            await db.SaveChangesAsync(cancellationToken);

            _logger.LogError(exception, "چانک‌بندی کتاب {BookId} شکست خورد.", book.Id);
        }
    }

    private static int CountWords(string text) => PersianText.CountWords(text);
}
