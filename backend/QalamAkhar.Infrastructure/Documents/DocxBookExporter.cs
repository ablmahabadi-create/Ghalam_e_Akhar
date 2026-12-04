using System.Text.Json;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using QalamAkhar.Application.Features.Books.Processing;

namespace QalamAkhar.Infrastructure.Documents;

/// <summary>
/// سازندهٔ خروجی docx ویراسته با حفظ ۱۰۰٪ ساختار سند اصلی:
/// فایل اصلی به‌صورت کپی باز می‌شود و «فقط» متنِ پاراگراف‌های ویراسته، داخل
/// Run/Text همان پاراگراف جایگزین می‌گردد. هیچ پاراگراف یا جدولی بازسازی نمی‌شود؛
/// تصاویر، جدول‌ها، سرصفحه/پاصفحه، پانویس‌ها، سبک‌ها، RTL، فهرست‌ها و شکست صفحه
/// پاراگراف‌های دست‌نخورده عیناً باقی می‌مانند.
/// </summary>
public sealed class DocxBookExporter : IBookExporter
{
    private const string ParagraphSeparator = "\n\n";

    /// <inheritdoc />
    public byte[] Export(Stream originalDocx, IReadOnlyList<BookChunkEdit> edits)
    {
        using var buffer = new MemoryStream();
        originalDocx.CopyTo(buffer);
        buffer.Position = 0;

        using (var package = WordprocessingDocument.Open(buffer, true))
        {
            var mainPart = package.MainDocumentPart;
            var document = mainPart?.Document;
            var body = document?.Body;
            if (body is not null && document is not null)
            {
                ApplyEdits(body, edits);
                document.Save();
            }
        }

        return buffer.ToArray();
    }

    private static void ApplyEdits(Body body, IReadOnlyList<BookChunkEdit> edits)
    {
        var paragraphs = body.Descendants<Paragraph>().ToList();
        if (paragraphs.Count == 0)
        {
            return;
        }

        foreach (var edit in edits)
        {
            var mapping = ParseMapping(edit.ElementMappingJson);
            if (mapping.Count == 0)
            {
                continue;
            }

            var lines = edit.EditedText.Split(ParagraphSeparator);
            if (lines.Length != mapping.Count)
            {
                // ناسازگاری نگاشت و متن: برای حفظ ساختار، این چانک دست‌نخورده می‌ماند.
                continue;
            }

            for (var k = 0; k < mapping.Count; k++)
            {
                var paragraphIndex = mapping[k];
                if (paragraphIndex < 0 || paragraphIndex >= paragraphs.Count)
                {
                    continue;
                }

                var paragraph = paragraphs[paragraphIndex];
                var newText = lines[k];
                var currentText = paragraph.InnerText ?? string.Empty;

                if (string.Equals(newText, currentText, StringComparison.Ordinal))
                {
                    continue;
                }

                ReplaceParagraphText(paragraph, newText);
            }
        }
    }

    private static List<int> ParseMapping(string json)
    {
        try
        {
            var mapping = JsonSerializer.Deserialize<List<int>>(json);
            return mapping ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }

    /// <summary>
    /// جایگزینی متن پاراگراف بدون تغییر ساختار: متن کامل به نخستین Run دارای Text می‌رود
    /// (شکست‌های خط داخل متن به Break تبدیل می‌شوند) و فقط محتوای Text بقیهٔ Runها خالی می‌شود؛
    /// Runهای بدون متن (تصویر و مانند آن) دست‌نخورده می‌مانند.
    /// </summary>
    private static void ReplaceParagraphText(Paragraph paragraph, string newText)
    {
        var textRuns = paragraph.Descendants<Run>()
            .Where(run => run.Elements<Text>().Any())
            .ToList();

        if (textRuns.Count == 0)
        {
            // پاراگراف بدون Run متنی: یک Run ساده به انتها اضافه می‌شود (ساختار پاراگراف حفظ می‌شود).
            paragraph.Append(BuildRuns(newText));
            return;
        }

        var first = textRuns[0];
        SetRunText(first, newText);

        foreach (var run in textRuns.Skip(1))
        {
            ClearRunText(run);
        }
    }

    /// <summary>نوشتن متن جدید در Run: شکست‌های خط به Break تبدیل و فاصله‌ها Preserve می‌شوند.</summary>
    private static void SetRunText(Run run, string text)
    {
        foreach (var child in run.ChildElements.ToList())
        {
            if (child is Text or Break or TabChar or CarriageReturn)
            {
                run.RemoveChild(child);
            }
        }

        foreach (var element in BuildRuns(text))
        {
            run.Append(element);
        }
    }

    /// <summary>خالی‌کردن فقط محتوای متنی Run (خود Run و قالب آن باقی می‌ماند).</summary>
    private static void ClearRunText(Run run)
    {
        foreach (var child in run.ChildElements.ToList())
        {
            if (child is Text or Break or TabChar or CarriageReturn)
            {
                run.RemoveChild(child);
            }
        }
    }

    private static IEnumerable<OpenXmlElement> BuildRuns(string text)
    {
        var parts = text.Replace("\r\n", "\n").Split('\n');
        for (var i = 0; i < parts.Length; i++)
        {
            if (i > 0)
            {
                yield return new Break();
            }

            if (parts[i].Length == 0)
            {
                continue;
            }

            yield return new Text(parts[i]) { Space = SpaceProcessingModeValues.Preserve };
        }
    }
}
