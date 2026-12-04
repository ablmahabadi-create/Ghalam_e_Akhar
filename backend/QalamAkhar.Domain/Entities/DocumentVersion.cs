using QalamAkhar.Domain.Common;

namespace QalamAkhar.Domain.Entities;

/// <summary>
/// تصویر لحظه‌ای از سند در یک نسخهٔ تاریخی؛ برای بازگردانی محتوای پیشین استفاده می‌شود.
/// </summary>
public class DocumentVersion : AuditableEntity
{
    /// <summary>سند مادر.</summary>
    public Guid DocumentId { get; set; }

    /// <summary>شمارهٔ نسخه (از ۱ به بالا و یکتا در هر سند).</summary>
    public int VersionNumber { get; set; }

    /// <summary>عنوان سند در زمان ثبت نسخه.</summary>
    public string Title { get; set; } = string.Empty;

    /// <summary>محتوای HTML سند در زمان ثبت نسخه.</summary>
    public string Content { get; set; } = string.Empty;

    /// <summary>تعداد واژگان نسخه.</summary>
    public int WordCount { get; set; }

    /// <summary>امتیاز کلی ثبت‌شده در زمان نسخه.</summary>
    public int OverallScore { get; set; }

    /// <summary>اهداف نگارشی سند در زمان ثبت نسخه.</summary>
    public string? GoalsJson { get; set; }

    /// <summary>توضیح کوتاه علت ثبت نسخه.</summary>
    public string? ChangeNote { get; set; }

    /// <summary>سند مادر.</summary>
    public Document? Document { get; set; }
}
