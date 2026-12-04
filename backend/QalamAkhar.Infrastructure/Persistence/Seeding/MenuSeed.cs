using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Infrastructure.Persistence.Seeding;

/// <summary>
/// داده اولیه منوهای ناوبری سامانه؛ پس از هر اجرا فقط موارد جاافتاده (بر اساس مسیر) افزوده می‌شوند.
/// ترتیب آرایه مهم است: والد پیش از فرزند قرار می‌گیرد.
/// </summary>
public static class MenuSeed
{
    /// <summary>فهرست منوهای پیش‌فرض (عنوان، مسیر، آیکون، ترتیب، مسیر والد، مجوز لازم).</summary>
    public static readonly (string Title, string Path, string? Icon, int SortOrder, string? ParentPath, string? RequiredPermission)[] All =
    {
        ("خانه", "/", "Home", 1, null, null),
        ("پنل مدیریت", "/admin", "ShieldCheck", 2, null, Permissions.AdminAccess),
        ("کاربران", "/admin?tab=users", "Users", 1, "/admin", Permissions.UsersManage),
        ("نقش‌ها و مجوزها", "/admin?tab=roles", "Shield", 2, "/admin", Permissions.RolesManage),
        ("مدیریت منوها", "/admin?tab=menus", "Menu", 3, "/admin", Permissions.MenusManage)
    };
}
