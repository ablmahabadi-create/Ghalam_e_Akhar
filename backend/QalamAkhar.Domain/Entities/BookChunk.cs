using QalamAkhar.Domain.Common;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Domain.Entities;

/// <summary>
/// یک چانک (بخش) از کتاب؛ مرز چانک‌ها بر اساس Heading 1/2 و در صورت بلند بودن فصل
/// در مرز پاراگراف تعیین می‌شود و هرگز میان جمله یا پاراگراف شکسته نمی‌شود.
/// <see cref="ElementMappingJson"/> ایندکس پاراگراف‌های متن اصلی را در سند docx نگه می‌دارد
/// تا خروجی، فقط متن همان Run/Text ها را جایگزین کند و ساختار سند ۱۰۰٪ حفظ شود.
/// </summary>
public class BookChunk : AuditableEntity
{
    /// <summary>کتاب مالک چانک.</summary>
    public Guid BookDocumentId { get; set; }

    /// <summary>ترتیب چانک در میان چانک‌های کتاب (از صفر).</summary>
    public int ChunkIndex { get; set; }

    /// <summary>عنوان فصل (متن سرتیترِ آغازگر چانک؛ برای بخش‌های ادامه، پسوند «(ادامه)» دارد).</summary>
    public string ChapterTitle { get; set; } = string.Empty;

    /// <summary>متن اصلی چانک (پاراگراف‌ها با «\n\n» جدا شده‌اند).</summary>
    public string OriginalText { get; set; } = string.Empty;

    /// <summary>متن ویراستهٔ چانک؛ پس از پذیرش پیشنهادها بازسازی می‌شود (null تا پایان پردازش).</summary>
    public string? EditedText { get; set; }

    /// <summary>شمار واژه‌های متن اصلی.</summary>
    public int WordCount { get; set; }

    /// <summary>آرایهٔ JSON ایندکس پاراگراف‌های این چانک در سند اصلی docx.</summary>
    public string ElementMappingJson { get; set; } = "[]";

    /// <summary>وضعیت پردازش چانک.</summary>
    public BookChunkStatus Status { get; set; } = BookChunkStatus.Pending;

    /// <summary>زمان اتمام پردازش چانک.</summary>
    public DateTime? ProcessedAt { get; set; }

    public bool IsReviewed { get; set; }

    /// <summary>کتاب مالک.</summary>
    public BookDocument? BookDocument { get; set; }

    /// <summary>پیشنهادهای ویرایشی تولیدشده برای این چانک.</summary>
    public ICollection<ChunkSuggestion> Suggestions { get; set; } = new List<ChunkSuggestion>();
}
