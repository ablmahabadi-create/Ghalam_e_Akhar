using System.Text.Json;
using QalamAkhar.Application.Features.Documents.Analysis;
using QalamAkhar.Application.Features.Documents.DTOs;

namespace QalamAkhar.Application.Features.Documents;

/// <summary>
/// تبدیل اهداف نگارشی میان JSON ذخیره‌شده در پایگاه داده و مدل‌های دامنه/قرارداد.
/// </summary>
public static class DocumentGoalsCodec
{
    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web);

    /// <summary>خواندن اهداف از ستون JSON؛ در صورت خرابی، اهداف خالی برمی‌گردد.</summary>
    public static TextGoals ToTextGoals(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return TextGoals.Empty;
        }

        try
        {
            var dto = JsonSerializer.Deserialize<DocumentGoalsDto>(json, SerializerOptions);
            return dto is null
                ? TextGoals.Empty
                : new TextGoals(Normalize(dto.Audience), Normalize(dto.Tone), Normalize(dto.Format));
        }
        catch (JsonException)
        {
            return TextGoals.Empty;
        }
    }

    /// <summary>خواندن اهداف برای نمایش در رابط کاربری.</summary>
    public static DocumentGoalsDto ToDto(string? json)
    {
        var goals = ToTextGoals(json);
        return new DocumentGoalsDto(goals.Audience, goals.Tone, goals.Format);
    }

    /// <summary>نوشتن اهداف به JSON؛ اگر همهٔ فیلدها خالی باشند، null برمی‌گردد.</summary>
    public static string? ToJson(DocumentGoalsDto? goals)
    {
        if (goals is null)
        {
            return null;
        }

        var normalized = new DocumentGoalsDto(
            Normalize(goals.Audience),
            Normalize(goals.Tone),
            Normalize(goals.Format));

        if (normalized.Audience is null && normalized.Tone is null && normalized.Format is null)
        {
            return null;
        }

        return JsonSerializer.Serialize(normalized, SerializerOptions);
    }

    private static string? Normalize(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
