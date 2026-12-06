using System.Net;
using System.Text;
using System.Text.RegularExpressions;

namespace QalamAkhar.Application.Features.Documents.Analysis;

/// <summary>
/// تبدیل محتوای HTML ویرایشگر به متن ساده.
/// این تبدیل باید دقیقاً با نقشهٔ آفست ویرایشگر (فرانت‌اند) هم‌خوان بماند؛
/// بنابراین هر بلوک با یک نویسهٔ خط جدید و بدون فاصلهٔ اضافی به هم متصل می‌شود.
/// </summary>
public static partial class HtmlText
{
    [GeneratedRegex(@"<\s*(br|/p|/div|/h[1-6]|/li|/blockquote|/tr|/td|/th)\s*/?\s*>|<\s*(p|div|h[1-6]|li|blockquote|tr)\b[^>]*>", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex BlockTagRegex();

    [GeneratedRegex("<[^>]+>", RegexOptions.CultureInvariant)]
    private static partial Regex AnyTagRegex();

    [GeneratedRegex(@"[ \t\u00A0]+", RegexOptions.CultureInvariant)]
    private static partial Regex InlineSpaceRegex();

    [GeneratedRegex(@"\n{3,}", RegexOptions.CultureInvariant)]
    private static partial Regex ManyNewLinesRegex();

    /// <summary>تبدیل HTML به متن ساده با حفظ مرز بلوک‌ها.</summary>
    public static string ToPlainText(string? html)
    {
        if (string.IsNullOrWhiteSpace(html))
        {
            return string.Empty;
        }

        var withBreaks = BlockTagRegex().Replace(html, "\n");
        var withoutTags = AnyTagRegex().Replace(withBreaks, string.Empty);
        var decoded = WebUtility.HtmlDecode(withoutTags);

        var builder = new StringBuilder(decoded.Length);
        foreach (var ch in decoded.Replace("\r\n", "\n").Replace('\r', '\n'))
        {
            builder.Append(ch == '\u00A0' ? ' ' : ch);
        }

        var normalized = InlineSpaceRegex().Replace(builder.ToString(), " ");
        normalized = ManyNewLinesRegex().Replace(normalized, "\n\n");

        var lines = normalized.Split('\n');
        for (var i = 0; i < lines.Length; i++)
        {
            lines[i] = lines[i].Trim();
        }

        return string.Join('\n', lines).Trim();
    }

    /// <summary>Converts editor blocks to the paragraph delimiter used by DOCX chunk mappings.</summary>
    public static string ToParagraphSeparatedPlainText(string? html) =>
        Regex.Replace(ToPlainText(html), @"\n+", "\n\n", RegexOptions.CultureInvariant);

    /// <summary>ساخت HTML ساده از متن خام (برای فایل‌های txt و بازنویسی‌ها).</summary>
    public static string FromPlainText(string? text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return "<p></p>";
        }

        var paragraphs = text
            .Replace("\r\n", "\n")
            .Split('\n')
            .Select(line => line.Trim())
            .Where(line => line.Length > 0)
            .Select(line => $"<p>{WebUtility.HtmlEncode(line)}</p>");

        var html = string.Join(string.Empty, paragraphs);
        return html.Length == 0 ? "<p></p>" : html;
    }
}
