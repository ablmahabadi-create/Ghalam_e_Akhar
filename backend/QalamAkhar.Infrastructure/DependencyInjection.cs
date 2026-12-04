using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Common.Options;
using QalamAkhar.Infrastructure.Documents;
using QalamAkhar.Infrastructure.Identity;
using QalamAkhar.Infrastructure.Persistence;
using QalamAkhar.Infrastructure.Persistence.Seeding;

namespace QalamAkhar.Infrastructure;

/// <summary>
/// ثبت سرویس‌های لایه Infrastructure در ظرف تزریق وابستگی.
/// </summary>
public static class DependencyInjection
{
    /// <summary>افزودن پایگاه داده، سرویس‌های امنیتی و مقداردهی اولیه.</summary>
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddDbContext<AppDbContext>(options =>
            options.UseNpgsql(configuration.GetConnectionString("Default")));

        services.AddScoped<IApplicationDbContext>(sp => sp.GetRequiredService<AppDbContext>());

        services.AddTransient<IDateTime, DateTimeService>();
        services.AddTransient<IPasswordHasher, PasswordHasher>();
        services.AddTransient<IJwtTokenService, JwtTokenService>();
        services.AddScoped<ICurrentUserService, CurrentUserService>();
        services.AddSingleton<IDocxProcessor, DocxDocumentProcessor>();

        services.AddHttpContextAccessor();

        services.Configure<AuthOptions>(configuration.GetSection(AuthOptions.SectionName));
        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.Configure<AdminSeedOptions>(configuration.GetSection(AdminSeedOptions.SectionName));

        services.AddTransient<DbInitializer>();

        return services;
    }
}
