using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using FluentValidation;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Infrastructure.Documents;

namespace QalamAkhar.Tests.Features.Books;

/// <summary>
/// آزمون‌های چانک‌بند docx: مرز فصل با Heading 1/2 و شکست فصل بلند در مرز پاراگراف.
/// </summary>
[TestClass]
public sealed class DocxBookChunkerTests
{
    private static byte[] BuildDocx(Action<Body> build)
    {
        using var stream = new MemoryStream();
        using (var package = WordprocessingDocument.Create(stream, WordprocessingDocumentType.Document))
        {
            var mainPart = package.AddMainDocumentPart();
            var body = new Body();
            mainPart.Document = new DocumentFormat.OpenXml.Wordprocessing.Document(body);
            build(body);
            mainPart.Document.Save();
        }

        return stream.ToArray();
    }

    private static void AppendParagraph(Body body, string text, string? style = null, bool bold = false)
    {
        var paragraph = new Paragraph();
        if (style is not null)
        {
            paragraph.Append(new ParagraphProperties(new ParagraphStyleId { Val = style }));
        }

        var run = new Run();
        if (bold)
        {
            run.Append(new RunProperties(new Bold()));
        }

        run.Append(new Text(text) { Space = SpaceProcessingModeValues.Preserve });
        paragraph.Append(run);
        body.Append(paragraph);
    }

    private static IReadOnlyList<string> RepeatParagraphs(Body body, string prefix, int count, int wordsPerParagraph)
    {
        var result = new List<string>(count);
        for (var i = 0; i < count; i++)
        {
            var sentence = $"{prefix} {string.Join(' ', Enumerable.Repeat("واژه", wordsPerParagraph))} پایان {i}.";
            result.Add(sentence);
            AppendParagraph(body, sentence);
        }

        return result;
    }

    [TestMethod]
    public void Chunk_WithHeadings_ShouldSplitAtHeading1And2()
    {
        var chunker = new DocxBookChunker();
        using var stream = new MemoryStream(BuildDocx(body =>
        {
            AppendParagraph(body, "مقدمهٔ کتاب به فارسی.", null);
            AppendParagraph(body, "فصل اول: آشنایی", "Heading1");
            AppendParagraph(body, "پاراگراف اول فصل اول.");
            AppendParagraph(body, "پاراگراف دوم فصل اول.");
            AppendParagraph(body, "بخش دوم فصل", "Heading2");
            AppendParagraph(body, "پاراگراف بخش دوم.");
            AppendParagraph(body, "فصل دوم: پایانی", "Heading1");
            AppendParagraph(body, "پاراگراف فصل دوم.");
        }));

        var result = chunker.Chunk(stream);

        // هر دو سطح Heading 1 و Heading 2 مرز چانک‌اند: مقدمه، فصل اول، بخش دوم، فصل دوم.
        Assert.AreEqual(4, result.Chunks.Count);
        Assert.AreEqual("مقدمه", result.Chunks[0].ChapterTitle);
        Assert.AreEqual("فصل اول: آشنایی", result.Chunks[1].ChapterTitle);
        Assert.AreEqual("بخش دوم فصل", result.Chunks[2].ChapterTitle);
        Assert.AreEqual("فصل دوم: پایانی", result.Chunks[3].ChapterTitle);
        Assert.IsTrue(result.Chunks[0].Text.Contains("مقدمهٔ کتاب"));
        Assert.IsTrue(result.Chunks[1].Text.Contains("پاراگراف اول فصل اول"));
        Assert.IsFalse(result.Chunks[1].Text.Contains("پاراگراف بخش دوم"));
        Assert.IsTrue(result.Chunks[2].Text.Contains("پاراگراف بخش دوم"));
        Assert.IsFalse(result.Chunks[2].Text.Contains("پاراگراف فصل دوم"));
        Assert.IsTrue(result.Chunks[3].Text.Contains("پاراگراف فصل دوم"));
        CollectionAssert.AreEqual(new[] { 0, 1, 2, 3 }, result.Chunks.Select(c => c.ChunkIndex).ToList());
    }

