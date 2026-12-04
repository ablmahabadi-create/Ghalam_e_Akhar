using System.Text.RegularExpressions;
using QalamAkhar.Application.Features.Documents.Analysis;
using QalamAkhar.Application.Features.Documents.DTOs;

namespace QalamAkhar.Application.Features.Documents.Services;

/// <summary>
/// محاسبهٔ سنجه‌های «شباهت درون‌کتابخانه‌ای» و «نشانه‌های متن ماشینی».
/// هر دو سنجه آماری و شفاف‌اند و ادعای قطعیت نمی‌کنند.
/// </summary>
public static class DocumentInsightsCalculator
{
    private static readonly Regex PunctuationRegex = new(@"[^\p{L}\p{N}\u200C]+", RegexOptions.CultureInvariant);

    private static readonly string[] Connectors =
    [
        "همچنین", "علاوه بر این", "بنابراین", "در نتیجه", "به طور کلی", "در نهایت",
        "از سوی دیگر", "به عبارت دیگر", "در این راستا", "بر این اساس",
    ];

    private static readonly HashSet<string> StopWords = new(StringComparer.Ordinal)
    {
        "و", "در", "به", "از", "که", "این", "آن", "را", "با", "برای", "است", "بود", "شد",
        "هم", "تا", "بر", "اما", "یا", "اگر", "چون", "هر", "همه", "یک", "شده", "شود",
        "کرد", "کند", "دارد", "دارند", "داشت", "نیست", "خود", "ما", "شما", "او",
    };

    /// <summary>مقایسهٔ سند جاری با سایر اسناد کاربر بر پایهٔ شباهت کسینوسی مجموعهٔ واژه‌ها.</summary>
    public static SimilarityResultDto Compare(IEnumerable<(Guid Id, string Title, string PlainText)> others, string currentText)
    {
        var current = TokenSet(currentText);
        var matches = new List<SimilarityMatchDto>();

        if (current.Count > 0)
        {
            foreach (var (id, title, plainText) in others)
            {
                var other = TokenSet(plainText);
                if (other.Count == 0)
                {
                    continue;
                }

                var intersection = current.Count(token => other.Contains(token));
                var similarity = intersection / Math.Sqrt((double)current.Count * other.Count);
                if (similarity >= 0.08)
                {
                    matches.Add(new SimilarityMatchDto(id, title, Math.Round(similarity * 100, 1)));
                }
            }
        }

        var ordered = matches.OrderByDescending(m => m.Similarity).Take(3).ToList();
        var note = ordered.Count == 0
            ? "هیچ شباهت معناداری با سایر اسناد کتابخانهٔ شما پیدا نشد. این بررسی فقط درون کتابخانهٔ شما انجام می‌شود و به پایگاه‌های اینترنتی متصل نیست."
            : "این درصدها از مقایسهٔ واژگانی با سایر اسناد کتابخانهٔ شما به دست آمده است و جایگزین بررسی سرقت ادبی در وب نیست.";

        return new SimilarityResultDto(ordered, note);
    }

    /// <summary>سنجهٔ آماری نشانه‌های متن ماشینی.</summary>
    public static AiDetectionResultDto EstimateAiLikeness(string text)
    {
        var sentences = PersianText.Sentences(text);
        var words = PersianText.CountWords(text);

        if (sentences.Count < 3 || words < 25)
        {
            return new AiDetectionResultDto(
                0,
                "متن کوتاه",
                "برای سنجش آماری، متن باید دست‌کم سه جمله و ۲۵ واژه داشته باشد.",
                []);
        }

        var lengths = sentences.Select(s => PersianText.CountWords(text.Substring(s.Start, s.Length))).ToList();
        var mean = lengths.Average();
        var variance = lengths.Sum(l => Math.Pow(l - mean, 2)) / lengths.Count;
        var deviation = Math.Sqrt(variance);
        var burstiness = mean == 0 ? 0 : deviation / mean;

        var unique = new HashSet<string>(StringComparer.Ordinal);
        foreach (var span in PersianText.Words(text))
        {
            unique.Add(text.Substring(span.Start, span.Length));
        }

        var diversity = (double)unique.Count / words;

        var connectorCount = Connectors.Sum(c => CountOccurrences(text, c));
        var connectorDensity = connectorCount / (double)words * 100;

        var uniformity = Clamp01(1 - (burstiness / 1.1));
        var lowDiversity = Clamp01((0.66 - diversity) / 0.36);
        var longSentences = Clamp01((mean - 14) / 16);
        var connectorScore = Clamp01(connectorDensity / 2.5);

        var score = (int)Math.Round(
            (uniformity * 0.38 + lowDiversity * 0.24 + longSentences * 0.22 + connectorScore * 0.16) * 100,
            MidpointRounding.AwayFromZero);

        var label = score switch
        {
            < 30 => "نشانه‌های انسانی",
            < 60 => "نامشخص",
            < 80 => "نشانه‌های متن ماشینی",
            _ => "به‌احتمال زیاد متن ماشینی",
        };

        var factors = new List<AiFactorDto>
        {
            new("burstiness", "تنوع طول جمله‌ها", Math.Round(burstiness, 2),
                "جمله‌های با طول یکنواخت از نشانه‌های متن ماشینی است."),
            new("diversity", "تنوع واژگانی", Math.Round(diversity, 2),
                "نسبت واژه‌های یکتا به کل واژه‌ها؛ مقدار پایین‌تر، تکرار بیشتر را نشان می‌دهد."),
            new("sentence-length", "میانگین طول جمله", Math.Round(mean, 1),
                "جمله‌های بلند و هم‌اندازه، خوانایی ماشینی ایجاد می‌کند."),
            new("connectors", "چگالی واژه‌های پیوندی", Math.Round(connectorDensity, 2),
                "تعداد پیوندهای رایج در هر ۱۰۰ واژه."),
        };

        return new AiDetectionResultDto(
            Math.Clamp(score, 0, 100),
            label,
            "این عدد یک سنجهٔ آماری است، نه حکم قطعی؛ آن را به‌عنوان نشانه در نظر بگیرید و به متن و منابع آن تکیه کنید.",
            factors);
    }

    private static HashSet<string> TokenSet(string text)
    {
        var set = new HashSet<string>(StringComparer.Ordinal);
        var normalized = PunctuationRegex.Replace(text, " ");

        foreach (var span in PersianText.Words(normalized))
        {
            var word = normalized.Substring(span.Start, span.Length);
            if (word.Length >= 3 && !StopWords.Contains(word))
            {
                set.Add(word);
            }
        }

        return set;
    }

    private static int CountOccurrences(string text, string needle)
    {
        var count = 0;
        var index = 0;

        while (index < text.Length)
        {
            var found = text.IndexOf(needle, index, StringComparison.Ordinal);
            if (found < 0)
            {
                break;
            }

            count++;
            index = found + needle.Length;
        }

        return count;
    }

    private static double Clamp01(double value) => Math.Clamp(value, 0, 1);
}
