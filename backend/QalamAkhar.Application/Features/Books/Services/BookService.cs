using System.Text.Json;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Books.DTOs;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Application.Features.Documents.Analysis;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Books.Services;

/// <summary>
/// پیاده‌سازی سرویس خط پردازش کتاب.
/// </summary>
public sealed class BookService : IBookService
{
    private const long MaxUploadBytes = BookUploadLimits.MaxBytes;

    /// <summary>جداساز پاراگراف‌ها در متن چانک.</summary>
    public const string ParagraphSeparator = "\n\n";

    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IDateTime _dateTime;
    private readonly IBookFileStorage _storage;
    private readonly IBookExporter _exporter;
    private readonly BookProcessingChannel _channel;
    private readonly IValidator<UpdateProgressRequest> _progressValidator;

    public BookService(
        IApplicationDbContext db,
        ICurrentUserService currentUser,
        IDateTime dateTime,
        IBookFileStorage storage,
        IBookExporter exporter,
        BookProcessingChannel channel,
        IValidator<UpdateProgressRequest> progressValidator)
    {
        _db = db;
        _currentUser = currentUser;
        _dateTime = dateTime;
        _storage = storage;
        _exporter = exporter;
        _channel = channel;
        _progressValidator = progressValidator;
    }

    /// <inheritdoc />
    public async Task<BookDocumentSummaryDto> UploadAsync(string fileName, long length, Stream stream, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(fileName))
        {
            throw new ValidationException("نام فایل ارسالی نامعتبر است.");
        }

        if (length <= 0)
        {
            throw new ValidationException("فایل ارسالی خالی است.");
        }

        if (length > MaxUploadBytes)
        {
            throw new ValidationException("حجم فایل کتاب باید کمتر از ۱۰۰ مگابایت باشد.");
        }

        var extension = Path.GetExtension(fileName).ToLowerInvariant();
        if (extension is not ".docx")
        {
            throw new ValidationException("برای خط پردازش کتاب فقط فایل docx پشتیبانی می‌شود.");
        }

        var userId = _currentUser.UserId
            ?? throw new UnauthorizedAccessException("شناسایی کاربر انجام نشد.");

        var title = Path.GetFileNameWithoutExtension(fileName).Trim();
        if (string.IsNullOrWhiteSpace(title))
        {
            title = "کتاب بدون عنوان";
        }

        var book = new BookDocument
        {
            UserId = userId,
            Title = title.Length > 300 ? title[..300] : title,
            OriginalFileName = Path.GetFileName(fileName),
            Status = BookDocumentStatus.Uploaded
        };

