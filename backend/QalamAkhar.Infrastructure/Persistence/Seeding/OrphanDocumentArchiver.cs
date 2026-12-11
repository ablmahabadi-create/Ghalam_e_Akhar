using System.Text.Json;
using System.Text.Encodings.Web;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using QalamAkhar.Application.Common.Interfaces;

namespace QalamAkhar.Infrastructure.Persistence.Seeding;

/// <summary>تنظیمات مهاجرت داده‌های سند قدیمی.</summary>
public sealed class DocumentMigrationOptions
{
    /// <summary>نام بخش پیکربندی.</summary>
    public const string SectionName = "DocumentMigration";

    /// <summary>در صورت فعال‌بودن، اسناد مستقل پیش از حذف در App_Data آرشیو می‌شوند.</summary>
    public bool ArchiveOrphanDocuments { get; set; }
}

/// <summary>
/// اسناد مستقل (بدون کتاب) را در یک فایل JSON آرشیو و سپس از پایگاه داده حذف می‌کند.
/// این سرویس فقط با فعال‌سازی صریح پیکربندی اجرا می‌شود.
/// </summary>
public sealed class OrphanDocumentArchiver
{
    private static readonly JsonSerializerOptions SerializerOptions = new()
    {
        WriteIndented = true,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
    };

    private readonly AppDbContext _db;
    private readonly IHostEnvironment _environment;
    private readonly IDateTime _dateTime;
    private readonly DocumentMigrationOptions _options;
    private readonly ILogger<OrphanDocumentArchiver> _logger;

    public OrphanDocumentArchiver(
        AppDbContext db,
        IHostEnvironment environment,
        IDateTime dateTime,
        IOptions<DocumentMigrationOptions> options,
        ILogger<OrphanDocumentArchiver> logger)
    {
        _db = db;
        _environment = environment;
        _dateTime = dateTime;
        _options = options.Value;
        _logger = logger;
    }

    /// <summary>اجرای آرشیو در صورت فعال‌بودن پیکربندی؛ مسیر فایل ساخته‌شده را برمی‌گرداند.</summary>
    public async Task<string?> ArchiveIfEnabledAsync(CancellationToken cancellationToken = default)
    {
        if (!_options.ArchiveOrphanDocuments)
        {
            return null;
        }

        return await ArchiveAsync(cancellationToken);
    }

    /// <summary>آرشیو و حذف اسناد مستقل؛ اگر سندی وجود نداشته باشد null برمی‌گرداند.</summary>
    public async Task<string?> ArchiveAsync(CancellationToken cancellationToken = default)
    {
        var orphans = await _db.Documents
            .Where(document => document.BookChunkId == null)
            .Include(document => document.Versions)
            .Include(document => document.Suggestions)
            .OrderBy(document => document.CreatedAt)
            .ToListAsync(cancellationToken);

        if (orphans.Count == 0)
        {
            return null;
        }

        var archive = orphans.Select(document => new
        {
            document.Id,
            document.UserId,
            document.Title,
            document.Content,
            document.WordCount,
            document.OverallScore,
            document.GoalsJson,
            document.IsDeleted,
            document.CreatedAt,
            document.UpdatedAt,
            Versions = document.Versions.OrderBy(version => version.VersionNumber).Select(version => new
            {
                version.Id,
                version.VersionNumber,
                version.Title,
                version.Content,
                version.WordCount,
                version.ChangeNote,
                version.CreatedAt
            }).ToList(),
            Suggestions = document.Suggestions.Select(suggestion => new
            {
                suggestion.Id,
                suggestion.Category,
                suggestion.Status,
                suggestion.StartOffset,
                suggestion.EndOffset,
                suggestion.OriginalText,
                suggestion.SuggestedText,
                suggestion.Explanation
            }).ToList()
        }).ToList();

        var root = Path.GetFullPath(Path.Combine(_environment.ContentRootPath, "App_Data"));
        Directory.CreateDirectory(root);
        var fileName = $"orphaned-documents-{_dateTime.UtcNow:yyyyMMdd-HHmmss}.json";
        var path = Path.Combine(root, fileName);
        var payload = JsonSerializer.Serialize(new
        {
            ExportedAtUtc = _dateTime.UtcNow,
            Count = orphans.Count,
            Documents = archive
        }, SerializerOptions);
        await File.WriteAllTextAsync(path, payload, cancellationToken);

        _db.Documents.RemoveRange(orphans);
        await _db.SaveChangesAsync(cancellationToken);

        _logger.LogWarning("آرشیو {Count} سند مستقل در {Path} ساخته شد و رکوردها حذف شدند.", orphans.Count, path);
        return path;
    }
}
