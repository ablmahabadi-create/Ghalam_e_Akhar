using System.Text.RegularExpressions;

namespace QalamAkhar.Application.Features.Documents.Analysis;

/// <summary>بازه‌ای از متن با آفست شروع و طول.</summary>
public readonly record struct TextSpan(int Start, int Length)
{
    /// <summary>پایان بازه (غیرشامل).</summary>
    public int End => Start + Length;
}

/// <summary>
/// ابزارهای مشترک کار با متن فارسی: نشانه‌گذاری واژه، جمله و پاراگراف.
/// همهٔ آفست‌ها نسبت به همان رشتهٔ ورودی محاسبه می‌شوند و رشته هرگز تغییر نمی‌کند.
/// </summary>
public static class PersianText
{
    /// <summary>نویسهٔ نیم‌فاصله (ZWNJ).</summary>
    public const char Zwnj = '\u200C';

    private static readonly Regex WordRegex = new(
        @"[\p{L}\p{N}]+(?:[\u200C'’][\p{L}\p{N}]+)*",
        RegexOptions.CultureInvariant | RegexOptions.Compiled);

    private static readonly Regex LetterRegex = new(@"\p{L}", RegexOptions.CultureInvariant | RegexOptions.Compiled);

    private static readonly char[] Terminators = ['!', '?', '؟', '…'];

    /// <summary>فهرست واژه‌ها به‌همراه موقعیت آن‌ها.</summary>
    public static IReadOnlyList<TextSpan> Words(string text)
    {
        if (string.IsNullOrEmpty(text))
        {
            return [];
        }

        var spans = new List<TextSpan>();
        foreach (Match match in WordRegex.Matches(text))
        {
            spans.Add(new TextSpan(match.Index, match.Length));
        }

        return spans;
    }

    /// <summary>شمارش واژه‌های متن.</summary>
    public static int CountWords(string? text) => string.IsNullOrEmpty(text) ? 0 : Words(text).Count;

    /// <summary>تقسیم متن به جمله‌ها با پشتیبانی از علائم فارسی و اعداد اعشاری.</summary>
    public static IReadOnlyList<TextSpan> Sentences(string text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return [];
        }

        var spans = new List<TextSpan>();
        var length = text.Length;
        var index = 0;

        while (index < length)
        {
            while (index < length && char.IsWhiteSpace(text[index]))
            {
                index++;
            }

            if (index >= length)
            {
                break;
            }

            var start = index;
            var end = index;

            while (index < length)
            {
                var ch = text[index];

                if (ch == '\n')
                {
                    index++;
                    break;
                }

                var isTerminator = Array.IndexOf(Terminators, ch) >= 0 ||
                    (ch == '.' && !IsDecimalPoint(text, index));

                if (isTerminator)
                {
                    index++;
                    while (index < length && (Array.IndexOf(Terminators, text[index]) >= 0 || text[index] == '.'))
                    {
                        index++;
                    }

                    if (index < length && text[index] is '"' or '\u00BB' or ')' or ']' or '”')
                    {
                        index++;
                    }

                    end = index;
                    break;
                }

                if (!char.IsWhiteSpace(ch))
                {
                    end = index + 1;
                }

                index++;
            }

            if (end > start)
            {
                spans.Add(new TextSpan(start, end - start));
            }
        }

        return spans;
    }

    /// <summary>تقسیم متن به پاراگراف‌ها بر اساس خطوط غیرخالی.</summary>
    public static IReadOnlyList<TextSpan> Paragraphs(string text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return [];
        }

        var spans = new List<TextSpan>();
        var start = -1;
        var end = -1;

        for (var i = 0; i < text.Length; i++)
        {
            var ch = text[i];
            if (ch == '\n')
            {
                if (start >= 0 && end > start)
                {
                    spans.Add(new TextSpan(start, end - start));
                }

                start = -1;
                end = -1;
                continue;
            }

            if (!char.IsWhiteSpace(ch))
            {
                if (start < 0)
                {
                    start = i;
                }

                end = i + 1;
            }
        }

        if (start >= 0 && end > start)
        {
            spans.Add(new TextSpan(start, end - start));
        }

        return spans;
    }

    /// <summary>آیا متن عمدتاً فارسی/عربی است.</summary>
    public static bool IsPersianDocument(string text)
    {
        var persian = 0;
        var latin = 0;

        foreach (var ch in text)
        {
            if (ch is >= '\u0600' and <= '\u06FF')
            {
                persian++;
            }
            else if (ch is >= 'a' and <= 'z' or >= 'A' and <= 'Z')
            {
                latin++;
            }
        }

        return persian > 0 && persian >= latin;
    }

    /// <summary>شمارش نویسه‌های حرفی (بدون فاصله و نشانه).</summary>
    public static int CountLetters(string text) => LetterRegex.Matches(text).Count;

    /// <summary>سرعت مطالعهٔ تقریبی (۲۰۰ واژه در دقیقه).</summary>
    public static double ReadingMinutes(int wordCount) => Math.Round(wordCount / 200.0, 1);

    private static bool IsDecimalPoint(string text, int index) =>
        index > 0 &&
        index + 1 < text.Length &&
        char.IsDigit(text[index - 1]) &&
        char.IsDigit(text[index + 1]);
}