    [TestMethod]
    public void Chunk_WithLongChapter_ShouldSplitAtParagraphBoundaryOnly()
    {
        var chunker = new DocxBookChunker();
        var sentences = new List<string>();
        using var stream = new MemoryStream(BuildDocx(body =>
        {
            AppendParagraph(body, "فصل بلند", "Heading1");
            sentences.AddRange(RepeatParagraphs(body, "جملهٔ آزمایشی", 40, 60));
        }));

        var result = chunker.Chunk(stream);

        // هر پاراگراف ۶۲ واژه دارد؛ ۴۰ پاراگراف ≈ ۲۴۸۰ واژه و سقف چانک ۱۸۰۰ است.
        Assert.IsTrue(result.Chunks.Count >= 2, "فصل بلند باید به چند چانک بشکند.");
        Assert.AreEqual("فصل بلند", result.Chunks[0].ChapterTitle);
        Assert.IsTrue(result.Chunks[1].ChapterTitle.StartsWith("فصل بلند (ادامه)"));

        foreach (var chunk in result.Chunks)
        {
            Assert.IsTrue(chunk.WordCount <= DocxBookChunker.MaxChunkWords + 70,
                "چانک نباید به‌طور معنادار از سقف بزرگ‌تر شود.");

            // هیچ جمله‌ای نصف نشده باشد: هر جملهٔ کامل سرجایش در یکی از چانک‌ها دیده شود.
            foreach (var sentence in sentences)
            {
                var contained = result.Chunks.Any(c => c.Text.Contains(sentence, StringComparison.Ordinal));
                Assert.IsTrue(contained, "یک پاراگراف کامل بین دو چانک گم یا نصف شده است.");
            }
        }

        // مجموع واژه‌ها حفظ شده باشد: واژه‌های همهٔ پاراگراف‌ها + سرتیترها، بدون گم شدن.
        var totalChunkWords = result.Chunks.Sum(c => c.WordCount);
        Assert.AreEqual(result.TotalWords, totalChunkWords);
    }

    [TestMethod]
    public void Chunk_ShouldMapAllParagraphsInDocumentOrder()
    {
        var chunker = new DocxBookChunker();
        using var stream = new MemoryStream(BuildDocx(body =>
        {
            AppendParagraph(body, "پاراگراف صفر");
            AppendParagraph(body, "فصل یک", "Heading1");
            AppendParagraph(body, "پاراگراف داخل فصل");
            AppendParagraph(body, "نویسهٔ جدول", "Heading2");

            // جدول: پاراگراف‌های سلول هم باید در نگاشت بیایند.
            var cell = new TableCell(new Paragraph(new Run(new Text("متن داخل جدول"))));
            body.Append(new Table(new TableRow(cell)));

            AppendParagraph(body, "پاراگراف پس از جدول");
        }));

        var result = chunker.Chunk(stream);

        var allIndices = result.Chunks
            .SelectMany(c => System.Text.Json.JsonSerializer.Deserialize<List<int>>(c.ElementMappingJson)!)
            .OrderBy(i => i)
            .ToList();

        Assert.AreEqual(6, result.TotalParagraphs);
        CollectionAssert.AreEqual(Enumerable.Range(0, 6).ToList(), allIndices);
        Assert.IsTrue(result.Chunks[2].Text.Contains("متن داخل جدول"), "پاراگراف داخل جدول باید در چانک بیاید.");
    }

    [TestMethod]
    public void Chunk_WithEmptyDocument_ShouldThrowValidation()
    {
        var chunker = new DocxBookChunker();
        using var stream = new MemoryStream(BuildDocx(body => { }));

        Assert.ThrowsException<ValidationException>(() => chunker.Chunk(stream));
    }
}
