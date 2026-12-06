using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Features.Books.DTOs;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Application.Features.Books.Proofreading;
using QalamAkhar.Application.Features.Books.Services;
using QalamAkhar.Application.Features.Books.Validators;
using QalamAkhar.Domain.Enums;
using QalamAkhar.Infrastructure.BackgroundProcessing;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Documents;
using QalamAkhar.Infrastructure.Persistence;
using QalamAkhar.Tests.Fakes;
using QalamAkhar.Tests.Features.Books;

namespace QalamAkhar.Tests.Integration;

/// <summary>
/// آزمون رگرسیون مسیر کامل بارگذاری کتاب:
/// آپلود docx چندفصلی از مسیر واقعی سرویس، سپس پردازش با کارگر واقعی
/// (چانک‌بند docx + ویرایشگر پایهٔ فارسی) تا وضعیت Ready و بررسی
/// وجود چانک‌ها، متن فصل‌ها و پیشنهادها از مسیر خواندن API.
/// </summary>
[TestClass]
public sealed class BookUploadPipelineRegressionTests
{
    private static readonly Guid CurrentUserId = Guid.Parse("22222222-2222-2222-2222-222222222222");

    public TestContext TestContext { get; set; } = null!;

    private sealed record Chapter(string Title, string[] Paragraphs);

    /// <summary>سه فصل با خطاهای عمدی ي/ك، «می» و پسوندهای جداشده.</summary>
    private static readonly Chapter[] Chapters =
    [
        new("فصل اول: آغاز", [
            "اين كتاب دربارهٔ زبان فارسي است و مي خواهد نشان دهد كه نوشتن درست چه اندازه مهم است.",
            "نويسنده در اين فصل مي كوشد خواننده را با قاعده هاي ساده آشنا كند و او را به تمرين بيشتر تشويق كند.",
            "بسياري از نويسندگان تازه‌كار نمي دانند كه نيم‌فاصله چگونه نوشته مي شود و همين موضوع متن ها را ناخوانا مي كند.",
            "او در ادامه توضيح مي دهد كه خواندن نمونه هاي خوب، بهترين راه براي يادگيري سبك نوشتار است و تمرين روزانه اين مهارت را پايدار مي كند."
        ]),
        new("فصل دوم: ویرایش جمله", [
            "فصل دوم به ويرايش جمله ها مي پردازد و نشان مي دهد كه چگونه مي توان يك جملهٔ بلند را به چند جملهٔ كوتاه شكست.",
            "خواننده در پايان اين فصل مي آموزد كه پيش از ويرايش، متن را يك بار بلند بخواند تا آهنگ جمله ها را بشنود.",
            "بسياري از خطاهاي رايج مانند جدا نوشتن پسوند «ها» در همين مرحله ديده مي شود و به آساني اصلاح مي گردد.",
            "همچنين به نويسنده توصيه مي شود كه پس از ويرايش، متن را با صداي بلند بخواند تا جمله هاي سنگين و ناآشنا را بيابد و آن ها را ساده كند."
        ]),
        new("فصل سوم: لحن و وضوح", [
            "فصل سوم از لحن و وضوح سخن مي گويد و تأكيد مي كند كه لحن بايد با مخاطب هم‌خوان باشد.",
            "نويسنده نبايد براي شكوه و بزرگي بنويسد؛ جمله‌هاي كوتاه و روشن بيشتر به كار خواننده مي آيند.",
            "در پايان كتاب، فهرستي از پرتكرارترين اشتباه هاي فارسي‌نويسي و راه اصلاح آن ها آمده است و خواننده مي تواند آن را براي مراجعهٔ دوباره نگه دارد.",
            "اين فهرست به صورت جدول هاي كوتاه آمده است تا خواننده بتواند به سرعت اشتباه خود را پيدا كند و شكل درست آن را به ياد بسپارد."
        ])
    ];

    /// <summary>ساخت docx واقعی با سرتیتر Heading1 برای هر فصل و پاراگراف‌های بدنه.</summary>
    private static byte[] BuildMultiChapterDocx()
    {
        using var stream = new MemoryStream();
        using (var package = WordprocessingDocument.Create(stream, WordprocessingDocumentType.Document))
        {
            var mainPart = package.AddMainDocumentPart();
            var body = new Body();
            mainPart.Document = new Document(body);

            foreach (var chapter in Chapters)
            {
                body.Append(new Paragraph(
                    new ParagraphProperties(new ParagraphStyleId { Val = "Heading1" }),
                    new Run(new Text(chapter.Title) { Space = SpaceProcessingModeValues.Preserve })));

                foreach (var text in chapter.Paragraphs)
                {
                    body.Append(new Paragraph(new Run(
                        new Text(text) { Space = SpaceProcessingModeValues.Preserve })));
                }
            }

            mainPart.Document.Save();
        }

        return stream.ToArray();
    }

    /// <summary>کارگر واقعی پردازش با چانک‌بند docx و ویرایشگر پایهٔ فارسی.</summary>
    private static BookProcessingWorker CreateWorker(AppDbContext db, InMemoryBookFileStorage storage) =>
        new(
            new BookProcessingChannel(),
            new TestScopeFactory(db),
            new DocxBookChunker(Options.Create(new ChunkingOptions()), new PersianTextNormalizer()),
            storage,
            [new PersianBasicProofreader()],
            NullLogger<BookProcessingWorker>.Instance);

