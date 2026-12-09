using QalamAkhar.Application.Features.Documents.DTOs;

namespace QalamAkhar.Application.Features.Documents.Services;

/// <summary>پارامترهای فهرست اسناد.</summary>
public sealed record DocumentListQuery(bool Trash = false, string? Search = null);

/// <summary>
/// قرارداد سرویس اسناد: مدیریت چرخهٔ عمر سند، نسخه‌ها، پیشنهادها و تحلیل.
/// همهٔ عملیات بر پایهٔ مالکیت کاربر جاری محدود می‌شوند.
/// </summary>
public interface IDocumentService
{
    /// <summary>فهرست اسناد کاربر با جستجو و فیلتر سطل زباله.</summary>
    Task<IReadOnlyList<DocumentSummaryDto>> GetDocumentsAsync(DocumentListQuery query, CancellationToken cancellationToken);

    /// <summary>آخرین نسخه‌های ثبت‌شده در همهٔ اسناد کاربر.</summary>
    Task<IReadOnlyList<DocumentVersionSummaryDto>> GetRecentVersionsAsync(int take, CancellationToken cancellationToken);

    /// <summary>جزئیات یک سند.</summary>
    Task<DocumentDetailDto> GetDocumentAsync(Guid documentId, CancellationToken cancellationToken);

    Task<DocumentDetailDto> OpenBookChunkAsync(Guid bookId, Guid chunkId, CancellationToken cancellationToken);

    /// <summary>ایجاد سند جدید.</summary>
    Task<DocumentDetailDto> CreateDocumentAsync(CreateDocumentRequest request, CancellationToken cancellationToken);

    /// <summary>ایجاد سند از فایل docx یا txt.</summary>
    Task<DocumentDetailDto> UploadDocumentAsync(string fileName, long length, Stream stream, CancellationToken cancellationToken);

    /// <summary>خروجی docx سند.</summary>
    Task<DocumentFileDto> DownloadDocumentAsync(Guid documentId, CancellationToken cancellationToken);

    /// <summary>به‌روزرسانی عنوان، محتوا یا اهداف سند.</summary>
    Task<DocumentDetailDto> UpdateDocumentAsync(Guid documentId, UpdateDocumentRequest request, CancellationToken cancellationToken);

    /// <summary>حذف نرم (سطل زباله) یا حذف دائمی سند.</summary>
    Task DeleteDocumentAsync(Guid documentId, bool permanent, CancellationToken cancellationToken);

    /// <summary>بازگردانی سند از سطل زباله.</summary>
    Task<DocumentDetailDto> RestoreDocumentAsync(Guid documentId, CancellationToken cancellationToken);

    /// <summary>تاریخچهٔ نسخه‌های یک سند.</summary>
    Task<IReadOnlyList<DocumentVersionSummaryDto>> GetVersionsAsync(Guid documentId, CancellationToken cancellationToken);

    /// <summary>محتوای کامل یک نسخهٔ تاریخی.</summary>
    Task<DocumentVersionDetailDto> GetVersionAsync(Guid documentId, Guid versionId, CancellationToken cancellationToken);

    /// <summary>بازگردانی سند به یک نسخهٔ تاریخی.</summary>
    Task<DocumentDetailDto> RestoreVersionAsync(Guid documentId, Guid versionId, CancellationToken cancellationToken, string? expectedContent = null, Guid? expectedRevision = null);

    /// <summary>تحلیل سند و ذخیرهٔ پیشنهادها و امتیاز.</summary>
    Task<AnalysisResponseDto> AnalyzeAsync(Guid documentId, CancellationToken cancellationToken);

    /// <summary>پذیرش یا رد یک پیشنهاد.</summary>
    Task<SuggestionDecisionDto> DecideSuggestionAsync(
        Guid documentId,
        Guid suggestionId,
        bool accept,
        DecideSuggestionRequest request,
        CancellationToken cancellationToken);

    /// <summary>بازنویسی متن سند.</summary>
    Task<RewriteResponseDto> RewriteAsync(Guid documentId, RewriteRequest request, CancellationToken cancellationToken);

    /// <summary>سنجه‌های شباهت و متن ماشینی.</summary>
    Task<InsightsDto> GetInsightsAsync(Guid documentId, CancellationToken cancellationToken);
}
