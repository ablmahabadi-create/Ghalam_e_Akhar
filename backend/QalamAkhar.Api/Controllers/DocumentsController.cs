using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Documents.DTOs;
using QalamAkhar.Application.Features.Documents.Services;
using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Api.Controllers;

/// <summary>
/// نقاط پایانی اسناد: فهرست، ایجاد، بارگذاری، دانلود، ویرایش، سطل زباله،
/// نسخه‌ها، تحلیل، تصمیم پیشنهادها و سنجه‌های متنی.
/// تمام نقاط پایانی این کنترلر متعلق به پنل سایت هستند و مجوز مستقل «Site.Access» می‌خواهند.
/// </summary>
[ApiController]
[Route("api/documents")]
[HasPermission(Permissions.SiteAccess)]
public sealed class DocumentsController : ControllerBase
{
    [HttpPost("book-chunks/{bookId:guid}/{chunkId:guid}")]
    public async Task<ActionResult<IApiResponse<DocumentDetailDto>>> OpenBookChunk(
        Guid bookId, Guid chunkId, CancellationToken cancellationToken)
    {
        var result = await _documents.OpenBookChunkAsync(bookId, chunkId, cancellationToken);
        return Ok(ApiResponse<DocumentDetailDto>.Ok(result));
    }

    private const long MaxUploadBytes = 15 * 1024 * 1024;

    private readonly IDocumentService _documents;

    /// <summary>ساخت کنترلر اسناد.</summary>
    public DocumentsController(IDocumentService documents)
    {
        _documents = documents;
    }

    /// <summary>فهرست اسناد کاربر جاری؛ با جستجو و فیلتر سطل زباله.</summary>
    [HttpGet]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<DocumentSummaryDto>>>> GetDocuments(
        [FromQuery] string? search,
        [FromQuery] bool trash,
        CancellationToken cancellationToken)
    {
        var result = await _documents.GetDocumentsAsync(new DocumentListQuery(trash, search), cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<DocumentSummaryDto>>.Ok(result));
    }

    /// <summary>آخرین نسخه‌های ثبت‌شده در همهٔ اسناد کاربر.</summary>
    [HttpGet("versions")]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<DocumentVersionSummaryDto>>>> GetRecentVersions(
        [FromQuery] int take,
        CancellationToken cancellationToken)
    {
        var result = await _documents.GetRecentVersionsAsync(take <= 0 ? 40 : take, cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<DocumentVersionSummaryDto>>.Ok(result));
    }

    /// <summary>جزئیات یک سند همراه پیشنهادهای باز.</summary>
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<IApiResponse<DocumentDetailDto>>> GetDocument(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _documents.GetDocumentAsync(id, cancellationToken);
        return Ok(ApiResponse<DocumentDetailDto>.Ok(result));
    }

    /// <summary>ایجاد سند جدید.</summary>
    [HttpPost]
    public async Task<ActionResult<IApiResponse<DocumentDetailDto>>> CreateDocument(
        [FromBody] CreateDocumentRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _documents.CreateDocumentAsync(request, cancellationToken);
        return Ok(ApiResponse<DocumentDetailDto>.Ok(result, "سند جدید ایجاد شد."));
    }

    /// <summary>بارگذاری فایل docx یا txt و ساخت سند از متن آن.</summary>
    [HttpPost("upload")]
    [RequestSizeLimit(MaxUploadBytes)]
    public async Task<ActionResult<IApiResponse<DocumentDetailDto>>> Upload(
        [FromForm] IFormFile? file,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            return BadRequest(ApiResponse<DocumentDetailDto>.Fail("فایلی برای بارگذاری انتخاب نشده است."));
        }

