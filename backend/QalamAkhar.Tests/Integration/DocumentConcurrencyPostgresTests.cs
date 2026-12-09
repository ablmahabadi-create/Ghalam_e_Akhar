using Microsoft.EntityFrameworkCore;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Infrastructure.Persistence;

namespace QalamAkhar.Tests.Integration;

[TestClass]
public sealed class DocumentConcurrencyPostgresTests
{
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
            setup.Users.Remove(user);
            await setup.SaveChangesAsync();
        }
    }
}
