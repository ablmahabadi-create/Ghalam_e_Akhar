using QalamAkhar.Domain.Common;

namespace QalamAkhar.Domain.Entities;

/// <summary>
/// سند متنی کاربر؛ محتوای غنی به‌صورت HTML ذخیره می‌شود تا قالب‌بندی ویرایشگر حفظ گردد.
/// حذف سند نرم است تا در «سطل زباله» قابل بازیابی باشد.
/// </summary>
public class Document : SoftDeletableEntity
{
    public Guid? BookChunkId { get; set; }

    public BookChunk? BookChunk { get; set; }

    /// <summary>شناسهٔ بازبینی محتوا برای تشخیص تغییر و بازگشت به متن پیشین.</summary>
    public Guid ContentRevision { get; set; } = Guid.NewGuid();

    /// <summary>شناسهٔ مالک سند.</summary>
    public Guid UserId { get; set; }

    /// <summary>عنوان سند.</summary>
    public string Title { get; set; } = string.Empty;

    /// <summary>محتوای سند به‌صورت HTML ویرایشگر.</summary>
    public string Content { get; set; } = string.Empty;

    /// <summary>امتیاز کلی آخرین تحلیل (۰ تا ۱۰۰).</summary>
    public int OverallScore { get; set; }

    /// <summary>تعداد واژه‌های متن ساده.</summary>
    public int WordCount { get; set; }

    /// <summary>اهداف نگارشی سند (مخاطب، لحن، نوع متن) به‌صورت JSON.</summary>
    public string? GoalsJson { get; set; }

    /// <summary>مالک سند.</summary>
    public User? User { get; set; }

    /// <summary>تاریخچهٔ نسخه‌های سند.</summary>
    public ICollection<DocumentVersion> Versions { get; set; } = new List<DocumentVersion>();

    /// <summary>پیشنهادهای ویرایشی استخراج‌شده از آخرین تحلیل.</summary>
    public ICollection<DocumentSuggestion> Suggestions { get; set; } = new List<DocumentSuggestion>();
}