        // The file belongs to this book, not to the user: a user can upload
        // many books and none may overwrite another book's original file.
        var storedPath = _storage.Save(book.Id, fileName, stream, cancellationToken);
        book.OriginalFilePath = storedPath;
        try
        {
            _db.BookDocuments.Add(book);
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch
        {
            // Only this newly-created book path is eligible for cleanup.
            _storage.Delete(storedPath);
            throw;
        }

        _channel.Writer.TryWrite(book.Id);

        return new BookDocumentSummaryDto(
            book.Id,
            book.Title,
            book.Status,
            book.TotalChunks,
            book.ProcessedChunks,
            book.ErrorMessage,
            book.CreatedAt);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<BookDocumentSummaryDto>> ListAsync(bool trash = false, CancellationToken cancellationToken = default)
    {
        var userId = RequireUserId();

        // فیلتر حذف نرم به‌صورت سراسری اعمال می‌شود؛ برای دیدن سطل زباله آن را نادیده می‌گیریم.
        return await _db.BookDocuments
            .AsNoTracking()
            .IgnoreQueryFilters()
            .Where(b => b.UserId == userId && b.IsDeleted == trash)
            .OrderByDescending(b => b.CreatedAt)
            .Select(b => new BookDocumentSummaryDto(
                b.Id,
                b.Title,
                b.Status,
                b.TotalChunks,
                b.ProcessedChunks,
                b.ErrorMessage,
                b.CreatedAt))
            .ToListAsync(cancellationToken);
    }

    /// <inheritdoc />
    public async Task DeleteAsync(Guid bookId, bool permanent = false, CancellationToken cancellationToken = default)
    {
        var userId = RequireUserId();

        var book = await _db.BookDocuments
            .IgnoreQueryFilters()
            .SingleOrDefaultAsync(b => b.Id == bookId && b.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("کتاب موردنظر یافت نشد.");

        if (permanent)
        {
            if (!book.IsDeleted)
            {
                throw new ConflictException("برای حذف دائمی، ابتدا کتاب را به سطل زباله ببرید.");
            }

            _db.BookDocuments.Remove(book);
        }
        else
        {
            if (book.IsDeleted)
            {
                return;
            }

            book.IsDeleted = true;
            book.DeletedAt = _dateTime.UtcNow;
        }

        await _db.SaveChangesAsync(cancellationToken);
    }

    /// <inheritdoc />
    public async Task RestoreAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        var userId = RequireUserId();

        var book = await _db.BookDocuments
            .IgnoreQueryFilters()
            .SingleOrDefaultAsync(b => b.Id == bookId && b.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("کتاب موردنظر یافت نشد.");

        if (book.IsDeleted)
        {
            book.IsDeleted = false;
            book.DeletedAt = null;
            await _db.SaveChangesAsync(cancellationToken);
        }
    }

    /// <inheritdoc />
    public async Task<BookStatusDto> GetStatusAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        var book = await RequireOwnedBookAsync(bookId, cancellationToken);
        return MapStatus(book);
    }

    private sealed record StoredStyleGuide(bool VirastarEnabled, bool CompoundsEnabled, IReadOnlyList<string> ProtectedTerms);

    private static BookStyleGuideDto MapStyleGuide(BookDocument book)
    {
        var settings = book.StyleGuideJson is null
            ? new StoredStyleGuide(true, true, Array.Empty<string>())
            : JsonSerializer.Deserialize<StoredStyleGuide>(book.StyleGuideJson)
                ?? throw new InvalidOperationException("شیوه‌نامهٔ ذخیره‌شده نامعتبر است.");
        return new BookStyleGuideDto(settings.VirastarEnabled, settings.CompoundsEnabled, settings.ProtectedTerms, book.StyleGuideRevision);
    }

    /// <inheritdoc />
    public async Task<BookStyleGuideDto> GetStyleGuideAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        var book = await RequireOwnedBookAsync(bookId, cancellationToken);
        return MapStyleGuide(book);
    }

    /// <inheritdoc />
    public async Task<BookStyleGuideDto> UpdateStyleGuideAsync(Guid bookId, UpdateBookStyleGuideRequest request, CancellationToken cancellationToken = default)
    {
        var book = await RequireOwnedBookAsync(bookId, cancellationToken);
        // Avoid changing the concurrency token while the background worker is
        // still updating the same book row.
        if (book.Status != BookDocumentStatus.Ready)
            throw new ConflictException("شیوه‌نامه پس از آماده‌شدن کتاب قابل ذخیره است.");
        if (request.ExpectedRevision is null || request.ExpectedRevision != book.StyleGuideRevision)
            throw new ConflictException("شیوه‌نامه تغییر کرده است؛ دوباره آن را دریافت کنید.");
        if (request.ProtectedTerms is null || request.ProtectedTerms.Count > 100 ||
            request.ProtectedTerms.Any(term => string.IsNullOrWhiteSpace(term) || term.Length > 100 || term.Contains('\n') || term.Contains('\r')))
            throw new ValidationException("واژه‌های محافظت‌شده نامعتبرند؛ حداکثر ۱۰۰ مورد، هر مورد حداکثر ۱۰۰ نویسه و یک‌خطی مجاز است.");

        var terms = request.ProtectedTerms.Select(term => term.Trim()).Distinct(StringComparer.Ordinal).ToArray();
        book.StyleGuideJson = JsonSerializer.Serialize(new StoredStyleGuide(request.VirastarEnabled, request.CompoundsEnabled, terms));
        book.StyleGuideRevision = Guid.NewGuid();
        await _db.SaveChangesAsync(cancellationToken);
        return MapStyleGuide(book);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<BookChunkDto>> GetChunksAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        await RequireOwnedBookAsync(bookId, cancellationToken);

        var chunks = await _db.BookChunks
            .AsNoTracking()
            .Where(c => c.BookDocumentId == bookId)
            .OrderBy(c => c.ChunkIndex)
            .ToListAsync(cancellationToken);

        var chunkIds = chunks.Select(c => c.Id).ToList();
        var suggestions = await _db.ChunkSuggestions
            .AsNoTracking()
            .Where(s => chunkIds.Contains(s.BookChunkId))
            .OrderBy(s => s.StartOffset)
            .ToListAsync(cancellationToken);

        var suggestionsByChunk = suggestions.ToLookup(s => s.BookChunkId);

        return chunks.Select(c => new BookChunkDto(
                c.Id,
                c.ChunkIndex,
                c.ChapterTitle,
                c.WordCount,
                c.Status,
                c.OriginalText,
                c.EditedText,
                suggestionsByChunk[c.Id].Select(MapSuggestion).ToList(),
                c.IsReviewed))
            .ToList();
    }

