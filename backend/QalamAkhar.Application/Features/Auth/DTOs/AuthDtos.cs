using QalamAkhar.Application.Features.Menus.DTOs;

namespace QalamAkhar.Application.Features.Auth.DTOs;

/// <summary>درخواست ورود به سامانه با نام کاربری یا ایمیل.</summary>
public sealed record LoginRequest(string UsernameOrEmail, string Password);

/// <summary>درخواست تمدید نشست با توکن بازیابی.</summary>
public sealed record RefreshTokenRequest(string RefreshToken);

/// <summary>درخواست خروج و باطل‌سازی توکن بازیابی.</summary>
public sealed record LogoutRequest(string RefreshToken);

/// <summary>خلاصه اطلاعات کاربر همراه با نقش‌ها، کلیدهای دسترسی و منوهای مجاز.</summary>
public sealed record UserDto(
    Guid Id,
    string Username,
    string Email,
    string FullName,
    bool IsActive,
    IReadOnlyList<string> Roles,
    IReadOnlyList<string> Permissions,
    IReadOnlyList<MenuNodeDto> Menus,
    IReadOnlyList<MenuNodeDto> AdminMenus);

/// <summary>پاسخ موفق ورود یا تمدید نشست.</summary>
public sealed record LoginResponse(
    string AccessToken,
    string RefreshToken,
    DateTime ExpiresAtUtc,
    UserDto User);
