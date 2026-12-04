using System.Text.Json;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using FluentValidation;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Application.Features.Documents.Analysis;

namespace QalamAkhar.Infrastructure.Documents;

/// <summary>
/// چانک‌بند docx با DocumentFormat.OpenXml:
/// مرز فصل بر اساس سرتیترهای Heading 1/2 در سطح بدنهٔ سند؛ فصل بلندتر از سقف واژه
/// تنها در مرز پاراگراف شکسته می‌شود و هیچ‌گاه میان جمله یا پاراگراف بریده نمی‌شود.
/// هر چانک فهرست ایندکس پاراگراف‌های خود را به‌صورت ElementMappingJson نگه می‌دارد
/// تا خروجی، همان پاراگراف‌ها را در کپی فایل اصلی به‌روزرسانی کند.
/// </summary>
public sealed class DocxBookChunker : IBookChunker
{
    /// <summary>سقف واژه‌های هر چانک (در بازهٔ ۱۵۰۰ تا ۲۰۰۰ درخواست‌شده).</summary>
    public const int MaxChunkWords = 1800;

    private const string ContinuationSuffix = " (ادامه)";
    private const string ParagraphSeparator = "\n\n";

    /// <inheritdoc />
    public BookChunkingResult Chunk(Stream docxStream)
    {
        using var package = WordprocessingDocument.Open(docxStream, false);
        var body = package.MainDocumentPart?.Document?.Body;

        if (body is null)
        {
            throw new ValidationException("سند ارسالی فاقد بدنهٔ متنی است.");
        }

        // ترتیب پاراگراف‌ها باید میان چانک‌بندی و خروجی یکسان بماند؛
        // Descendants شامل پاراگراف‌های داخل جدول‌ها هم می‌شود.
        var paragraphs = body.Descendants<Paragraph>().ToList();
        if (paragraphs.Count == 0)
        {
            throw new ValidationException("متنی در فایل ارسالی پیدا نشد.");
        }

        var infos = new (int Index, string Text, int Words, bool IsChapterStart, string? HeadingText)[paragraphs.Count];
        var totalWords = 0;
        for (var i = 0; i < paragraphs.Count; i++)
        {
            var text = paragraphs[i].InnerText ?? string.Empty;
            var words = CountWords(text);
            totalWords += words;

            var isBodyLevel = paragraphs[i].Parent is Body;
            var heading = isBodyLevel ? ResolveHeadingTitle(paragraphs[i]) : null;

            infos[i] = (i, text, words, heading is not null, heading);
        }

        var drafts = new List<BookChunkDraft>();
        var chapterTitle = "مقدمه";
        var current = new List<int>();
        var currentWords = 0;
        var chapterStarted = false;

        for (var i = 0; i < infos.Length; i++)
        {
            var info = infos[i];

            if (info.IsChapterStart && (chapterStarted || current.Count > 0))
            {
                CloseCurrent();
                chapterTitle = info.HeadingText!;
            }
            else if (info.IsChapterStart)
            {
                chapterTitle = info.HeadingText!;
            }

            // شکست فصل بلند فقط پیش از پاراگراف بعدی؛ پاراگراف هرگز نصف نمی‌شود.
            if (current.Count > 0 && currentWords + info.Words > MaxChunkWords)
            {
                CloseCurrent();
                chapterTitle += ContinuationSuffix;
            }

            current.Add(info.Index);
            currentWords += info.Words;
            chapterStarted = true;
        }

        CloseCurrent();

        if (drafts.Count == 0)
        {
            throw new ValidationException("متنی در فایل ارسالی پیدا نشد.");
        }

        return new BookChunkingResult(paragraphs.Count, totalWords, drafts);

        void CloseCurrent()
        {
            if (current.Count == 0)
            {
                return;
            }

            var texts = current.Select(index => infos[index].Text).ToList();
            var text = string.Join(ParagraphSeparator, texts);
            drafts.Add(new BookChunkDraft(
                drafts.Count,
                chapterTitle,
                text,
                CountWords(text),
                JsonSerializer.Serialize(current)));

            current = [];
            currentWords = 0;
        }
    }

    /// <summary>عنوان فصل از سرتیترهای Heading 1/2 در سطح بدنه؛ غیر از آن null.</summary>
    private static string? ResolveHeadingTitle(Paragraph paragraph)
    {
        var styleId = paragraph.ParagraphProperties?.ParagraphStyleId?.Val?.Value;
        if (string.IsNullOrWhiteSpace(styleId))
        {
            return null;
        }

        var normalized = styleId.Replace(" ", string.Empty).ToLowerInvariant();
        var isChapterHeading = normalized.Contains("heading1", StringComparison.Ordinal) ||
                               normalized.Contains("heading2", StringComparison.Ordinal);

        return isChapterHeading && paragraph.InnerText.Length > 0
            ? paragraph.InnerText
            : null;
    }

    /// <summary>شمار واژه بر اساس دنباله‌های حروف/اعداد (هم‌راستا با PersianText.CountWords).</summary>
    private static int CountWords(string text) => PersianText.CountWords(text);
}