    /// <inheritdoc />
    public async Task<BookStatusDto> UpdateProgressAsync(Guid bookId, UpdateProgressRequest request, CancellationToken cancellationToken = default)
    {
        await _progressValidator.ValidateAndThrowAsync(request, cancellationToken);

        var book = await RequireOwnedBookAsync(bookId, cancellationToken);

        if (book.TotalChunks > 0 && (request.LastEditedChunkIndex < 0 || request.LastEditedChunkIndex >= book.TotalChunks))
        {
            throw new ValidationException("شمارهٔ چانک خارج از محدودهٔ کتاب است.");
        }

        if (request.IsReviewed is bool reviewed)
        {
            var chunk = await _db.BookChunks.SingleOrDefaultAsync(c =>
                c.BookDocumentId == bookId && c.ChunkIndex == request.LastEditedChunkIndex &&
                c.Status == BookChunkStatus.Completed, cancellationToken)
                ?? throw new ValidationException("این بخش هنوز برای بازبینی آماده نیست.");
            chunk.IsReviewed = reviewed;
        }
        book.LastEditedChunkIndex = request.LastEditedChunkIndex;
        await _db.SaveChangesAsync(cancellationToken);

        return MapStatus(book);
    }

    /// <inheritdoc />
    public async Task<SuggestionDecisionDto> DecideSuggestionAsync(Guid bookId, Guid chunkId, Guid suggestionId, bool accept, CancellationToken cancellationToken = default)
    {
        await RequireOwnedBookAsync(bookId, cancellationToken);

        var chunk = await _db.BookChunks
            .SingleOrDefaultAsync(c => c.Id == chunkId && c.BookDocumentId == bookId, cancellationToken);

        if (chunk is null)
        {
            throw new NotFoundException("چانک موردنظر یافت نشد.");
        }

        var suggestion = await _db.ChunkSuggestions
            .SingleOrDefaultAsync(s => s.Id == suggestionId && s.BookChunkId == chunkId, cancellationToken);

        if (suggestion is null)
        {
            throw new NotFoundException("پیشنهاد موردنظر یافت نشد.");
        }

        if (suggestion.Status != SuggestionStatus.Pending)
        {
            throw new ValidationException("این پیشنهاد قبلاً تصمیم‌گیری شده است.");
        }

        // آفست پیشنهادها نسبت به متن اصلی است؛ متن ویراسته از نو از روی همهٔ
        // پیشنهادهای پذیرفته‌شده (از انتها به آغاز) ساخته می‌شود تا آفست‌ها جابه‌جا نشوند.
        suggestion.Status = accept ? SuggestionStatus.Accepted : SuggestionStatus.Dismissed;

        // فهرست پیشنهادهای پذیرفته‌شدهٔ ذخیره‌شده + همین پیشنهاد (تغییر وضعیتش هنوز ذخیره نشده است).
        var accepted = await _db.ChunkSuggestions
            .AsNoTracking()
            .Where(s => s.BookChunkId == chunkId && s.Status == SuggestionStatus.Accepted)
            .ToListAsync(cancellationToken);

        accepted.RemoveAll(s => s.Id == suggestion.Id);
        if (accept)
        {
            accepted.Add(suggestion);
        }

        var applied = accepted
            .OrderByDescending(s => s.StartOffset)
            .ToList();

        var edited = chunk.OriginalText;
        foreach (var acceptedSuggestion in applied)
        {
            if (acceptedSuggestion.EndOffset > edited.Length ||
                acceptedSuggestion.StartOffset < 0 ||
                acceptedSuggestion.StartOffset >= acceptedSuggestion.EndOffset ||
                edited.Substring(acceptedSuggestion.StartOffset, acceptedSuggestion.EndOffset - acceptedSuggestion.StartOffset) != acceptedSuggestion.OriginalText)
            {
                continue;
            }

            edited = edited
                .Remove(acceptedSuggestion.StartOffset, acceptedSuggestion.EndOffset - acceptedSuggestion.StartOffset)
                .Insert(acceptedSuggestion.StartOffset, acceptedSuggestion.SuggestedText);
        }

        chunk.EditedText = edited;
        await _db.SaveChangesAsync(cancellationToken);

        return new SuggestionDecisionDto(suggestion.Id, suggestion.Status, chunk.EditedText);
    }

