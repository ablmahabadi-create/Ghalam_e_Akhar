using QalamAkhar.Domain.Common;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Domain.Entities;

/// <summary>
/// یک پیشنهاد ویرایشی مشخص روی بازه‌ای از متن سادهٔ سند.
/// آفست‌ها نسبت به متن سادهٔ استخراج‌شده از محتوای HTML محاسبه می‌شوند.
/// </summary>
public class DocumentSuggestion : AuditableEntity
{
    /// <summary>سند مرتبط.</summary>
    public Guid DocumentId { get; set; }

    /// <summary>دستهٔ پیشنهاد (صحت، وضوح، جذابیت، لحن).</summary>
    public SuggestionCategory Category { get; set; }

    /// <summary>وضعیت بررسی پیشنهاد.</summary>
    public SuggestionStatus Status { get; set; } = SuggestionStatus.Pending;

    /// <summary>درجهٔ اهمیت پیشنهاد.</summary>
    public SuggestionSeverity Severity { get; set; } = SuggestionSeverity.Medium;

    /// <summary>عنوان کوتاه پیشنهاد برای کارت رابط کاربری.</summary>
    public string Title { get; set; } = string.Empty;

    /// <summary>شناسهٔ قاعدهٔ تولیدکننده (برای تحلیل و اشکال‌زدایی).</summary>
    public string RuleId { get; set; } = string.Empty;

    /// <summary>آفست شروع بازه در متن ساده (شامل می‌شود).</summary>
    public int StartOffset { get; set; }

    /// <summary>آفست پایان بازه در متن ساده (شامل نمی‌شود).</summary>
    public int EndOffset { get; set; }

    /// <summary>متن اصلی دچار اشکال.</summary>
    public string OriginalText { get; set; } = string.Empty;

    /// <summary>متن پیشنهادی جایگزین (ممکن است خالی باشد یعنی حذف).</summary>
    public string SuggestedText { get; set; } = string.Empty;

    /// <summary>توضیح فارسی دلیل پیشنهاد.</summary>
    public string Explanation { get; set; } = string.Empty;

    /// <summary>سند مرتبط.</summary>
    public Document? Document { get; set; }
}
