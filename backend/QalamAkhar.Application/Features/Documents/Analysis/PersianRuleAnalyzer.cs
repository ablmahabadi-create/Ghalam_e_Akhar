using System.Text.RegularExpressions;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Documents.Analysis;

/// <summary>
/// موتور تحلیل قواعدی فارسی: نیم‌فاصله، حروف و ارقام عربی، فاصله‌گذاری،
/// علائم نگارشی، جمله‌های طولانی، واژه‌های زائد و لحن غیررسمی.
/// همهٔ قواعد «متن اصلی» و «متن جایگزین» دقیق تولید می‌کنند تا دکمهٔ پذیرش
/// بتواند بدون حدس، متن را جایگزین کند.
/// </summary>
public sealed class PersianRuleAnalyzer : ITextAnalyzer
{
    /// <summary>حداکثر واژه در یک جملهٔ روان.</summary>
    private const int LongSentenceWords = 26;

    /// <summary>حداکثر واژه در یک پاراگراف.</summary>
    private const int LongParagraphWords = 110;

    /// <summary>آستانهٔ تکرار قید تأکیدی.</summary>
    private const int AdverbRepeatThreshold = 4;

    private static readonly Regex MultiSpaceRegex = new(@"[ \t]{2,}", RegexOptions.CultureInvariant);
    private static readonly Regex SpaceBeforePunctuationRegex = new(@"[ \t]+(?=[،؛؟!٬٫:])", RegexOptions.CultureInvariant);
    private static readonly Regex RepeatedWordRegex = new(
        @"(?<![\p{L}\u200C])([\p{L}\u200C]{2,})[ \t]+\1(?![\p{L}\u200C])",
        RegexOptions.CultureInvariant | RegexOptions.IgnoreCase);
    private static readonly Regex ExclamationRegex = new(@"[!]{2,}", RegexOptions.CultureInvariant);
    private static readonly Regex PersianQuestionRegex = new(@"[؟]{2,}", RegexOptions.CultureInvariant);
    private static readonly Regex MiPrefixRegex = new(
        @"(?<![\p{L}\u200C])(نمی|می)[ \t]+(?=[\u0600-\u06FF])",
        RegexOptions.CultureInvariant);
    private static readonly Regex HaSuffixRegex = new(
        @"(?<![\p{L}\u200C])([\u0600-\u06FF]{2,})[ \t]+(ها|های|هایی|هایم|هایت|هایش|هایمان|هایتان|هایشان)(?![\p{L}\u200C])",
        RegexOptions.CultureInvariant);
    private static readonly Regex TarSuffixRegex = new(
        @"(?<![\p{L}\u200C])([\u0600-\u06FF]{3,})[ \t]+(ترین|تری|تر)(?![\p{L}\u200C])",
        RegexOptions.CultureInvariant);

    /// <summary>قیدهایی که تکرار زیادشان متن را ضعیف می‌کند.</summary>
    private static readonly string[] OverusedAdverbs = ["بسیار", "خیلی", "کاملاً", "واقعاً", "قطعاً"];