    /// <inheritdoc />
    public async Task<(byte[] Content, string FileName, string ContentType)> ExportAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        var book = await RequireOwnedBookAsync(bookId, cancellationToken);
        // Historical uploads could point several books at a single file. We
        // cannot know which original survived, so do not produce a misleading export.
        if (await _db.BookDocuments.IgnoreQueryFilters().AnyAsync(other =>
                other.Id != book.Id && other.OriginalFilePath == book.OriginalFilePath, cancellationToken))
            throw new ConflictException("فایل اصلی این کتاب با کتاب دیگری مشترک ثبت شده است و قابل اعتماد نیست. لطفاً فایل اصلی را از پشتیبان بررسی و بازیابی کنید.");

        var chunks = await _db.BookChunks
            .AsNoTracking()
            .Where(chunk => chunk.BookDocumentId == bookId && chunk.Status == BookChunkStatus.Completed)
            .OrderBy(chunk => chunk.ChunkIndex)
            .Select(chunk => new
            {
                chunk.ElementMappingJson,
                chunk.OriginalText,
                chunk.EditedText,
                EditorHtml = _db.Documents.Where(document => document.BookChunkId == chunk.Id)
                    .Select(document => document.Content).FirstOrDefault()
            })
            .ToListAsync(cancellationToken);

        var edits = new List<BookChunkEdit>();
        foreach (var chunk in chunks)
        {
            var originalEditorText = chunk.EditedText ?? chunk.OriginalText;
            var editorChanged = chunk.EditorHtml is not null && chunk.EditorHtml != HtmlText.FromPlainText(originalEditorText);
            var editedText = editorChanged
                ? HtmlText.ToParagraphSeparatedPlainText(chunk.EditorHtml)
                : chunk.EditedText;

            if (editedText is not null)
            {
                edits.Add(new BookChunkEdit(chunk.ElementMappingJson, editedText));
            }
        }

        await using var stream = _storage.Open(book.OriginalFilePath);
        using var buffer = new MemoryStream();
        await stream.CopyToAsync(buffer, cancellationToken);
        buffer.Position = 0;

        // خروجی از کپی فایل اصلی ساخته می‌شود؛ فقط متن پاراگراف‌های ویراسته جایگزین می‌گردد.
        var content = _exporter.Export(buffer, edits);

        var safeTitle = string.Join('_', book.Title.Split(Path.GetInvalidFileNameChars(), StringSplitOptions.RemoveEmptyEntries));
        if (safeTitle.Length > 80)
        {
            safeTitle = safeTitle[..80];
        }

        return (content, $"{safeTitle}-ویرایش‌شده.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    }

    private async Task<BookDocument> RequireOwnedBookAsync(Guid bookId, CancellationToken cancellationToken)
    {
        var book = await _db.BookDocuments
            .SingleOrDefaultAsync(b => b.Id == bookId, cancellationToken);

        if (book is null || book.UserId != _currentUser.UserId)
        {
            // عدم افشای وجود کتابِ دیگران با همان خطای «یافت نشد».
            throw new NotFoundException("کتاب موردنظر یافت نشد.");
        }

        return book;
    }

    private Guid RequireUserId() =>
        _currentUser.UserId
            ?? throw new UnauthorizedAccessException("شناسایی کاربر انجام نشد.");

    private static BookStatusDto MapStatus(BookDocument book) => new(
        book.Id,
        book.Title,
        book.Status,
        book.TotalChunks,
        book.ProcessedChunks,
        book.TotalChunks == 0 ? 0 : (int)Math.Round(book.ProcessedChunks * 100.0 / book.TotalChunks),
        book.LastEditedChunkIndex,
        book.ErrorMessage);

    private static ChunkSuggestionDto MapSuggestion(ChunkSuggestion suggestion) => new(
        suggestion.Id,
        suggestion.Category,
        suggestion.Status,
        suggestion.StartOffset,
        suggestion.EndOffset,
        suggestion.OriginalText,
        suggestion.SuggestedText,
        suggestion.Explanation);
}
