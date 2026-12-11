using System.Text.Json;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Infrastructure.Persistence.Seeding;
using QalamAkhar.Tests;

namespace QalamAkhar.Tests.Features.Books;

/// <summary>آزمون آرشیو اسناد مستقل پیش از حذف آن‌ها.</summary>
[TestClass]
public sealed class OrphanDocumentArchiverTests
{
    private static readonly DateTime Now = new(2026, 12, 12, 10, 30, 0, DateTimeKind.Utc);

    private sealed class FakeEnvironment(string root) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Development;
        public string ApplicationName { get; set; } = "QalamAkhar.Tests";
        public string ContentRootPath { get; set; } = root;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class FakeDateTime : IDateTime
    {
        public DateTime UtcNow => Now;
    }

    private static OrphanDocumentArchiver CreateArchiver(
        QalamAkhar.Infrastructure.Persistence.AppDbContext db,
        string root,
        bool enabled) =>
        new(
            db,
            new FakeEnvironment(root),
            new FakeDateTime(),
            Options.Create(new DocumentMigrationOptions { ArchiveOrphanDocuments = enabled }),
            NullLogger<OrphanDocumentArchiver>.Instance);

    [TestMethod]
    public async Task Archiver_ExportsStandaloneDocumentsAndKeepsBookChunks()
    {
        var root = Path.Combine(Path.GetTempPath(), $"qalam-archive-{Guid.NewGuid():N}");
        try
        {
            await using var db = TestDb.Create();
            var attachedChunkId = Guid.NewGuid();
            var orphan = new Document
            {
                BookChunkId = null,
                Title = "سند مستقل",
                Content = "<p>محتوای مستقل</p>",
                WordCount = 2,
                UserId = Guid.NewGuid(),
                CreatedAt = Now.AddDays(-2)
            };
            orphan.Versions.Add(new DocumentVersion
            {
                DocumentId = orphan.Id,
                VersionNumber = 1,
                Title = "نسخهٔ نخست",
                Content = "<p>نسخهٔ نخست</p>",
                WordCount = 2,
                CreatedAt = Now.AddDays(-1)
            });
            orphan.Suggestions.Add(new DocumentSuggestion
            {
                DocumentId = orphan.Id,
                Title = "پیشنهاد",
                OriginalText = "مستقل",
                SuggestedText = "آزاد",
                Explanation = "توضیح"
            });
            var attached = new Document
            {
                BookChunkId = attachedChunkId,
                Title = "سند کتاب",
                Content = "<p>محتوای کتاب</p>",
                WordCount = 2,
                UserId = Guid.NewGuid(),
                CreatedAt = Now.AddDays(-3)
            };
            db.Documents.AddRange(orphan, attached);
            await db.SaveChangesAsync();

            var archiver = CreateArchiver(db, root, enabled: true);
            var path = await archiver.ArchiveIfEnabledAsync();

            Assert.IsNotNull(path, "آرشیو باید برای سند مستقل ساخته شود.");
            Assert.IsTrue(File.Exists(path), "فایل آرشیو باید روی دیسک باشد.");
            var payload = await File.ReadAllTextAsync(path);
            using var parsed = JsonDocument.Parse(payload);
            Assert.AreEqual(1, parsed.RootElement.GetProperty("Count").GetInt32());
            var archived = parsed.RootElement.GetProperty("Documents").EnumerateArray().Single();
            Assert.AreEqual("سند مستقل", archived.GetProperty("Title").GetString());
            Assert.AreEqual(
                "نسخهٔ نخست",
                archived.GetProperty("Versions").EnumerateArray().Single().GetProperty("Title").GetString());
            StringAssert.Contains(payload, "سند مستقل");

            Assert.AreEqual(1, db.Documents.Count(), "تنها سند پیوست به کتاب باید باقی بماند.");
            Assert.AreEqual(attached.Id, db.Documents.Single().Id);
        }
        finally
        {
            if (Directory.Exists(root))
            {
                Directory.Delete(root, recursive: true);
            }
        }
    }

    [TestMethod]
    public async Task Archiver_SkipsEverythingWhenDisabled()
    {
        var root = Path.Combine(Path.GetTempPath(), $"qalam-archive-{Guid.NewGuid():N}");
        try
        {
            await using var db = TestDb.Create();
            db.Documents.Add(new Document
            {
                BookChunkId = null,
                Title = "سند مستقل",
                Content = "<p>محتوا</p>",
                UserId = Guid.NewGuid(),
                CreatedAt = Now
            });
            await db.SaveChangesAsync();

            var archiver = CreateArchiver(db, root, enabled: false);
            var path = await archiver.ArchiveIfEnabledAsync();

            Assert.IsNull(path);
            Assert.IsFalse(Directory.Exists(root));
            Assert.AreEqual(1, db.Documents.Count());
        }
        finally
        {
            if (Directory.Exists(root))
            {
                Directory.Delete(root, recursive: true);
            }
        }
    }
}
