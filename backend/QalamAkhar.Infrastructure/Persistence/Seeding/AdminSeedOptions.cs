namespace QalamAkhar.Infrastructure.Persistence.Seeding;

/// <summary>
/// پیکربندی کاربر پیش‌فرض مدیر سامانه.
/// رمز عبور هیچ‌گاه در کد یا فایل پیکربندی ذخیره نمی‌شود و تنها از راه
/// متغیر محیطی <c>AdminSeed__Password</c> (یا کلید هم‌نام در Configuration) خوانده می‌شود.
/// </summary>
public sealed class AdminSeedOptions
{
    public const string SectionName = "AdminSeed";

    /// <summary>نام کاربری مدیر پیش‌فرض.</summary>
    public string Username { get; set; } = "admin";

    /// <summary>ایمیل مدیر پیش‌فرض.</summary>
    public string Email { get; set; } = "admin@qalamakhar.local";

    /// <summary>رمز عبور اولیه مدیر؛ فقط از متغیر محیطی/پیکربندی تأمین می‌شود.</summary>
    public string? Password { get; set; }

    /// <summary>نام نمایشی مدیر پیش‌فرض.</summary>
    public string FullName { get; set; } = "مدیر سامانه";
}
