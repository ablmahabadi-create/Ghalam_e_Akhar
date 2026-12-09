using QalamAkhar.Domain.Common;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Domain.Entities;

/// <summary>
/// کتاب بارگذاری‌شدهٔ کاربر در خط پردازش مقاوم به قطعی.
/// فایل اصلی docx دست‌نخورده ذخیره می‌شود و پردازش به‌صورت چانک‌به‌چانک انجام می‌گیرد؛
/// در صورت قطعی فرآیند، کتاب‌های نیمه‌کاره هنگام راه‌اندازی مجدد از صف بازیابی می‌شوند.
/// </summary>
public class BookDocument : SoftDeletableEntity
{
    /// <summary>شناسهٔ مالک کتاب.</summary>
    public Guid UserId { get; set; }

    /// <summary>عنوان کتاب (از نام فایل).</summary>
    public string Title { get; set; } = string.Empty;

    /// <summary>مسیر ذخیرهٔ فایل اصلی docx (عیناً و بدون تغییر).</summary>
    public string OriginalFilePath { get; set; } = string.Empty;

    /// <summary>نام اصلی فایل بارگذاری‌شده.</summary>
    public string OriginalFileName { get; set; } = string.Empty;

    /// <summary>شمار کل چانک‌های ساخته‌شده؛ صفر یعنی چانک‌بندی هنوز انجام نشده.</summary>
    public int TotalChunks { get; set; }

    /// <summary>شمار چانک‌های پردازش‌شده (برای درصد پیشرفت).</summary>
    public int ProcessedChunks { get; set; }

    /// <summary>آخرین چانکی که کاربر روی آن کار می‌کرده (برای ادامهٔ ویرایش).</summary>
    public int LastEditedChunkIndex { get; set; }

    /// <summary>زمان آخرین بازکردن کتاب برای ادامهٔ کار در نشست بعد.</summary>
    public DateTime? LastOpenedAtUtc { get; set; }

    /// <summary>جای مکان‌نما در متن سادهٔ چانک جاری (آفست UTF-16).</summary>
    public int EditorCursorOffset { get; set; }

    /// <summary>نسبت پیمایش عمودی صفحه (۰ تا ۱) برای بازگرداندن همان نمای قبلی.</summary>
    public double EditorScrollRatio { get; set; }

    /// <summary>وضعیت پردازش کتاب.</summary>
    public BookDocumentStatus Status { get; set; } = BookDocumentStatus.Uploaded;

    /// <summary>پیام خطا در صورت شکست پردازش.</summary>
    public string? ErrorMessage { get; set; }

    /// <summary>تنظیمات اختیاری ویراستاری کتاب به شکل JSON.</summary>
    public string? StyleGuideJson { get; set; }

    /// <summary>شناسهٔ بازبینی تنظیمات برای جلوگیری از بازنویسی هم‌زمان.</summary>
    public Guid StyleGuideRevision { get; set; }

    /// <summary>مالک کتاب.</summary>
    public User? User { get; set; }

    /// <summary>چانک‌های کتاب به ترتیب فصل.</summary>
    public ICollection<BookChunk> Chunks { get; set; } = new List<BookChunk>();
}
