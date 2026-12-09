using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using QalamAkhar.Application.Common.Models;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Interfaces;
using Microsoft.IdentityModel.Tokens;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Api.Middleware;
using QalamAkhar.Application.Common.Extensions;
using QalamAkhar.Application.Common.Options;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Persistence.Seeding;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// ثبت سرویس‌های لایه‌های Application و Infrastructure
builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

// کنترلرها؛ شماره‌گذاری enum ها به‌صورت رشته‌ای برای خوانایی قرارداد API
builder.Services.AddControllers()
    .AddJsonOptions(options =>
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// احراز هویت توکن JWT
var jwtOptions = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>()
    ?? throw new InvalidOperationException("پیکربندی «Jwt» در appsettings یافت نشد.");
JwtProductionKeyGuard.Validate(jwtOptions.SecretKey, builder.Environment.IsDevelopment());

builder.Services
    .AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var subject = context.Principal?.FindFirst("sub")?.Value;
                if (!Guid.TryParse(subject, out var userId))
                {
                    context.Fail("نشست معتبر نیست.");
                    return;
                }
                var db = context.HttpContext.RequestServices.GetRequiredService<IApplicationDbContext>();
                if (!await db.Users.AsNoTracking().AnyAsync(user => user.Id == userId && user.IsActive, context.HttpContext.RequestAborted))
                    context.Fail("حساب کاربری غیرفعال یا حذف شده است.");
            }
        };
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidateAudience = true,
            ValidAudience = jwtOptions.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.SecretKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30),
            NameClaimType = "unique_name",
            RoleClaimType = "role"
        };
    });

// مجوزدهی پویا مبتنی بر دسترسی (RBAC)
builder.Services.AddSingleton<IAuthorizationPolicyProvider, PermissionPolicyProvider>();
builder.Services.AddScoped<IAuthorizationHandler, PermissionAuthorizationHandler>();
builder.Services.AddAuthorization();

// اجازه دسترسی فرانت‌اندد (CORS)
var corsOrigins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? ["http://localhost:3000"];
builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
        policy.WithOrigins(corsOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod());
});

// Limit all login attempts (successful or not) by the actual peer address.
// Forwarded headers are intentionally not trusted without a deployment-specific proxy setup.
builder.Services.AddRateLimiter(options =>
{
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.MapToIPv6().ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 30,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0,
            AutoReplenishment = true
        }));
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
            context.HttpContext.Response.Headers.RetryAfter = Math.Ceiling(retryAfter.TotalSeconds).ToString(System.Globalization.CultureInfo.InvariantCulture);
        await context.HttpContext.Response.WriteAsJsonAsync(
            ApiResponse<object?>.Fail("تعداد تلاش‌های ورود بیش از حد است؛ کمی بعد دوباره تلاش کنید."), cancellationToken);
    };
});

// مستندسازی OpenAPI و رابط Scalar
builder.Services.AddOpenApi();

// ثبت لاگ درخواست‌ها برای مانیتورینگ (بدون بدنهٔ حساس)
builder.Services.AddHttpLogging(options =>
{
    options.LoggingFields = Microsoft.AspNetCore.HttpLogging.HttpLoggingFields.RequestPath
        | Microsoft.AspNetCore.HttpLogging.HttpLoggingFields.ResponseStatusCode
        | Microsoft.AspNetCore.HttpLogging.HttpLoggingFields.Duration;
});

var app = builder.Build();

app.UseHttpLogging();
app.UseMiddleware<ExceptionHandlingMiddleware>();
app.UseRouting();
app.UseCors("Frontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapOpenApi();
app.MapScalarApiReference();

// اعمال Migration ها و درج داده‌های اولیه (مجوزها، نقش Admin، کاربر مدیر)
using (var scope = app.Services.CreateScope())
{
    var initializer = scope.ServiceProvider.GetRequiredService<DbInitializer>();
    await initializer.InitializeAsync();
}

app.Run();
