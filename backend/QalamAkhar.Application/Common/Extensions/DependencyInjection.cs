using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using QalamAkhar.Application.Features.Admin.Services;
using QalamAkhar.Application.Features.Auth.Services;
using QalamAkhar.Application.Features.Auth.Validators;
using QalamAkhar.Application.Features.Documents.Analysis;
using QalamAkhar.Application.Features.Books.Services;
using QalamAkhar.Application.Features.Documents.Services;
using QalamAkhar.Application.Features.Menus.Services;

namespace QalamAkhar.Application.Common.Extensions;

/// <summary>
/// ثبت سرویس‌های لایه Application در ظرف تزریق وابستگی.
/// </summary>
public static class DependencyInjection
{
    /// <summary>افزودن سرویس‌های Application و اعتبارسنج‌های FluentValidation.</summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IAdminService, AdminService>();
        services.AddScoped<IMenuService, MenuService>();

        // موتور تحلیل فارسی و زنجیرهٔ تحلیل اسناد.
        services.AddSingleton<PersianRuleAnalyzer>();
        services.AddSingleton<ITextAnalyzer>(sp => sp.GetRequiredService<PersianRuleAnalyzer>());
        services.AddScoped<IDocumentAnalysisService, DocumentAnalysisService>();
        services.AddScoped<IRewriteService, LocalRewriteService>();
        services.AddScoped<IDocumentService, DocumentService>();
        services.AddScoped<IBookService, BookService>();
        services.AddScoped<IChapterService, ChapterService>();

        services.AddValidatorsFromAssemblyContaining<LoginRequestValidator>();

        return services;
    }
}