    private static readonly PhraseRule[] PhraseRules =
    [
        // وضوح: عبارت‌های طولانی و واژه‌های اداری.
        new("در حال حاضر", "اکنون", SuggestionCategory.Clarity, SuggestionSeverity.Medium,
            "کوتاه‌تر بنویسید", "«اکنون» کوتاه‌تر و رساتر از «در حال حاضر» است."),
        new("به منظور", "برای", SuggestionCategory.Clarity, SuggestionSeverity.Medium,
            "کوتاه‌تر بنویسید", "«برای» همان معنا را با واژهٔ کمتر می‌رساند."),
        new("در صورتی که", "اگر", SuggestionCategory.Clarity, SuggestionSeverity.Medium,
            "کوتاه‌تر بنویسید", "«اگر» ساده‌تر و روان‌تر است."),
        new("با توجه به اینکه", "چون", SuggestionCategory.Clarity, SuggestionSeverity.Medium,
            "کوتاه‌تر بنویسید", "«چون» رابطهٔ علت را مستقیم بیان می‌کند."),
        new("با توجه به این که", "چون", SuggestionCategory.Clarity, SuggestionSeverity.Medium,
            "کوتاه‌تر بنویسید", "«چون» رابطهٔ علت را مستقیم بیان می‌کند."),
        new("از آنجا که", "چون", SuggestionCategory.Clarity, SuggestionSeverity.Medium,
            "کوتاه‌تر بنویسید", "«چون» ساده‌تر است."),
        new("از آن جایی که", "چون", SuggestionCategory.Clarity, SuggestionSeverity.Medium,
            "کوتاه‌تر بنویسید", "«چون» ساده‌تر است."),
        new("به عبارت دیگر", "یعنی", SuggestionCategory.Clarity, SuggestionSeverity.Medium,
            "کوتاه‌تر بنویسید", "«یعنی» همان نقش را با یک واژه ایفا می‌کند."),
        new("در خصوص", "درباره", SuggestionCategory.Clarity, SuggestionSeverity.Low,
            "ساده‌تر بنویسید", "«درباره» واژهٔ رایج‌تر فارسی است."),
        new("در رابطه با", "درباره", SuggestionCategory.Clarity, SuggestionSeverity.Low,
            "ساده‌تر بنویسید", "«درباره» واژهٔ رایج‌تر فارسی است."),
        new("در ارتباط با", "درباره", SuggestionCategory.Clarity, SuggestionSeverity.Low,
            "ساده‌تر بنویسید", "«درباره» واژهٔ رایج‌تر فارسی است."),
        new("و یا", "یا", SuggestionCategory.Clarity, SuggestionSeverity.Low,
            "حذف واژهٔ زائد", "«یا» به‌تنهایی هر دو گزینه را پوشش می‌دهد."),
        new("بایستی", "باید", SuggestionCategory.Clarity, SuggestionSeverity.Low,
            "ساده‌تر بنویسید", "«باید» صورت رایج‌تر است."),
        new("می‌باشد", "است", SuggestionCategory.Clarity, SuggestionSeverity.Medium,
            "زبان ساده", "«است» به‌جای «می‌باشد» زبان را روان‌تر می‌کند."),
        new("می باشد", "است", SuggestionCategory.Clarity, SuggestionSeverity.Medium,
            "زبان ساده", "«است» به‌جای «می باشد» زبان را روان‌تر می‌کند."),
        new("می‌باشند", "هستند", SuggestionCategory.Clarity, SuggestionSeverity.Medium,
            "زبان ساده", "«هستند» ساده‌تر از «می‌باشند» است."),
        new("می باشند", "هستند", SuggestionCategory.Clarity, SuggestionSeverity.Medium,
            "زبان ساده", "«هستند» ساده‌تر از «می باشند» است."),
        new("فوق‌الذکر", "یادشده", SuggestionCategory.Clarity, SuggestionSeverity.Low,
            "ساده‌تر بنویسید", "«یادشده» واژهٔ فارسی و روشن‌تری است."),
        new("به کارگیری", "کاربرد", SuggestionCategory.Clarity, SuggestionSeverity.Low,
            "ساده‌تر بنویسید", "«کاربرد» کوتاه‌تر است."),

        // جذابیت: فعل‌های ضعیف و واژه‌های زائد.
        new("انجام داد", "کرد", SuggestionCategory.Engagement, SuggestionSeverity.Medium,
            "فعل قوی‌تر", "«کرد» به‌جای «انجام داد» مستقیم‌تر و کوتاه‌تر است."),
        new("انجام می‌دهد", "می‌کند", SuggestionCategory.Engagement, SuggestionSeverity.Medium,
            "فعل قوی‌تر", "«می‌کند» به‌جای «انجام می‌دهد» کوتاه‌تر است."),
        new("به عمل آورد", "کرد", SuggestionCategory.Engagement, SuggestionSeverity.Medium,
            "فعل قوی‌تر", "«کرد» ساده‌تر از «به عمل آورد» است."),
        new("در واقع", string.Empty, SuggestionCategory.Engagement, SuggestionSeverity.Low,
            "واژهٔ زائد", "«در واقع» چیزی به معنا اضافه نمی‌کند."),
        new("به نوعی", string.Empty, SuggestionCategory.Engagement, SuggestionSeverity.Low,
            "واژهٔ زائد", "«به نوعی» تنها متن را طولانی می‌کند."),
        new("لازم به ذکر است که", string.Empty, SuggestionCategory.Engagement, SuggestionSeverity.Low,
            "واژهٔ زائد", "این عبارت مقدمهٔ زائدی است؛ مستقیم به موضوع بروید."),
        new("لازم به ذکر است", string.Empty, SuggestionCategory.Engagement, SuggestionSeverity.Low,
            "واژهٔ زائد", "این عبارت مقدمهٔ زائدی است؛ مستقیم به موضوع بروید."),
        new("بدون شک", string.Empty, SuggestionCategory.Engagement, SuggestionSeverity.Low,
            "واژهٔ زائد", "«بدون شک» ادعا را بی‌دلیل تقویت می‌کند."),
        new("به طور کلی", string.Empty, SuggestionCategory.Engagement, SuggestionSeverity.Low,
            "واژهٔ زائد", "«به طور کلی» را می‌توان حذف کرد."),
        new("همان‌طور که می‌دانید", string.Empty, SuggestionCategory.Engagement, SuggestionSeverity.Low,
            "واژهٔ زائد", "این عبارت مخاطب را بی‌جهت خطاب قرار می‌دهد."),
        new("همان طور که می‌دانید", string.Empty, SuggestionCategory.Engagement, SuggestionSeverity.Low,
            "واژهٔ زائد", "این عبارت مخاطب را بی‌جهت خطاب قرار می‌دهد."),

        // لحن: رسمی‌سازی نوشتار محاوره‌ای.
        new("می‌شه", "می‌شود", SuggestionCategory.Delivery, SuggestionSeverity.High,
            "لحن رسمی", "صورت محاوره‌ای «می‌شه» در نوشتار رسمی «می‌شود» است.", SkipWhenInformal: true),
        new("میشه", "می‌شود", SuggestionCategory.Delivery, SuggestionSeverity.High,
            "لحن رسمی", "صورت محاوره‌ای «میشه» در نوشتار رسمی «می‌شود» است.", SkipWhenInformal: true),
        new("نمی‌شه", "نمی‌شود", SuggestionCategory.Delivery, SuggestionSeverity.High,
            "لحن رسمی", "صورت محاوره‌ای «نمی‌شه» در نوشتار رسمی «نمی‌شود» است.", SkipWhenInformal: true),
        new("نمیشه", "نمی‌شود", SuggestionCategory.Delivery, SuggestionSeverity.High,
            "لحن رسمی", "صورت محاوره‌ای «نمیشه» در نوشتار رسمی «نمی‌شود» است.", SkipWhenInformal: true),
        new("می‌تونه", "می‌تواند", SuggestionCategory.Delivery, SuggestionSeverity.High,
            "لحن رسمی", "صورت محاوره‌ای «می‌تونه» در نوشتار رسمی «می‌تواند» است.", SkipWhenInformal: true),
        new("میتونه", "می‌تواند", SuggestionCategory.Delivery, SuggestionSeverity.High,
            "لحن رسمی", "صورت محاوره‌ای «میتونه» در نوشتار رسمی «می‌تواند» است.", SkipWhenInformal: true),
        new("می‌تونم", "می‌توانم", SuggestionCategory.Delivery, SuggestionSeverity.High,
            "لحن رسمی", "صورت محاوره‌ای «می‌تونم» در نوشتار رسمی «می‌توانم» است.", SkipWhenInformal: true),
        new("میتونم", "می‌توانم", SuggestionCategory.Delivery, SuggestionSeverity.High,
            "لحن رسمی", "صورت محاوره‌ای «میتونم» در نوشتار رسمی «می‌توانم» است.", SkipWhenInformal: true),
        new("نمی‌تونم", "نمی‌توانم", SuggestionCategory.Delivery, SuggestionSeverity.High,
            "لحن رسمی", "صورت محاوره‌ای «نمی‌تونم» در نوشتار رسمی «نمی‌توانم» است.", SkipWhenInformal: true),
        new("خوبه", "خوب است", SuggestionCategory.Delivery, SuggestionSeverity.High,
            "لحن رسمی", "صورت محاوره‌ای «خوبه» در نوشتار رسمی «خوب است» است.", SkipWhenInformal: true),
        new("باشه", "باشد", SuggestionCategory.Delivery, SuggestionSeverity.High,
            "لحن رسمی", "صورت محاوره‌ای «باشه» در نوشتار رسمی «باشد» است.", SkipWhenInformal: true),
        new("الان", "اکنون", SuggestionCategory.Delivery, SuggestionSeverity.Low,
            "لحن رسمی", "«اکنون» معادل رسمی «الان» است.", SkipWhenInformal: true),
        new("بریم", "برویم", SuggestionCategory.Delivery, SuggestionSeverity.Low,
            "لحن رسمی", "صورت رسمی «بریم» برابر است با «برویم».", SkipWhenInformal: true),
        new("بگیم", "بگوییم", SuggestionCategory.Delivery, SuggestionSeverity.Low,
            "لحن رسمی", "صورت رسمی «بگیم» برابر است با «بگوییم».", SkipWhenInformal: true),
        new("واسه", "برای", SuggestionCategory.Delivery, SuggestionSeverity.High,
            "لحن رسمی", "«واسه» واژهٔ محاوره‌ای است؛ در نوشتار رسمی «برای» بنویسید.", SkipWhenInformal: true),
        new("چونکه", "زیرا", SuggestionCategory.Delivery, SuggestionSeverity.Low,
            "لحن رسمی", "«زیرا» معادل رسمی «چونکه» است.", SkipWhenInformal: true),

        // لحن: نزدیک‌کردن نوشتار رسمی به لحن صمیمیِ هدف.
        new("لذا", "پس", SuggestionCategory.Delivery, SuggestionSeverity.Low,
            "هم‌خوانی با لحن صمیمی", "برای لحن صمیمی، «پس» طبیعی‌تر است.", OnlyWhenInformal: true),
        new("بدین‌وسیله", "با این کار", SuggestionCategory.Delivery, SuggestionSeverity.Low,
            "هم‌خوانی با لحن صمیمی", "برای لحن صمیمی، «با این کار» طبیعی‌تر است.", OnlyWhenInformal: true),
        new("متعاقباً", "پس از آن", SuggestionCategory.Delivery, SuggestionSeverity.Low,
            "هم‌خوانی با لحن صمیمی", "برای لحن صمیمی، «پس از آن» روشن‌تر است.", OnlyWhenInformal: true),
        new("علی‌رغم", "با وجود", SuggestionCategory.Delivery, SuggestionSeverity.Low,
            "هم‌خوانی با لحن صمیمی", "برای لحن صمیمی، «با وجود» طبیعی‌تر است.", OnlyWhenInformal: true),
    ];

