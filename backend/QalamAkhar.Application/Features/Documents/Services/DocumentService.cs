using System.Text;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Documents.Analysis;
using QalamAkhar.Application.Features.Documents.DTOs;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Documents.Services;

/// <summary>
/// پیاده‌سازی سرویس اسناد: چرخهٔ عمر سند، نسخه‌برداری، تحلیل و تصمیم روی پیشنهادها.
/// هر متد ابتدا مالکیت سند را بررسی می‌کند تا کاربران به اسناد یکدیگر دسترسی نداشته باشند.
/// </summary>
public sealed class DocumentService : IDocumentService
{
    private const int MaxVersionsPerDocument = 60;
    private const int PreviewLength = 180;
    private const int MaxInsightCandidates = 120;
    private const long MaxUploadBytes = 15 * 1024 * 1024;
    private const string DefaultTitle = "سند بدون عنوان";
    private const string EmptyDocumentHtml = "<p></p>";

    private static readonly TimeSpan VersionInterval = TimeSpan.FromMinutes(3);

    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IDateTime _dateTime;
    private readonly IDocumentAnalysisService _analysis;
    private readonly IDocxProcessor _docx;
    private readonly IRewriteService _rewrite;
    private readonly IValidator<CreateDocumentRequest> _createValidator;
    private readonly IValidator<UpdateDocumentRequest> _updateValidator;
    private readonly IValidator<RewriteRequest> _rewriteValidator;

