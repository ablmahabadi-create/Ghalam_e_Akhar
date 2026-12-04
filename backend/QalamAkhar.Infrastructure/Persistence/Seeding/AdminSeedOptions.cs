namespace QalamAkhar.Infrastructure.Persistence.Seeding;

/// <summary>
/// پیکربندی کاربر پیش‌فرض مدیر سامانه.
/// </summary>
public sealed class AdminSeedOptions
{
    public const string SectionName = "AdminSeed";

    /// <summary>نام کاربری مدیر پیش‌فرض.</summary>
    public string Username { get; set; } = "admin";

    /// <summary>ایمیل مدیر پیش‌فرض.</summary>
    public string Email { get; set; } = "admin@qalamakhar.local";

    /// <summary>رمز عبور اولیه مدیر پیش‌فرض.</summary>
    public string Password { get; set; } = "Admin@12345";

    /// <summary>نام نمایشی مدیر پیش‌فرض.</summary>
    public string FullName { get; set; } = "مدیر سامانه";
}
