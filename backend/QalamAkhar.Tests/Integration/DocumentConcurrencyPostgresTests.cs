using Microsoft.EntityFrameworkCore;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Infrastructure.Persistence;

namespace QalamAkhar.Tests.Integration;

[TestClass]
public sealed class DocumentConcurrencyPostgresTests
{
    [TestMethod]
    public async Task ConcurrentStyleGuides_SecondWriterCannotOverwriteFirst()
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__Default");
        if (string.IsNullOrWhiteSpace(connection))
        {
            Assert.Inconclusive("PostgreSQL connection is required for this integration test.");
            return;
        }
        var options = new DbContextOptionsBuilder<AppDbContext>().UseNpgsql(connection).Options;
        await using var setup = new AppDbContext(options);
        await setup.Database.MigrateAsync();
        var user = TestDb.AddUser(setup, "style-guide-" + Guid.NewGuid().ToString("N"), "Passw0rd!");
        var book = new BookDocument { UserId = user.Id, Title = "آزمون", OriginalFileName = "test.docx", OriginalFilePath = "test.docx" };
        setup.BookDocuments.Add(book);
        await setup.SaveChangesAsync();
        try
        {
            await using var first = new AppDbContext(options);
            await using var second = new AppDbContext(options);
            var a = await first.BookDocuments.SingleAsync(item => item.Id == book.Id);
            var b = await second.BookDocuments.SingleAsync(item => item.Id == book.Id);
            a.StyleGuideJson = "first";
            a.StyleGuideRevision = Guid.NewGuid();
            b.StyleGuideJson = "second";
            b.StyleGuideRevision = Guid.NewGuid();
            await first.SaveChangesAsync();
            await Assert.ThrowsExceptionAsync<DbUpdateConcurrencyException>(() => second.SaveChangesAsync());
            await using var check = new AppDbContext(options);
            Assert.AreEqual("first", (await check.BookDocuments.AsNoTracking().SingleAsync(item => item.Id == book.Id)).StyleGuideJson);
        }
        finally
        {
            setup.ChangeTracker.Clear();
            var cleanupUser = await setup.Users.SingleAsync(item => item.Id == user.Id);
            setup.Users.Remove(cleanupUser);
            await setup.SaveChangesAsync();
        }
    }

    [TestMethod]
    public async Task ConcurrentWrites_SecondWriterCannotOverwriteFirst()
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__Default");
        if (string.IsNullOrWhiteSpace(connection))
        {
            Assert.Inconclusive("PostgreSQL connection is required for this integration test.");
            return;
        }

        var options = new DbContextOptionsBuilder<AppDbContext>().UseNpgsql(connection).Options;
        await using var setup = new AppDbContext(options);
        await setup.Database.MigrateAsync();
        var user = TestDb.AddUser(setup, "concurrency-" + Guid.NewGuid().ToString("N"), "Passw0rd!");
        var document = new Document { UserId = user.Id, Title = "آزمون", Content = "<p>متن اول</p>" };
        setup.Documents.Add(document);
        await setup.SaveChangesAsync();

        try
        {
            await using var first = new AppDbContext(options);
            await using var second = new AppDbContext(options);
            var firstCopy = await first.Documents.SingleAsync(item => item.Id == document.Id);
            var secondCopy = await second.Documents.SingleAsync(item => item.Id == document.Id);
            firstCopy.Content = "<p>ویرایش نخست</p>";
            secondCopy.Content = "<p>ویرایش دوم</p>";
            await first.SaveChangesAsync();
            await Assert.ThrowsExceptionAsync<DbUpdateConcurrencyException>(() => second.SaveChangesAsync());
            await using var check = new AppDbContext(options);
            Assert.AreEqual("<p>ویرایش نخست</p>", (await check.Documents.AsNoTracking().SingleAsync(item => item.Id == document.Id)).Content);
        }
        finally
        {
            // Discard the setup context's stale tracked document before the
            // database cascades user deletion; otherwise EF tries to delete
            // the original content using the concurrency token.
            setup.ChangeTracker.Clear();
            var cleanupUser = await setup.Users.SingleAsync(item => item.Id == user.Id);
            setup.Users.Remove(cleanupUser);
            await setup.SaveChangesAsync();
        }
    }
}
