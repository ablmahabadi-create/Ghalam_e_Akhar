using QalamAkhar.Domain.Common;

namespace QalamAkhar.Domain.Entities;

/// <summary>
/// آیتم منوی ناوبری سامانه؛ ساختار درختی با ارجاع به والد.
/// دسترسی به هر آیتم بر اساس مجوز اختیاری آن و تخصیص به نقش‌ها (RoleMenuItem) تعیین می‌شود.
/// </summary>
public class MenuItem : AuditableEntity
{
    /// <summary>عنوان نمایشی منو.</summary>
    public string Title { get; set; } = string.Empty;

    /// <summary>مسیر مقصد منو (مانند /admin).</summary>
    public string Path { get; set; } = string.Empty;

    /// <summary>نام آیکون (کلید نگاشت در فرانت‌اند).</summary>
    public string? Icon { get; set; }

    /// <summary>ترتیب نمایش میان هم‌سطح‌ها (صعودی).</summary>
    public int SortOrder { get; set; }

    /// <summary>شناسه منوی والد؛ null برای منوهای ریشه.</summary>
    public Guid? ParentId { get; set; }

    /// <summary>کلید مجوز لازم برای مشاهده منو؛ null یعنی بدون نیاز به مجوز.</summary>
    public string? RequiredPermission { get; set; }

    /// <summary>آیا منو فعال است (منوهای غیرفعال نمایش داده نمی‌شوند).</summary>
    public bool IsActive { get; set; } = true;

    /// <summary>منوی والد.</summary>
    public MenuItem? Parent { get; set; }

    /// <summary>زیرمنوها.</summary>
    public ICollection<MenuItem> Children { get; set; } = new List<MenuItem>();

    /// <summary>پیوند منو به نقش‌ها.</summary>
    public ICollection<RoleMenuItem> RoleMenuItems { get; set; } = new List<RoleMenuItem>();
}
