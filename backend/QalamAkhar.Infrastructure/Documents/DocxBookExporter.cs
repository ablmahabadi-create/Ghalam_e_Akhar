using System.Text;
using System.Text.Json;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using Microsoft.Extensions.Configuration;
using QalamAkhar.Application.Features.Books.Processing;

namespace QalamAkhar.Infrastructure.Documents;

/// <summary>
/// سازندهٔ خروجی docx ویراسته با حفظ ۱۰۰٪ ساختار سند اصلی:
/// فایل اصلی به‌صورت کپی باز می‌شود و ویرایش هر پاراگراف «در سطح Run» اعمال می‌گردد.
/// برای هر پاراگراف، متن فعلی از دنبالهٔ <c>w:t</c>ها ساخته می‌شود، تفاوت متن ویراسته
/// با آن محاسبه می‌گردد و فقط بازهٔ تغییر یافته جایگزین می‌شود؛ بنابراین <c>w:rPr</c>
/// (بولد، ایتالیک، زیرخط، رنگ، فونت، اندازه و RTL) هر Run دیگری دست‌نخورده می‌ماند.
/// تصاویر و اشیای گرافیکی (<c>w:drawing</c>/<c>w:pict</c>)، نشانگرهای پاورقی
/// (<c>w:footnoteReference</c>) و همهٔ المان‌های غیرمتنی هرگز حذف یا بازسازی نمی‌شوند،
/// و جدول‌ها به‌عنوان بخشی از ساختار سند عیناً باقی می‌مانند.
/// </summary>
public sealed class DocxBookExporter(IConfiguration? configuration = null) : IBookExporter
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
            var document = package.MainDocumentPart?.Document;
            var body = document?.Body;

            if (body is not null && document is not null)
            {
                ApplyEdits(body, edits);
                PublisherBookFormatting.Apply(
                    package.MainDocumentPart!, body,
                    configuration?["PublisherExport:Language"], configuration?["PublisherExport:Trim"]);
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
            if (lines.Length != mapping.Count && !edit.AllowParagraphChanges)
            {
                continue;
            }

            for (var k = 0; k < mapping.Count; k++)
            {
                var paragraphIndex = mapping[k];
                if (paragraphIndex < 0 || paragraphIndex >= paragraphs.Count)
                {
                    continue;
                }

                var text = k == mapping.Count - 1 && lines.Length > mapping.Count
                    ? string.Join(" ", lines.Skip(k))
                    : k < lines.Length ? lines[k] : string.Empty;
                ApplyParagraphText(paragraphs[paragraphIndex], text);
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
    /// اعمال متن ویراسته روی یک پاراگراف با کمترین تغییر ممکن:
    /// پیشوند/پسوند مشترک دست‌نخورده می‌ماند و فقط بازهٔ میانی در همان Runهایی که
    /// آن بازه را پوشش می‌دهند جایگزین می‌شود، بنابراین قالب درون‌خطی حفظ می‌گردد.
    /// </summary>
    private static void ApplyParagraphText(Paragraph paragraph, string newText)
    {
        // متن هر پاراگراف چانک بدون شکست خط است؛ برای امنیت، شکست خط احتمالی به فاصله تبدیل می‌شود.
        var replacementText = newText
            .Replace("\r\n", " ", StringComparison.Ordinal)
            .Replace('\r', ' ')
            .Replace('\n', ' ');

        var segments = paragraph.Descendants<Text>().ToList();
        var originalText = Concatenate(segments);

        if (string.Equals(originalText, replacementText, StringComparison.Ordinal))
        {
            return;
        }

        if (segments.Count == 0)
        {
            // پاراگراف بدون Run متنی (مثلاً فقط تصویر): یک Run ساده به انتها افزوده می‌شود.
            paragraph.Append(new Run(new Text(replacementText) { Space = SpaceProcessingModeValues.Preserve }));
            return;
        }

        var prefix = 0;
        while (prefix < originalText.Length &&
               prefix < replacementText.Length &&
               originalText[prefix] == replacementText[prefix])
        {
            prefix++;
        }

        var suffix = 0;
        while (suffix < originalText.Length - prefix &&
               suffix < replacementText.Length - prefix &&
               originalText[originalText.Length - 1 - suffix] == replacementText[replacementText.Length - 1 - suffix])
        {
            suffix++;
        }

        var endExclusive = originalText.Length - suffix;
        var replacement = replacementText.Substring(prefix, replacementText.Length - prefix - suffix);

        // Run لنگر: Runی که بازهٔ تغییر از آن آغاز می‌شود؛ متن جایگزین قالب همان Run را می‌گیرد.
        var anchorIndex = segments.Count - 1;
        var runningOffset = 0;
        for (var i = 0; i < segments.Count; i++)
        {
            var length = segments[i].Text.Length;
            if (prefix >= runningOffset && prefix <= runningOffset + length)
            {
                anchorIndex = i;
                break;
            }

            runningOffset += length;
        }

        runningOffset = 0;
        for (var i = 0; i < segments.Count; i++)
        {
            var segment = segments[i];
            var original = segment.Text;
            var segmentStart = runningOffset;
            var segmentEnd = runningOffset + original.Length;
            runningOffset = segmentEnd;

            if (i == anchorIndex)
            {
                var localStart = Math.Clamp(prefix - segmentStart, 0, original.Length);
                var localEnd = Math.Clamp(endExclusive - segmentStart, localStart, original.Length);

                segment.Text = string.Concat(
                    original.AsSpan(0, localStart),
                    replacement,
                    original.AsSpan(localEnd));

                segment.Space = SpaceProcessingModeValues.Preserve;
                continue;
            }

            // Runهای دیگر فقط در همان بازهٔ حذف‌شده تغییر می‌کنند؛ قالبشان دست‌نخورده است.
            if (segmentEnd <= prefix || segmentStart >= endExclusive)
            {
                continue;
            }

            var cutStart = Math.Clamp(prefix - segmentStart, 0, original.Length);
            var cutEnd = Math.Clamp(endExclusive - segmentStart, cutStart, original.Length);

            segment.Text = string.Concat(
                original.AsSpan(0, cutStart),
                original.AsSpan(cutEnd));

            segment.Space = SpaceProcessingModeValues.Preserve;
        }
    }

    private static string Concatenate(IEnumerable<Text> segments)
    {
        var builder = new StringBuilder();
        foreach (var segment in segments)
        {
            builder.Append(segment.Text);
        }

        return builder.ToString();
    }
}