    /// <summary>چانک باید همان فصل باشد، کامل، پردازش‌شده و با پیشنهادهای معتبر.</summary>
    private static void AssertChunkMatchesChapter(BookChunkDto chunk, int index)
    {
        var chapter = Chapters[index];

        Assert.AreEqual(index, chunk.ChunkIndex);
        Assert.AreEqual(chapter.Title, chunk.ChapterTitle);
        Assert.AreEqual(BookChunkStatus.Completed, chunk.Status);
        Assert.AreEqual(chunk.OriginalText, chunk.EditedText);
        Assert.IsTrue(chunk.Suggestions.Count > 0, $"چانک «{chapter.Title}» هیچ پیشنهادی تولید نکرد.");

        // همهٔ پاراگراف‌های فصل، بدون گم شدن، در همین چانک‌اند.
        foreach (var paragraph in chapter.Paragraphs)
        {
            Assert.IsTrue(chunk.OriginalText.Contains(paragraph, StringComparison.Ordinal),
                $"پاراگرافی از «{chapter.Title}» در چانک {index} نیست.");
        }

        foreach (var suggestion in chunk.Suggestions)
        {
            Assert.IsTrue(
                suggestion.StartOffset >= 0 && suggestion.EndOffset <= chunk.OriginalText.Length,
                "بازهٔ پیشنهاد خارج از متن چانک است.");
            Assert.AreEqual(
                suggestion.OriginalText,
                chunk.OriginalText.Substring(suggestion.StartOffset, suggestion.EndOffset - suggestion.StartOffset),
                "متن اصلی پیشنهاد با بازهٔ آفست هم‌خوان نیست.");
        }
    }

    [TestMethod]
    public async Task UploadMultiChapterDocx_ShouldProcessToReadyWithChunksAndSuggestions()
    {
        var docx = BuildMultiChapterDocx();
        var storage = new InMemoryBookFileStorage();

        using var db = TestDb.Create();
        var channel = new BookProcessingChannel();
        var service = new BookService(
            db,
            new FakeCurrentUser(CurrentUserId),
            new DateTimeService(),
            storage,
            new DocxBookExporter(),
            channel,
            new UpdateProgressRequestValidator());

        // ۱) آپلود از همان متدی که کنترلر API صدا می‌زند؛ کتاب باید در صف پردازش بنشیند.
        using var stream = new MemoryStream(docx);
        var uploaded = await service.UploadAsync("كتاب آزمايشي.docx", docx.Length, stream);

        Assert.AreEqual(BookDocumentStatus.Uploaded, uploaded.Status);
        Assert.IsTrue(channel.Reader.TryRead(out var queuedBookId) && queuedBookId == uploaded.Id,
            "کتاب آپلودشده در صف پردازش قرار نگرفت.");

        // ۲) پردازش واقعی تا انتهای صف.
        await CreateWorker(db, storage).ProcessAsync(uploaded.Id);

        var status = await service.GetStatusAsync(uploaded.Id);
        Assert.AreEqual(BookDocumentStatus.Ready, status.Status);
        Assert.AreEqual(Chapters.Length, status.ProcessedChunks);
        Assert.IsNull(status.ErrorMessage);

        // ۳) یک چانک برای هر فصل، به ترتیب، با متن و پیشنهادهای همان فصل.
        var chunks = await service.GetChunksAsync(uploaded.Id);
        Assert.AreEqual(Chapters.Length, chunks.Count);
        for (var i = 0; i < chunks.Count; i++)
        {
            AssertChunkMatchesChapter(chunks[i], i);
        }

        // ۴) پیشنهادها در انتظار تصمیم‌اند و خطاهای عمدی ي/ك را گرفته‌اند.
        var suggestions = chunks.SelectMany(c => c.Suggestions).ToList();
        Assert.IsTrue(suggestions.Count >= Chapters.Length * 2,
            $"برای متن پر از خطا فقط {suggestions.Count} پیشنهاد ساخته شد.");
        Assert.IsTrue(suggestions.All(s => s.Status == SuggestionStatus.Pending));
        Assert.IsTrue(suggestions.Any(s => s.OriginalText == "ي"), "هیچ پیشنهادی برای «ي» عربی ساخته نشد.");
        Assert.IsTrue(suggestions.Any(s => s.OriginalText == "ك"), "هیچ پیشنهادی برای «ك» عربی ساخته نشد.");

        // ۵) خواندن API دقیقاً همان پیشنهادهای ذخیره‌شده در پایگاه داده است.
        var chunkIds = await db.BookChunks
            .Where(c => c.BookDocumentId == uploaded.Id)
            .Select(c => c.Id)
            .ToListAsync();
        Assert.AreEqual(suggestions.Count,
            await db.ChunkSuggestions.CountAsync(s => chunkIds.Contains(s.BookChunkId)));

        TestContext.WriteLine(
            "کتاب تا Ready رفت: {0} چانک، {1} پیشنهاد، {2} واژه.",
            chunks.Count, suggestions.Count, chunks.Sum(c => c.WordCount));
    }
}