    /// <inheritdoc />
    public string Name => "persian-rules";

    /// <inheritdoc />
    public IReadOnlyList<TextIssue> Analyze(string text, TextGoals goals)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return [];
        }

        var issues = new List<TextIssue>(64);
        var isPersian = PersianText.IsPersianDocument(text);

        AddCharacterIssues(issues, text);
        AddWhitespaceIssues(issues, text);
        AddPunctuationIssues(issues, text, isPersian);
        AddHalfSpaceIssues(issues, text);
        AddRepeatedWordIssues(issues, text);
        AddPhraseIssues(issues, text, goals);
        AddSentenceIssues(issues, text);
        AddParagraphIssues(issues, text);
        AddAdverbIssues(issues, text);
        AddEmphasisIssues(issues, text);

        return issues;
    }

    private static void AddCharacterIssues(List<TextIssue> issues, string text)
    {
        for (var i = 0; i < text.Length; i++)
        {
            var ch = text[i];
            switch (ch)
            {
                case '\u064A': // ي عربی
                    issues.Add(new TextIssue(
                        "char.arabic-yeh", SuggestionCategory.Correctness, SuggestionSeverity.High,
                        i, 1, "ي", "ی", "حرف عربی «ي»",
                        "در نگارش فارسی باید از «ی» فارسی استفاده شود."));
                    break;

                case '\u0643': // ك عربی
                    issues.Add(new TextIssue(
                        "char.arabic-kaf", SuggestionCategory.Correctness, SuggestionSeverity.High,
                        i, 1, "ك", "ک", "حرف عربی «ك»",
                        "در نگارش فارسی باید از «ک» فارسی استفاده شود."));
                    break;

                case '\u0629': // ة
                    if (i + 1 >= text.Length || !IsWordChar(text[i + 1]))
                    {
                        issues.Add(new TextIssue(
                            "char.arabic-teh-marbuta", SuggestionCategory.Correctness, SuggestionSeverity.Medium,
                            i, 1, "ة", "ه", "حرف عربی «ة»",
                            "در پایان واژه‌های فارسی «ه» می‌نویسیم، نه «ة»."));
                    }

                    break;

                case >= '\u0660' and <= '\u0669': // ارقام عربی
                    issues.Add(new TextIssue(
                        "char.arabic-digits", SuggestionCategory.Correctness, SuggestionSeverity.Low,
                        i, 1, ch.ToString(), ((char)(ch - '\u0660' + '\u06F0')).ToString(),
                        "رقم عربی",
                        "در متن فارسی از ارقام فارسی (۰ تا ۹) استفاده می‌شود."));
                    break;

                default:
                    break;
            }
        }
    }

    private static void AddWhitespaceIssues(List<TextIssue> issues, string text)
    {
        foreach (Match match in MultiSpaceRegex.Matches(text))
        {
            issues.Add(new TextIssue(
                "space.multiple", SuggestionCategory.Correctness, SuggestionSeverity.Low,
                match.Index, match.Length, match.Value, " ", "فاصلهٔ اضافی",
                "میان واژه‌ها فقط یک فاصله لازم است."));
        }

        foreach (Match match in SpaceBeforePunctuationRegex.Matches(text))
        {
            issues.Add(new TextIssue(
                "space.before-punctuation", SuggestionCategory.Correctness, SuggestionSeverity.Medium,
                match.Index, match.Length, match.Value, string.Empty, "فاصله پیش از علامت",
                "علامت نگارشی به واژهٔ پیش از خود می‌چسبد."));
        }
    }

    private static void AddPunctuationIssues(List<TextIssue> issues, string text, bool isPersian)
    {
        if (isPersian)
        {
            for (var i = 0; i < text.Length; i++)
            {
                var ch = text[i];
                if (ch == ',' && CanConvertLatinPunctuation(text, i))
                {
                    issues.Add(new TextIssue(
                        "punct.latin-comma", SuggestionCategory.Correctness, SuggestionSeverity.Medium,
                        i, 1, ",", "،", "نشانهٔ نگارشی فارسی",
                        "در متن فارسی از «،» استفاده می‌شود."));
                }
                else if (ch == ';' && CanConvertLatinPunctuation(text, i))
                {
                    issues.Add(new TextIssue(
                        "punct.latin-semicolon", SuggestionCategory.Correctness, SuggestionSeverity.Low,
                        i, 1, ";", "؛", "نشانهٔ نگارشی فارسی",
                        "در متن فارسی از «؛» استفاده می‌شود."));
                }
                else if (ch == '?' && i > 0 && IsWordChar(text[i - 1]))
                {
                    issues.Add(new TextIssue(
                        "punct.latin-question", SuggestionCategory.Correctness, SuggestionSeverity.Medium,
                        i, 1, "?", "؟", "نشانهٔ پرسشی فارسی",
                        "در متن فارسی از «؟» استفاده می‌شود."));
                }
            }
        }

        // فاصلهٔ جاافتاده پس از علامت نگارشی.
        for (var i = 0; i < text.Length - 1; i++)
        {
            var ch = text[i];
            if (ch is not ('،' or '؛' or '؟' or '!'))
            {
                continue;
            }

            var next = text[i + 1];
            if (char.IsWhiteSpace(next) || next is '»' or ')' or ']' or '"' or '”' or '.' or ',' or '،' or '؛')
            {
                continue;
            }

            var previous = i > 0 ? text[i - 1] : '\0';
            if (ch == '،' && char.IsDigit(previous) && char.IsDigit(next))
            {
                continue;
            }

            issues.Add(new TextIssue(
                "punct.missing-space", SuggestionCategory.Correctness, SuggestionSeverity.Medium,
                i, 1, ch.ToString(), $"{ch} ", "فاصله پس از علامت",
                "پس از علامت نگارشی یک فاصله لازم است."));
        }
    }

    private static bool CanConvertLatinPunctuation(string text, int index)
    {
        var previous = index > 0 ? text[index - 1] : '\0';
        var next = index + 1 < text.Length ? text[index + 1] : '\0';

        var previousIsPersian = previous is >= '\u0600' and <= '\u06FF';
        var nextIsPersianOrSpace = next is >= '\u0600' and <= '\u06FF' || next == ' ' || next == '\n';

        return previousIsPersian && nextIsPersianOrSpace;
    }

    private static void AddHalfSpaceIssues(List<TextIssue> issues, string text)
    {
        foreach (Match match in MiPrefixRegex.Matches(text))
        {
            var prefix = match.Groups[1].Value;
            issues.Add(new TextIssue(
                "halfspace.mi-prefix", SuggestionCategory.Correctness, SuggestionSeverity.High,
                match.Index, match.Length, match.Value, prefix + PersianText.Zwnj,
                "نیم‌فاصله پس از پیشوند",
                "«می» و «نمی» با نیم‌فاصله به فعل می‌چسبند."));
        }

        foreach (Match match in HaSuffixRegex.Matches(text))
        {
            issues.Add(new TextIssue(
                "halfspace.ha-suffix", SuggestionCategory.Correctness, SuggestionSeverity.High,
                match.Index, match.Length, match.Value,
                match.Groups[1].Value + PersianText.Zwnj + match.Groups[2].Value,
                "نیم‌فاصله پیش از «ها»",
                "جمع «ها» با نیم‌فاصله نوشته می‌شود."));
        }

        foreach (Match match in TarSuffixRegex.Matches(text))
        {
            issues.Add(new TextIssue(
                "halfspace.tar-suffix", SuggestionCategory.Correctness, SuggestionSeverity.Medium,
                match.Index, match.Length, match.Value,
                match.Groups[1].Value + PersianText.Zwnj + match.Groups[2].Value,
                "نیم‌فاصله پیش از «تر/ترین»",
                "پسوند «تر» و «ترین» با نیم‌فاصله می‌آید."));
        }
    }

    private static void AddRepeatedWordIssues(List<TextIssue> issues, string text)
    {
        foreach (Match match in RepeatedWordRegex.Matches(text))
        {
            issues.Add(new TextIssue(
                "word.repeated", SuggestionCategory.Correctness, SuggestionSeverity.Medium,
                match.Index, match.Length, match.Value, match.Groups[1].Value,
                "واژهٔ تکراری",
                "این واژه دو بار پشت‌سرهم آمده است."));
        }
    }

    private static void AddPhraseIssues(List<TextIssue> issues, string text, TextGoals goals)
    {
        foreach (var rule in PhraseRules)
        {
            if (rule.SkipWhenInformal && goals.IsInformalTone)
            {
                continue;
            }

            if (rule.OnlyWhenInformal && !goals.IsInformalTone)
            {
                continue;
            }

            var searchIndex = 0;
            while (searchIndex < text.Length)
            {
                var found = text.IndexOf(rule.Phrase, searchIndex, StringComparison.Ordinal);
                if (found < 0)
                {
                    break;
                }

                searchIndex = found + rule.Phrase.Length;

                if (!HasWordBoundaries(text, found, rule.Phrase.Length))
                {
                    continue;
                }

                var length = rule.Phrase.Length;
                if (rule.ConsumeTrailingSpace && found + length < text.Length && text[found + length] == ' ')
                {
                    length++;
                }

                issues.Add(new TextIssue(
                    "phrase." + rule.Category.ToString().ToLowerInvariant(), rule.Category, rule.Severity,
                    found, length, text.Substring(found, length), rule.Replacement,
                    rule.Title, rule.Explanation));
            }
        }
    }

    private static void AddSentenceIssues(List<TextIssue> issues, string text)
    {
        foreach (var span in PersianText.Sentences(text))
        {
            var sentence = text.Substring(span.Start, span.Length);
            var words = PersianText.CountWords(sentence);
            if (words <= LongSentenceWords)
            {
                continue;
            }

            var split = FindSplitPoint(sentence, out var replacement);
            if (!split)
            {
                continue;
            }

            issues.Add(new TextIssue(
                "clarity.long-sentence", SuggestionCategory.Clarity, SuggestionSeverity.Medium,
                span.Start, span.Length, sentence, replacement, "جملهٔ طولانی",
                $"این جمله {words} واژه دارد؛ تقسیم آن به دو جمله خواندن را آسان می‌کند."));
        }
    }

    private static bool FindSplitPoint(string sentence, out string replacement)
    {
        replacement = string.Empty;
        var words = PersianText.Words(sentence);
        if (words.Count < 4)
        {
            return false;
        }

        var middleWordIndex = words.Count / 2;
        var middleChar = words[middleWordIndex].Start;

        var commaIndex = FindNearest(sentence, '،', middleChar);
        if (commaIndex >= 0)
        {
            replacement = string.Concat(
                sentence.AsSpan(0, commaIndex), ".", sentence.AsSpan(commaIndex + 1));
            return true;
        }

        var conjunction = FindNearest(sentence, " و ", middleChar, StringComparison.Ordinal);
        if (conjunction >= 0)
        {
            replacement = string.Concat(
                sentence.AsSpan(0, conjunction), ". ", sentence.AsSpan(conjunction + 3));
            return true;
        }

        return false;
    }

    private static int FindNearest(string sentence, char needle, int target)
    {
        var best = -1;
        var bestDistance = int.MaxValue;

        for (var i = 0; i < sentence.Length; i++)
        {
            if (sentence[i] != needle)
            {
                continue;
            }

            var distance = Math.Abs(i - target);
            if (distance < bestDistance)
            {
                bestDistance = distance;
                best = i;
            }
        }

        return best;
    }

    private static int FindNearest(string sentence, string needle, int target, StringComparison comparison)
    {
        var best = -1;
        var bestDistance = int.MaxValue;
        var index = 0;

        while (index < sentence.Length)
        {
            var found = sentence.IndexOf(needle, index, comparison);
            if (found < 0)
            {
                break;
            }

            var distance = Math.Abs(found - target);
            if (distance < bestDistance)
            {
                bestDistance = distance;
                best = found;
            }

            index = found + needle.Length;
        }

        return best;
    }

    private static void AddParagraphIssues(List<TextIssue> issues, string text)
    {
        foreach (var paragraph in PersianText.Paragraphs(text))
        {
            var body = text.Substring(paragraph.Start, paragraph.Length);
            if (PersianText.CountWords(body) <= LongParagraphWords)
            {
                continue;
            }

            var sentences = PersianText.Sentences(body);
            if (sentences.Count < 4)
            {
                continue;
            }

            var third = sentences[2];
            var original = body.Substring(third.Start, third.Length);

            issues.Add(new TextIssue(
                "delivery.long-paragraph", SuggestionCategory.Delivery, SuggestionSeverity.Low,
                paragraph.Start + third.Start, third.Length, original, original + "\n\n",
                "پاراگراف طولانی",
                "این پاراگراف بیش از حد بلند است؛ شکستن آن خواندن را آسان‌تر می‌کند."));
        }
    }

    private static void AddAdverbIssues(List<TextIssue> issues, string text)
    {
        foreach (var adverb in OverusedAdverbs)
        {
            var occurrences = new List<int>();
            var index = 0;

            while (index < text.Length)
            {
                var found = text.IndexOf(adverb, index, StringComparison.Ordinal);
                if (found < 0)
                {
                    break;
                }

                index = found + adverb.Length;
                if (HasWordBoundaries(text, found, adverb.Length))
                {
                    occurrences.Add(found);
                }
            }

            if (occurrences.Count < AdverbRepeatThreshold)
            {
                continue;
            }

            foreach (var position in occurrences.Skip(AdverbRepeatThreshold - 1))
            {
                var length = adverb.Length;
                if (position + length < text.Length && text[position + length] == ' ')
                {
                    length++;
                }

                issues.Add(new TextIssue(
                    "engagement.adverb-repeat", SuggestionCategory.Engagement, SuggestionSeverity.Low,
                    position, length, text.Substring(position, length), string.Empty,
                    "تکرار قید تأکیدی",
                    $"«{adverb}» بیش از حد تکرار شده است؛ حذف نمونه‌های اضافی متن را قوی‌تر می‌کند."));
            }
        }
    }

    private static void AddEmphasisIssues(List<TextIssue> issues, string text)
    {
        foreach (Match match in ExclamationRegex.Matches(text))
        {
            issues.Add(new TextIssue(
                "engagement.exclamation", SuggestionCategory.Engagement, SuggestionSeverity.Low,
                match.Index, match.Length, match.Value, "!", "علامت تعجب تکراری",
                "یک علامت تعجب کافی است."));
        }

        foreach (Match match in PersianQuestionRegex.Matches(text))
        {
            issues.Add(new TextIssue(
                "engagement.question", SuggestionCategory.Engagement, SuggestionSeverity.Low,
                match.Index, match.Length, match.Value, "؟", "علامت پرسش تکراری",
                "یک علامت پرسش کافی است."));
        }
    }

    private static bool HasWordBoundaries(string text, int start, int length)
    {
        if (start > 0 && IsWordChar(text[start - 1]))
        {
            return false;
        }

        var end = start + length;
        return end >= text.Length || !IsWordChar(text[end]);
    }

    private static bool IsWordChar(char ch) =>
        char.IsLetterOrDigit(ch) || ch == PersianText.Zwnj;

    /// <summary>یک قاعدهٔ عبارت‌محور با متن جایگزین قطعی.</summary>
    private sealed record PhraseRule(
        string Phrase,
        string Replacement,
        SuggestionCategory Category,
        SuggestionSeverity Severity,
        string Title,
        string Explanation,
        bool SkipWhenInformal = false,
        bool OnlyWhenInformal = false)
    {
        /// <summary>آیا فاصلهٔ پس از عبارت هم در بازهٔ جایگزینی حذف شود.</summary>
        public bool ConsumeTrailingSpace => Replacement.Length == 0;
    }
}