    /// <summary>ساخت سرویس اسناد.</summary>
    public DocumentService(
        IApplicationDbContext db,
        ICurrentUserService currentUser,
        IDateTime dateTime,
        IDocumentAnalysisService analysis,
        IDocxProcessor docx,
        IRewriteService rewrite,
        IValidator<CreateDocumentRequest> createValidator,
        IValidator<UpdateDocumentRequest> updateValidator,
        IValidator<RewriteRequest> rewriteValidator)
    {
        _db = db;
        _currentUser = currentUser;
        _dateTime = dateTime;
        _analysis = analysis;
        _docx = docx;
        _rewrite = rewrite;
        _createValidator = createValidator;
        _updateValidator = updateValidator;
        _rewriteValidator = rewriteValidator;
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<DocumentSummaryDto>> GetDocumentsAsync(DocumentListQuery query, CancellationToken cancellationToken)
    {
        var userId = RequireUserId();

        var source = _db.Documents
            .IgnoreQueryFilters()
            .Where(d => d.UserId == userId && d.BookChunkId == null && d.IsDeleted == query.Trash);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            source = source.Where(d =>
                d.Title.ToLower().Contains(term) || d.Content.ToLower().Contains(term));
        }

        var items = await source
            .OrderByDescending(d => d.UpdatedAt ?? d.CreatedAt)
            .Take(300)
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        return items.Select(MapSummary).ToList();
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<DocumentVersionSummaryDto>> GetRecentVersionsAsync(int take, CancellationToken cancellationToken)
    {
        var userId = RequireUserId();
        var limit = Math.Clamp(take, 1, 200);

        var documentIds = await _db.Documents
            .IgnoreQueryFilters()
            .Where(d => d.UserId == userId && d.BookChunkId == null)
            .Select(d => d.Id)
            .ToListAsync(cancellationToken);

        var versions = await _db.DocumentVersions
            .Where(v => documentIds.Contains(v.DocumentId))
            .OrderByDescending(v => v.CreatedAt)
            .Take(limit)
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        var titles = await _db.Documents
            .IgnoreQueryFilters()
            .Where(d => documentIds.Contains(d.Id))
            .Select(d => new { d.Id, d.Title })
            .ToDictionaryAsync(d => d.Id, d => d.Title, cancellationToken);

        return versions
            .Select(v => new DocumentVersionSummaryDto(
                v.Id,
                v.DocumentId,
                titles.GetValueOrDefault(v.DocumentId, DefaultTitle),
                v.VersionNumber,
                v.WordCount,
                v.OverallScore,
                v.ChangeNote,
                v.CreatedAt))
            .ToList();
    }

    /// <inheritdoc />
    public async Task<DocumentDetailDto> GetDocumentAsync(Guid documentId, CancellationToken cancellationToken)
    {
        var userId = RequireUserId();

        var document = await AccessibleDocuments()
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == documentId && d.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("سند موردنظر یافت نشد.");

        var suggestions = await LoadPendingSuggestionsAsync(document.Id, cancellationToken);
        return MapDetail(document, suggestions);
    }

    public async Task<DocumentDetailDto> OpenBookChunkAsync(Guid bookId, Guid chunkId, CancellationToken cancellationToken)
    {
        var userId = RequireUserId();
        var chunk = await _db.BookChunks
            .Include(item => item.BookDocument)
            .SingleOrDefaultAsync(item => item.Id == chunkId && item.BookDocumentId == bookId &&
                item.BookDocument!.UserId == userId && item.BookDocument.Status == BookDocumentStatus.Ready,
                cancellationToken)
            ?? throw new NotFoundException("چانک آمادهٔ ویرایش یافت نشد.");

        var document = await AccessibleDocuments()
            .SingleOrDefaultAsync(item => item.BookChunkId == chunkId && item.UserId == userId, cancellationToken);

        if (document is null)
        {
            var content = HtmlText.FromPlainText(chunk.EditedText ?? chunk.OriginalText);
            document = new Document
            {
                BookChunkId = chunk.Id,
                UserId = userId,
                Title = string.IsNullOrWhiteSpace(chunk.ChapterTitle) ? chunk.BookDocument!.Title : chunk.ChapterTitle,
                Content = content,
                WordCount = PersianText.CountWords(HtmlText.ToPlainText(content))
            };

            _db.Documents.Add(document);
            try
            {
                await _db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException)
            {
                _db.Documents.Remove(document);
                var existing = await AccessibleDocuments()
                    .AsNoTracking()
                    .SingleOrDefaultAsync(item => item.BookChunkId == chunkId && item.UserId == userId, cancellationToken);
                if (existing is null)
                {
                    throw;
                }

                return MapDetail(existing, await LoadPendingSuggestionsAsync(existing.Id, cancellationToken));
            }

            await CreateVersionAsync(document, "شروع ویرایش چانک", force: true, cancellationToken);
        }

        return MapDetail(document, await LoadPendingSuggestionsAsync(document.Id, cancellationToken));
    }

    /// <inheritdoc />
    public async Task<DocumentDetailDto> CreateDocumentAsync(CreateDocumentRequest request, CancellationToken cancellationToken)
    {
        await _createValidator.ValidateAndThrowAsync(request, cancellationToken);

        var userId = RequireUserId();
        var title = string.IsNullOrWhiteSpace(request.Title) ? DefaultTitle : request.Title.Trim();
        var content = string.IsNullOrWhiteSpace(request.Content) ? EmptyDocumentHtml : NormalizeHtml(request.Content);

        var document = new Document
        {
            UserId = userId,
            Title = title,
            Content = content,
            WordCount = PersianText.CountWords(HtmlText.ToPlainText(content)),
            OverallScore = 0,
            GoalsJson = null
        };

        _db.Documents.Add(document);
        await _db.SaveChangesAsync(cancellationToken);

        await CreateVersionAsync(document, "ایجاد سند", force: true, cancellationToken);

        return MapDetail(document, []);
    }

    /// <inheritdoc />
    public async Task<DocumentDetailDto> UploadDocumentAsync(string fileName, long length, Stream stream, CancellationToken cancellationToken)
    {
        if (length <= 0)
        {
            throw new ValidationException("فایل ارسالی خالی است.");
        }

        if (length > MaxUploadBytes)
        {
            throw new ValidationException("حجم فایل باید کمتر از ۱۵ مگابایت باشد.");
        }

        var extension = Path.GetExtension(fileName).ToLowerInvariant();
        if (extension is not (".docx" or ".txt"))
        {
            throw new ValidationException("فقط فایل‌های docx و txt پشتیبانی می‌شوند.");
        }

        using var buffer = new MemoryStream();
        await stream.CopyToAsync(buffer, cancellationToken);
        buffer.Position = 0;

        string html;
        if (extension == ".docx")
        {
            html = _docx.ExtractHtml(buffer);
        }
        else
        {
            using var reader = new StreamReader(buffer, Encoding.UTF8, detectEncodingFromByteOrderMarks: true);
            var text = await reader.ReadToEndAsync(cancellationToken);
            html = HtmlText.FromPlainText(text);
        }

        var plain = HtmlText.ToPlainText(html);
        if (string.IsNullOrWhiteSpace(plain))
        {
            throw new ValidationException("متنی در فایل انتخاب‌شده پیدا نشد.");
        }

        var userId = RequireUserId();
        var title = Path.GetFileNameWithoutExtension(fileName);
        if (string.IsNullOrWhiteSpace(title))
        {
            title = DefaultTitle;
        }

        var document = new Document
        {
            UserId = userId,
            Title = title.Length > 300 ? title[..300] : title,
            Content = html,
            WordCount = PersianText.CountWords(plain),
            OverallScore = 0
        };

        _db.Documents.Add(document);
        await _db.SaveChangesAsync(cancellationToken);

        await CreateVersionAsync(document, "بارگذاری فایل", force: true, cancellationToken);

        return MapDetail(document, []);
    }

    /// <inheritdoc />
    public async Task<DocumentFileDto> DownloadDocumentAsync(Guid documentId, CancellationToken cancellationToken)
    {
        var userId = RequireUserId();

        var document = await AccessibleDocuments()
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == documentId && d.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("سند موردنظر یافت نشد.");

        var bytes = _docx.CreateDocx(document.Title, document.Content);
        return new DocumentFileDto(
            SanitizeFileName(document.Title) + ".docx",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            bytes);
    }

    /// <inheritdoc />
    public async Task<DocumentDetailDto> UpdateDocumentAsync(Guid documentId, UpdateDocumentRequest request, CancellationToken cancellationToken)
    {
        await _updateValidator.ValidateAndThrowAsync(request, cancellationToken);

        var document = await LoadOwnedAsync(documentId, cancellationToken);
        var contentChanged = false;

        if (request.Content is not null && document.BookChunkId is not null)
        {
            EnsureExpectedContent(document, request.ExpectedContent, request.ExpectedRevision);
        }

        if (request.Title is not null)
        {
            var title = request.Title.Trim();
            if (title.Length == 0)
            {
                throw new ValidationException("عنوان سند نمی‌تواند خالی باشد.");
            }

            document.Title = title;
        }

        if (request.Content is not null)
        {
            var content = NormalizeHtml(request.Content);
            if (!string.Equals(content, document.Content, StringComparison.Ordinal))
            {
                document.Content = content;
                document.ContentRevision = Guid.NewGuid();
                document.WordCount = PersianText.CountWords(HtmlText.ToPlainText(content));
                contentChanged = true;
            }
        }

        if (request.Goals is not null)
        {
            document.GoalsJson = DocumentGoalsCodec.ToJson(request.Goals);
        }

        await _db.SaveChangesAsync(cancellationToken);

        if (contentChanged)
        {
            await RemoveSuggestionsAsync(document.Id, cancellationToken);
            await _db.SaveChangesAsync(cancellationToken);
            await CreateVersionAsync(document, "ذخیرهٔ خودکار", force: false, cancellationToken);
        }

        var suggestions = await LoadPendingSuggestionsAsync(document.Id, cancellationToken);
        return MapDetail(document, suggestions);
    }

    /// <inheritdoc />
    public async Task DeleteDocumentAsync(Guid documentId, bool permanent, CancellationToken cancellationToken)
    {
        var userId = RequireUserId();

        var document = await _db.Documents
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(d => d.Id == documentId && d.UserId == userId && d.BookChunkId == null, cancellationToken)
            ?? throw new NotFoundException("سند موردنظر یافت نشد.");

        if (permanent)
        {
            if (!document.IsDeleted)
            {
                throw new ConflictException("برای حذف دائمی، ابتدا سند را به سطل زباله ببرید.");
            }

            _db.Documents.Remove(document);
        }
        else
        {
            if (document.IsDeleted)
            {
                return;
            }

            document.IsDeleted = true;
            document.DeletedAt = _dateTime.UtcNow;
        }

        await _db.SaveChangesAsync(cancellationToken);
    }

    /// <inheritdoc />
    public async Task<DocumentDetailDto> RestoreDocumentAsync(Guid documentId, CancellationToken cancellationToken)
    {
        var userId = RequireUserId();

        var document = await _db.Documents
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(d => d.Id == documentId && d.UserId == userId && d.BookChunkId == null, cancellationToken)
            ?? throw new NotFoundException("سند موردنظر یافت نشد.");

        if (document.IsDeleted)
        {
            document.IsDeleted = false;
            document.DeletedAt = null;
            await _db.SaveChangesAsync(cancellationToken);
        }

        var suggestions = await LoadPendingSuggestionsAsync(document.Id, cancellationToken);
        return MapDetail(document, suggestions);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<DocumentVersionSummaryDto>> GetVersionsAsync(Guid documentId, CancellationToken cancellationToken)
    {
        var document = await LoadOwnedAsync(documentId, cancellationToken);

        var versions = await _db.DocumentVersions
            .Where(v => v.DocumentId == document.Id)
            .OrderByDescending(v => v.VersionNumber)
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        return versions
            .Select(v => new DocumentVersionSummaryDto(
                v.Id,
                v.DocumentId,
                document.Title,
                v.VersionNumber,
                v.WordCount,
                v.OverallScore,
                v.ChangeNote,
                v.CreatedAt))
            .ToList();
    }

    /// <inheritdoc />
    public async Task<DocumentVersionDetailDto> GetVersionAsync(Guid documentId, Guid versionId, CancellationToken cancellationToken)
    {
        var document = await LoadOwnedAsync(documentId, cancellationToken);

        var version = await _db.DocumentVersions
            .AsNoTracking()
            .FirstOrDefaultAsync(v => v.Id == versionId && v.DocumentId == document.Id, cancellationToken)
            ?? throw new NotFoundException("نسخهٔ موردنظر یافت نشد.");

        return new DocumentVersionDetailDto(
            version.Id,
            version.DocumentId,
            document.Title,
            version.VersionNumber,
            version.Title,
            version.Content,
            HtmlText.ToPlainText(version.Content),
            version.WordCount,
            version.OverallScore,
            version.ChangeNote,
            version.CreatedAt);
    }

    /// <inheritdoc />
    public async Task<DocumentDetailDto> RestoreVersionAsync(Guid documentId, Guid versionId, CancellationToken cancellationToken, string? expectedContent = null, Guid? expectedRevision = null)
    {
        var document = await LoadOwnedAsync(documentId, cancellationToken);
        if (document.BookChunkId is not null)
        {
            EnsureExpectedContent(document, expectedContent, expectedRevision);
        }

        var version = await _db.DocumentVersions
            .FirstOrDefaultAsync(v => v.Id == versionId && v.DocumentId == document.Id, cancellationToken)
            ?? throw new NotFoundException("نسخهٔ موردنظر یافت نشد.");

        await CreateVersionAsync(document, "پیش از بازگردانی نسخه", force: true, cancellationToken);

        document.Title = version.Title;
        document.Content = version.Content;
        document.ContentRevision = Guid.NewGuid();
        document.GoalsJson = version.GoalsJson;
        document.WordCount = version.WordCount;
        document.OverallScore = version.OverallScore;

        await _db.SaveChangesAsync(cancellationToken);
        await RemoveSuggestionsAsync(document.Id, cancellationToken);
        await _db.SaveChangesAsync(cancellationToken);

        var suggestions = await LoadPendingSuggestionsAsync(document.Id, cancellationToken);
        return MapDetail(document, suggestions);
    }

    /// <inheritdoc />
    public async Task<AnalysisResponseDto> AnalyzeAsync(Guid documentId, CancellationToken cancellationToken)
    {
        var document = await LoadOwnedAsync(documentId, cancellationToken);
        var (result, suggestions) = await ApplyAnalysisAsync(document, cancellationToken);
        await _db.SaveChangesAsync(cancellationToken);

        return _analysis.ToResponse(document.Id, result, suggestions.Select(MapSuggestion).ToList());
    }

    /// <inheritdoc />
    public async Task<SuggestionDecisionDto> DecideSuggestionAsync(
        Guid documentId,
        Guid suggestionId,
        bool accept,
        DecideSuggestionRequest request,
        CancellationToken cancellationToken)
    {
        var document = await LoadOwnedAsync(documentId, cancellationToken);

        var suggestion = await _db.DocumentSuggestions
            .FirstOrDefaultAsync(s => s.Id == suggestionId && s.DocumentId == document.Id, cancellationToken)
            ?? throw new NotFoundException("پیشنهاد موردنظر یافت نشد.");

        if (suggestion.Status != SuggestionStatus.Pending)
        {
            throw new ConflictException("این پیشنهاد قبلاً بررسی شده است.");
        }

        var decision = MapSuggestion(suggestion);

        if (!accept)
        {
            suggestion.Status = SuggestionStatus.Dismissed;
            await _db.SaveChangesAsync(cancellationToken);
            var pending = await LoadPendingSuggestionsAsync(document.Id, cancellationToken);
            return new SuggestionDecisionDto(
                decision with { Status = SuggestionStatus.Dismissed },
                document.OverallScore,
                pending.Select(MapSuggestion).ToList());
        }

        if (!string.IsNullOrWhiteSpace(request.Content))
        {
            if (document.BookChunkId is not null)
            {
                throw new ConflictException("برای ویرایش بخش کتاب از مسیر ذخیرهٔ نسخه‌دار استفاده کنید.");
            }
            document.Content = NormalizeHtml(request.Content);
            document.ContentRevision = Guid.NewGuid();
            document.WordCount = PersianText.CountWords(HtmlText.ToPlainText(document.Content));

            var (result, fresh) = await ApplyAnalysisAsync(document, cancellationToken);
            await _db.SaveChangesAsync(cancellationToken);

            return new SuggestionDecisionDto(
                decision with { Status = SuggestionStatus.Accepted },
                result.OverallScore,
                fresh.Select(MapSuggestion).ToList());
        }

        suggestion.Status = SuggestionStatus.Accepted;
        await _db.SaveChangesAsync(cancellationToken);
        var remaining = await LoadPendingSuggestionsAsync(document.Id, cancellationToken);
        return new SuggestionDecisionDto(
            decision with { Status = SuggestionStatus.Accepted },
            document.OverallScore,
            remaining.Select(MapSuggestion).ToList());
    }

    /// <inheritdoc />
    public async Task<RewriteResponseDto> RewriteAsync(Guid documentId, RewriteRequest request, CancellationToken cancellationToken)
    {
        await _rewriteValidator.ValidateAndThrowAsync(request, cancellationToken);

        var document = await LoadOwnedAsync(documentId, cancellationToken);
        var plain = HtmlText.ToPlainText(document.Content);
        var goals = DocumentGoalsCodec.ToTextGoals(document.GoalsJson);

        return _rewrite.Rewrite(plain, goals, request);
    }

    /// <inheritdoc />
    public async Task<InsightsDto> GetInsightsAsync(Guid documentId, CancellationToken cancellationToken)
    {
        var userId = RequireUserId();

        var document = await AccessibleDocuments()
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == documentId && d.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("سند موردنظر یافت نشد.");

        var others = await AccessibleDocuments()
            .AsNoTracking()
            .Where(d => d.UserId == userId && d.Id != document.Id && !d.IsDeleted)
            .OrderByDescending(d => d.UpdatedAt ?? d.CreatedAt)
            .Take(MaxInsightCandidates)
            .Select(d => new { d.Id, d.Title, d.Content })
            .ToListAsync(cancellationToken);

        var plain = HtmlText.ToPlainText(document.Content);
        var candidates = others.Select(d => (d.Id, d.Title, HtmlText.ToPlainText(d.Content))).ToList();

        return new InsightsDto(
            DocumentInsightsCalculator.Compare(candidates, plain),
            DocumentInsightsCalculator.EstimateAiLikeness(plain));
    }

    private Guid RequireUserId() =>
        _currentUser.UserId ?? throw new ForbiddenAccessException();

    private IQueryable<Document> AccessibleDocuments() =>
        _db.Documents.Where(document => document.BookChunkId == null ||
            (document.BookChunk!.BookDocument != null && !document.BookChunk.BookDocument.IsDeleted));

    private async Task<Document> LoadOwnedAsync(Guid documentId, CancellationToken cancellationToken)
    {
        var userId = RequireUserId();

        return await AccessibleDocuments()
            .FirstOrDefaultAsync(d => d.Id == documentId && d.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("سند موردنظر یافت نشد.");
    }

    private async Task<(TextAnalysisResult Result, List<DocumentSuggestion> Suggestions)> ApplyAnalysisAsync(
        Document document,
        CancellationToken cancellationToken)
    {
        var plain = HtmlText.ToPlainText(document.Content);
        var goals = DocumentGoalsCodec.ToTextGoals(document.GoalsJson);
        var result = _analysis.Analyze(plain, goals);

        await RemoveSuggestionsAsync(document.Id, cancellationToken);

        var entities = result.Issues.Select(issue => new DocumentSuggestion
        {
            DocumentId = document.Id,
            Category = issue.Category,
            Severity = issue.Severity,
            Status = SuggestionStatus.Pending,
            Title = limit(issue.Title, 200),
            RuleId = limit(issue.RuleId, 80),
            StartOffset = issue.Start,
            EndOffset = issue.End,
            OriginalText = limit(issue.Original, 4000),
            SuggestedText = limit(issue.Replacement, 4000),
            Explanation = limit(issue.Explanation, 1000)
        }).ToList();

        foreach (var entity in entities)
        {
            _db.DocumentSuggestions.Add(entity);
        }

        document.OverallScore = result.OverallScore;
        document.WordCount = result.Metrics.Words;

        return (result, entities);

        static string limit(string value, int max) =>
            value.Length <= max ? value : value[..max];
    }

    private async Task RemoveSuggestionsAsync(Guid documentId, CancellationToken cancellationToken)
    {
        try
        {
            // حذف مستقیم در دیتابیس تا دو تحلیل همزمان با خطای همزمانی EF مواجه نشوند
            // (اگر ردیف‌ها قبلاً حذف شده باشند، ExecuteDelete بی‌صدا ۰ ردیف را حذف می‌کند).
            await _db.DocumentSuggestions
                .Where(s => s.DocumentId == documentId)
                .ExecuteDeleteAsync(cancellationToken);
        }
        catch (Exception ex) when (ex is InvalidOperationException or NotSupportedException)
        {
            // Providerهایی که ExecuteDelete را پشتیبانی نمی‌کنند (مانند InMemory در تست‌ها).
            var existing = await _db.DocumentSuggestions
                .Where(s => s.DocumentId == documentId)
                .ToListAsync(cancellationToken);

            if (existing.Count > 0)
            {
                _db.DocumentSuggestions.RemoveRange(existing);
            }
        }
    }

    private async Task<List<DocumentSuggestion>> LoadPendingSuggestionsAsync(Guid documentId, CancellationToken cancellationToken) =>
        await _db.DocumentSuggestions
            .Where(s => s.DocumentId == documentId && s.Status == SuggestionStatus.Pending)
            .OrderBy(s => s.StartOffset)
            .AsNoTracking()
            .ToListAsync(cancellationToken);

    private async Task CreateVersionAsync(Document document, string note, bool force, CancellationToken cancellationToken)
    {
        var latest = await _db.DocumentVersions
            .Where(v => v.DocumentId == document.Id)
            .OrderByDescending(v => v.VersionNumber)
            .FirstOrDefaultAsync(cancellationToken);

        if (!force && latest is not null &&
            _dateTime.UtcNow - latest.CreatedAt < VersionInterval)
        {
            return;
        }

        if (latest is not null && string.Equals(latest.Content, document.Content, StringComparison.Ordinal))
        {
            return;
        }

        var next = (latest?.VersionNumber ?? 0) + 1;

        _db.DocumentVersions.Add(new DocumentVersion
        {
            DocumentId = document.Id,
            VersionNumber = next,
            Title = document.Title,
            Content = document.Content,
            WordCount = document.WordCount,
            OverallScore = document.OverallScore,
            GoalsJson = document.GoalsJson,
            ChangeNote = note
        });

        await _db.SaveChangesAsync(cancellationToken);
        await TrimVersionsAsync(document.Id, cancellationToken);
    }

    private async Task TrimVersionsAsync(Guid documentId, CancellationToken cancellationToken)
    {
        var extra = await _db.DocumentVersions
            .Where(v => v.DocumentId == documentId)
            .OrderBy(v => v.VersionNumber)
            .Skip(MaxVersionsPerDocument)
            .ToListAsync(cancellationToken);

        if (extra.Count == 0)
        {
            return;
        }

        _db.DocumentVersions.RemoveRange(extra);
        await _db.SaveChangesAsync(cancellationToken);
    }

    private static void EnsureExpectedContent(Document document, string? expectedContent, Guid? expectedRevision)
    {
        if (expectedContent is null || expectedRevision is null || document.ContentRevision != expectedRevision || !string.Equals(document.Content, expectedContent, StringComparison.Ordinal))
        {
            throw new ConflictException("این بخش در جای دیگری تغییر کرده است. متن خود را نگه دارید و پیش از ذخیره، نسخهٔ سرور را بررسی کنید.");
        }
    }

    private static string NormalizeHtml(string content)
    {
        var trimmed = content.Trim();
        if (trimmed.Length == 0)
        {
            return EmptyDocumentHtml;
        }

        return trimmed.Contains('<') ? trimmed : HtmlText.FromPlainText(trimmed);
    }

    private static string SanitizeFileName(string title)
    {
        var invalid = Path.GetInvalidFileNameChars();
        var builder = new StringBuilder(title.Length);

        foreach (var ch in title)
        {
            builder.Append(Array.IndexOf(invalid, ch) >= 0 ? '-' : ch);
        }

        var result = builder.ToString().Trim().Trim('.');
        return result.Length == 0 ? "document" : result;
    }

    private static DocumentSummaryDto MapSummary(Document document)
    {
        var plain = HtmlText.ToPlainText(document.Content).Replace('\n', ' ');
        var preview = plain.Length <= PreviewLength ? plain : plain[..PreviewLength] + "…";

        return new DocumentSummaryDto(
            document.Id,
            document.Title,
            preview.Trim(),
            document.WordCount,
            document.OverallScore,
            document.CreatedAt,
            document.UpdatedAt ?? document.CreatedAt,
            document.DeletedAt);
    }

    private static DocumentDetailDto MapDetail(Document document, IReadOnlyList<DocumentSuggestion> suggestions) =>
        new(
            document.Id,
            document.Title,
            document.Content,
            HtmlText.ToPlainText(document.Content),
            document.WordCount,
            document.OverallScore,
            DocumentGoalsCodec.ToDto(document.GoalsJson),
            document.IsDeleted,
            document.CreatedAt,
            document.UpdatedAt ?? document.CreatedAt,
            suggestions.Select(MapSuggestion).ToList(),
            document.ContentRevision);

    private static SuggestionDto MapSuggestion(DocumentSuggestion suggestion) =>
        new(
            suggestion.Id,
            suggestion.Category,
            SuggestionCategoryInfo.Key(suggestion.Category),
            suggestion.Status,
            suggestion.Severity.ToString(),
            suggestion.Title,
            suggestion.RuleId,
            suggestion.StartOffset,
            suggestion.EndOffset,
            suggestion.OriginalText,
            suggestion.SuggestedText,
            suggestion.Explanation);
}
