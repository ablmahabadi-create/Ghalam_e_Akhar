using FluentValidation;
using QalamAkhar.Application.Features.Books.DTOs;

namespace QalamAkhar.Application.Features.Books.Validators;

/// <summary>اعتبارسنجی درخواست ثبت پیشرفت ویرایش کتاب.</summary>
public sealed class UpdateProgressRequestValidator : AbstractValidator<UpdateProgressRequest>
{
    /// <summary>قواعد اعتبارسنجی.</summary>
    public UpdateProgressRequestValidator()
    {
        RuleFor(x => x.LastEditedChunkIndex)
            .GreaterThanOrEqualTo(0)
            .WithMessage("شمارهٔ چانک نمی‌تواند منفی باشد.");
    }
}
