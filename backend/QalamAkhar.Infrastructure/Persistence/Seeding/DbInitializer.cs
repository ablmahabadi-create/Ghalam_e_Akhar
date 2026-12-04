using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Domain.Constants;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Infrastructure.Persistence.Seeding;

namespace QalamAkhar.Infrastructure.Persistence.Seeding;

/// <summary>
/// مقداردهی اولیه پایگاه داده: اعمال Migration ها، درج مجوزها، ایجاد نقش سیستمی
/// «Admin» با همه مجوزها و ساخت کاربر پیش‌فرض مدیر.
/// اجرای این کلاس Idempotent است و در هر راه‌اندازی قابل فراخوانی مجدد می‌باشد.
/// </summary>
public sealed class DbInitializer
{
    private const string AdminRoleName = "Admin";

    private readonly AppDbContext _db;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IDateTime _dateTime;
    private readonly AdminSeedOptions _adminSeedOptions;
    private readonly ILogger<DbInitializer> _logger;

    public DbInitializer(
        AppDbContext db,
        IPasswordHasher passwordHasher,
        IDateTime dateTime,
        IOptions<AdminSeedOptions> adminSeedOptions,
        ILogger<DbInitializer> logger)
    {
        _db = db;
        _passwordHasher = passwordHasher;
        _dateTime = dateTime;
        _adminSeedOptions = adminSeedOptions.Value;
        _logger = logger;
    }

    /// <summary>اعمال ساختار پایگاه داده و درج داده‌های اولیه.</summary>
    public async Task InitializeAsync(CancellationToken cancellationToken = default)
    {
        await _db.Database.MigrateAsync(cancellationToken);
        await SeedPermissionsAsync(cancellationToken);
        await SeedAdminRoleAsync(cancellationToken);
        await SeedAdminUserAsync(cancellationToken);
    }

    private async Task SeedPermissionsAsync(CancellationToken cancellationToken)
    {
        var existingKeys = await _db.Permissions
            .Select(p => p.Key)
            .ToListAsync(cancellationToken);

        var missing = PermissionSeed.All
            .Where(p => !existingKeys.Contains(p.Key))
            .ToList();

        if (missing.Count == 0)
        {
            return;
        }

        _db.Permissions.AddRange(missing.Select(p => new Permission
        {
            Key = p.Key,
            Group = p.Group,
            Description = p.Description
        }));

        await _db.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("مجوزهای اولیه درج شدند: {Count} مورد", missing.Count);
    }

    private async Task SeedAdminRoleAsync(CancellationToken cancellationToken)
    {
        var now = _dateTime.UtcNow;

        var adminRole = await _db.Roles
            .Include(r => r.RolePermissions)
            .FirstOrDefaultAsync(r => r.Name == AdminRoleName, cancellationToken);

        if (adminRole is null)
        {
            adminRole = new Role
            {
                Name = AdminRoleName,
                Description = "نقش سیستمی مدیر ارشد سامانه",
                IsSystemRole = true
            };

            _db.Roles.Add(adminRole);
            _logger.LogInformation("نقش سیستمی «Admin» ایجاد شد.");
        }

        var allPermissionIds = await _db.Permissions
            .Select(p => p.Id)
            .ToListAsync(cancellationToken);

        var grantedIds = adminRole.RolePermissions
            .Select(rp => rp.PermissionId)
            .ToHashSet();

        foreach (var permissionId in allPermissionIds.Where(id => !grantedIds.Contains(id)))
        {
            adminRole.RolePermissions.Add(new RolePermission
            {
                RoleId = adminRole.Id,
                PermissionId = permissionId,
                GrantedAt = now
            });
        }

        await _db.SaveChangesAsync(cancellationToken);
    }

    private async Task SeedAdminUserAsync(CancellationToken cancellationToken)
    {
        var adminRole = await _db.Roles
            .FirstOrDefaultAsync(r => r.Name == AdminRoleName, cancellationToken);

        if (adminRole is null)
        {
            _logger.LogWarning("نقش «Admin» یافت نشد؛ ایجاد کاربر مدیر انجام نشد.");
            return;
        }

        var adminUser = await _db.Users
            .Include(u => u.UserRoles)
            .FirstOrDefaultAsync(u => u.Username == _adminSeedOptions.Username, cancellationToken);

        if (adminUser is null)
        {
            adminUser = new User
            {
                Username = _adminSeedOptions.Username,
                Email = _adminSeedOptions.Email,
                FullName = _adminSeedOptions.FullName,
                IsActive = true,
                PasswordHash = _passwordHasher.Hash(_adminSeedOptions.Password)
            };

            adminUser.UserRoles.Add(new UserRole
            {
                UserId = adminUser.Id,
                RoleId = adminRole.Id,
                AssignedAt = _dateTime.UtcNow
            });

            _db.Users.Add(adminUser);
            await _db.SaveChangesAsync(cancellationToken);
            _logger.LogInformation("کاربر مدیر پیش‌فرض «{Username}» ایجاد شد.", _adminSeedOptions.Username);
            return;
        }

        if (adminUser.UserRoles.All(ur => ur.RoleId != adminRole.Id))
        {
            adminUser.UserRoles.Add(new UserRole
            {
                UserId = adminUser.Id,
                RoleId = adminRole.Id,
                AssignedAt = _dateTime.UtcNow
            });

            await _db.SaveChangesAsync(cancellationToken);
        }
    }
}
