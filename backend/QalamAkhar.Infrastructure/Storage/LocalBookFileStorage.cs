using FluentValidation;
using Microsoft.Extensions.Hosting;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Features.Books.Processing;

namespace QalamAkhar.Infrastructure.Storage;

/// <summary>
/// ذخیرهٔ محلی فایل اصلی docx کتاب‌ها زیر «App_Data/books» در ریشهٔ محتوا؛
/// فایل با شناسهٔ کتاب نام‌گذاری می‌شود و عیناً و بدون تغییر نگه داشته می‌شود.
/// </summary>
public sealed class LocalBookFileStorage : IBookFileStorage
{
    private readonly string _root;

    public LocalBookFileStorage(IHostEnvironment environment)
    {
        _root = Path.Combine(environment.ContentRootPath, "App_Data", "books");
    }

    /// <inheritdoc />
    public string Save(Guid bookId, string fileName, Stream content, CancellationToken cancellationToken = default)
    {
        Directory.CreateDirectory(_root);

        var extension = Path.GetExtension(fileName);
        if (string.IsNullOrWhiteSpace(extension) || !extension.Equals(".docx", StringComparison.OrdinalIgnoreCase))
        {
            throw new ValidationException("فقط فایل docx پشتیبانی می‌شود.");
        }

        var path = Path.Combine(_root, $"{bookId}{extension.ToLowerInvariant()}");

        using var target = File.Create(path);
        content.CopyTo(target, 1024 * 64);
        return path;
    }

    /// <inheritdoc />
    public Stream Open(string storedPath)
    {
        if (!File.Exists(storedPath))
        {
            throw new NotFoundException("فایل اصلی کتاب یافت نشد.");
        }

        return File.OpenRead(storedPath);
    }

    /// <inheritdoc />
    public void Delete(string storedPath)
    {
        try
        {
            if (File.Exists(storedPath))
            {
                File.Delete(storedPath);
            }
        }
        catch (IOException)
        {
            // حذف فایل حیاتی نیست؛ خطای قفل فایل نادیده گرفته می‌شود.
        }
    }
}
