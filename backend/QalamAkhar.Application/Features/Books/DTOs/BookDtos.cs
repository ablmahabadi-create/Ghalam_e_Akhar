using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Books.DTOs;

/// <summary>تنظیمات محدود پیشنهادهای محلی و واژه‌های محافظت‌شدهٔ کتاب.</summary>
public sealed record BookStyleGuideDto(bool VirastarEnabled, bool CompoundsEnabled, IReadOnlyList<string> ProtectedTerms, Guid Revision);

/// <summary>ویرایش تنظیمات با شناسهٔ بازبینی دریافتی.</summary>
public sealed record UpdateBookStyleGuideRequest(bool VirastarEnabled, bool CompoundsEnabled, IReadOnlyList<string>? ProtectedTerms, Guid? ExpectedRevision);

/// <summary>خلاصهٔ کتاب پس از بارگذاری.</summary>
public sealed record BookDocumentSummaryDto(
    Guid Id,
    string Title,
    BookDocumentStatus Status,
    int TotalChunks,
    int ProcessedChunks,
    string? ErrorMessage,
    DateTime CreatedAtUtc);

/// <summary>وضعیت پردازش کتاب با درصد پیشرفت.</summary>
public sealed record BookStatusDto(
    Guid Id,
    string Title,
    BookDocumentStatus Status,
    int TotalChunks,
    int ProcessedChunks,
    int ProgressPercent,
    int LastEditedChunkIndex,
    string? ErrorMessage);

/// <summary>یک پیشنهاد ویرایشی چانک.</summary>
public sealed record ChunkSuggestionDto(
    Guid Id,
    SuggestionCategory Category,
    SuggestionStatus Status,
    int StartOffset,
    int EndOffset,
    string OriginalText,
    string SuggestedText,
    string Explanation);

/// <summary>چانک کتاب همراه پیشنهادهایش.</summary>
public sealed record BookChunkDto(
    Guid Id,
    int ChunkIndex,
    string ChapterTitle,
    int WordCount,
    BookChunkStatus Status,
    string OriginalText,
    string? EditedText,
    IReadOnlyList<ChunkSuggestionDto> Suggestions,
    bool IsReviewed = false);

/// <summary>درخواست ثبت آخرین چانک در حال ویرایش.</summary>
public sealed record UpdateProgressRequest(int LastEditedChunkIndex, bool? IsReviewed = null);

/// <summary>نتیجهٔ تصمیم دربارهٔ یک پیشنهاد.</summary>
public sealed record SuggestionDecisionDto(
    Guid SuggestionId,
    SuggestionStatus Status,
    string EditedText);