        await using var stream = file.OpenReadStream();
        var result = await _documents.UploadDocumentAsync(file.FileName, file.Length, stream, cancellationToken);
        return Ok(ApiResponse<DocumentDetailDto>.Ok(result, "فایل با موفقیت بارگذاری شد."));
    }

    /// <summary>خروجی docx سند.</summary>
    [HttpGet("{id:guid}/download")]
    public async Task<IActionResult> Download(Guid id, CancellationToken cancellationToken)
    {
        var file = await _documents.DownloadDocumentAsync(id, cancellationToken);
        return File(file.Content, file.ContentType, file.FileName);
    }

    /// <summary>به‌روزرسانی عنوان، محتوا یا اهداف سند.</summary>
    [HttpPut("{id:guid}")]
    public async Task<ActionResult<IApiResponse<DocumentDetailDto>>> UpdateDocument(
        Guid id,
        [FromBody] UpdateDocumentRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _documents.UpdateDocumentAsync(id, request, cancellationToken);
        return Ok(ApiResponse<DocumentDetailDto>.Ok(result, "سند ذخیره شد."));
    }

    /// <summary>حذف نرم (سطل زباله) یا حذف دائمی سند.</summary>
    [HttpDelete("{id:guid}")]
    public async Task<ActionResult<IApiResponse<object?>>> DeleteDocument(
        Guid id,
        [FromQuery] bool permanent,
        CancellationToken cancellationToken)
    {
        await _documents.DeleteDocumentAsync(id, permanent, cancellationToken);

        var message = permanent ? "سند برای همیشه حذف شد." : "سند به سطل زباله منتقل شد.";
        return Ok(ApiResponse<object?>.Ok(null, message));
    }

    /// <summary>بازگردانی سند از سطل زباله.</summary>
    [HttpPost("{id:guid}/restore")]
    public async Task<ActionResult<IApiResponse<DocumentDetailDto>>> RestoreDocument(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _documents.RestoreDocumentAsync(id, cancellationToken);
        return Ok(ApiResponse<DocumentDetailDto>.Ok(result, "سند بازگردانی شد."));
    }

    /// <summary>تاریخچهٔ نسخه‌های یک سند.</summary>
    [HttpGet("{id:guid}/versions")]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<DocumentVersionSummaryDto>>>> GetVersions(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _documents.GetVersionsAsync(id, cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<DocumentVersionSummaryDto>>.Ok(result));
    }

    /// <summary>محتوای کامل یک نسخهٔ تاریخی.</summary>
    [HttpGet("{id:guid}/versions/{versionId:guid}")]
    public async Task<ActionResult<IApiResponse<DocumentVersionDetailDto>>> GetVersion(
        Guid id,
        Guid versionId,
        CancellationToken cancellationToken)
    {
        var result = await _documents.GetVersionAsync(id, versionId, cancellationToken);
        return Ok(ApiResponse<DocumentVersionDetailDto>.Ok(result));
    }

    /// <summary>بازگردانی سند به یک نسخهٔ تاریخی.</summary>
    [HttpPost("{id:guid}/versions/{versionId:guid}/restore")]
    public async Task<ActionResult<IApiResponse<DocumentDetailDto>>> RestoreVersion(
        Guid id,
        Guid versionId,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] RestoreVersionRequest? request,
        CancellationToken cancellationToken)
    {
        var result = await _documents.RestoreVersionAsync(id, versionId, cancellationToken, request?.ExpectedContent, request?.ExpectedRevision);
        return Ok(ApiResponse<DocumentDetailDto>.Ok(result, "نسخهٔ انتخابی بازگردانی شد."));
    }

    /// <summary>تحلیل سند و تولید پیشنهادها در چهار دسته.</summary>
    [HttpPost("{id:guid}/analyze")]
    public async Task<ActionResult<IApiResponse<AnalysisResponseDto>>> Analyze(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _documents.AnalyzeAsync(id, cancellationToken);
        return Ok(ApiResponse<AnalysisResponseDto>.Ok(result));
    }

    /// <summary>پذیرش یک پیشنهاد و اعمال متن جایگزین.</summary>
    [HttpPost("{id:guid}/suggestions/{suggestionId:guid}/accept")]
    public async Task<ActionResult<IApiResponse<SuggestionDecisionDto>>> AcceptSuggestion(
        Guid id,
        Guid suggestionId,
        [FromBody] DecideSuggestionRequest? request,
        CancellationToken cancellationToken)
    {
        var result = await _documents.DecideSuggestionAsync(
            id,
            suggestionId,
            accept: true,
            request ?? new DecideSuggestionRequest(null),
            cancellationToken);

        return Ok(ApiResponse<SuggestionDecisionDto>.Ok(result, "پیشنهاد پذیرفته شد."));
    }

    /// <summary>رد یک پیشنهاد.</summary>
    [HttpPost("{id:guid}/suggestions/{suggestionId:guid}/dismiss")]
    public async Task<ActionResult<IApiResponse<SuggestionDecisionDto>>> DismissSuggestion(
        Guid id,
        Guid suggestionId,
        CancellationToken cancellationToken)
    {
        var result = await _documents.DecideSuggestionAsync(
            id,
            suggestionId,
            accept: false,
            new DecideSuggestionRequest(null),
            cancellationToken);

        return Ok(ApiResponse<SuggestionDecisionDto>.Ok(result, "پیشنهاد رد شد."));
    }

    /// <summary>بازنویسی متن سند در حالت‌های بهبود، رسمی‌سازی، فشرده‌سازی و خلاصه.</summary>
    [HttpPost("{id:guid}/rewrite")]
    public async Task<ActionResult<IApiResponse<RewriteResponseDto>>> Rewrite(
        Guid id,
        [FromBody] RewriteRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _documents.RewriteAsync(id, request, cancellationToken);
        return Ok(ApiResponse<RewriteResponseDto>.Ok(result));
    }

    /// <summary>سنجه‌های شباهت درون‌کتابخانه‌ای و نشانه‌های متن ماشینی.</summary>
    [HttpGet("{id:guid}/insights")]
    public async Task<ActionResult<IApiResponse<InsightsDto>>> GetInsights(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _documents.GetInsightsAsync(id, cancellationToken);
        return Ok(ApiResponse<InsightsDto>.Ok(result));
    }
}
