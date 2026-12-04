using QalamAkhar.Domain.Common;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Domain.Entities;

/// <summary>
/// یک پیشنهاد ویرایشی روی بازه‌ای از متن اصلی چانک.
/// آفست‌ها نسبت به <see cref="BookChunk.OriginalText"/> محاسبه می‌شوند؛
/// هنگام پذیرش، متن ویراستهٔ چانک از نو با اعمال همهٔ پیشنهادهای پذیرفته‌شده (از انتها به آغاز) بازسازی می‌شود
/// تا آفست پیشنهادهای دیگر جابه‌جا نشود.
/// </summary>
public class ChunkSuggestion : AuditableEntity
{
    /// <summary>چانک مالک پیشنهاد.</summary>
    public Guid BookChunkId { get; set; }

    /// <summary>دستهٔ پیشنهاد (صحت، وضوح، جذابیت، لحن).</summary>
    public SuggestionCategory Category { get; set; }

    /// <summary>وضعیت بررسی پیشنهاد توسط کاربر.</summary>
    public SuggestionStatus Status { get; set; } = SuggestionStatus.Pending;

    /// <summary>آفست شروع بازه در متن اصلی چانک (شامل می‌شود).</summary>
    public int StartOffset { get; set; }

    /// <summary>آفست پایان بازه در متن اصلی چانک (شامل نمی‌شود).</summary>
    public int EndOffset { get; set; }

    /// <summary>متن اصلی دچار اشکال.</summary>
    public string OriginalText { get; set; } = string.Empty;

    /// <summary>متن پیشنهادی جایگزین.</summary>
    public string SuggestedText { get; set; } = string.Empty;

    /// <summary>توضیح فارسی دلیل پیشنهاد.</summary>
    public string Explanation { get; set; } = string.Empty;

    /// <summary>چانک مالک.</summary>
    public BookChunk? BookChunk { get; set; }
}
