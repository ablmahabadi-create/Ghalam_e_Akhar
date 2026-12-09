using FluentValidation;
using QalamAkhar.Application.Features.Documents.DTOs;

namespace QalamAkhar.Application.Features.Documents.Validators;

/// <summary>اعتبارسنجی درخواست ایجاد سند.</summary>
public sealed class CreateDocumentRequestValidator : AbstractValidator<CreateDocumentRequest>
{
    /// <summary>قواعد اعتبارسنجی.</summary>
    public CreateDocumentRequestValidator()
    {
        RuleFor(x => x.Title)
            .MaximumLength(300)
            .WithMessage("عنوان سند حداکثر ۳۰۰ نویسه است.");

        RuleFor(x => x.Content)
            .MaximumLength(400_000)
            .WithMessage("محتوای سند بیش از حد مجاز است.");
    }
}

/// <summary>اعتبارسنجی درخواست به‌روزرسانی سند.</summary>
public sealed class UpdateDocumentRequestValidator : AbstractValidator<UpdateDocumentRequest>
{
    /// <summary>قواعد اعتبارسنجی.</summary>
    public UpdateDocumentRequestValidator()
    {
        RuleFor(x => x.Title)
            .MaximumLength(300)
            .When(x => x.Title is not null)
            .WithMessage("عنوان سند حداکثر ۳۰۰ نویسه است.");

        RuleFor(x => x.Content)
            .MaximumLength(400_000)
            .When(x => x.Content is not null)
            .WithMessage("محتوای سند بیش از حد مجاز است.");

        RuleFor(x => x.ExpectedContent)
            .MaximumLength(400_000)
            .When(x => x.ExpectedContent is not null)
            .WithMessage("مبنای محتوای سند بیش از حد مجاز است.");

        RuleFor(x => x.Goals!.Audience)
            .MaximumLength(80)
            .When(x => x.Goals is not null)
            .WithMessage("مخاطب هدف حداکثر ۸۰ نویسه است.");

        RuleFor(x => x.Goals!.Tone)
            .MaximumLength(80)
            .When(x => x.Goals is not null)
            .WithMessage("لحن هدف حداکثر ۸۰ نویسه است.");

        RuleFor(x => x.Goals!.Format)
            .MaximumLength(80)
            .When(x => x.Goals is not null)
            .WithMessage("نوع متن حداکثر ۸۰ نویسه است.");
    }
}

/// <summary>اعتبارسنجی درخواست بازنویسی.</summary>
public sealed class RewriteRequestValidator : AbstractValidator<RewriteRequest>
{
    private static readonly string[] AllowedModes = ["improve", "formal", "concise", "summarize"];

    /// <summary>قواعد اعتبارسنجی.</summary>
    public RewriteRequestValidator()
    {
        RuleFor(x => x.Mode)
            .NotEmpty()
            .WithMessage("حالت بازنویسی الزامی است.")
            .Must(mode => AllowedModes.Contains(mode.Trim().ToLowerInvariant()))
            .WithMessage("حالت بازنویسی باید یکی از improve، formal، concise یا summarize باشد.");

        RuleFor(x => x.Text)
            .MaximumLength(400_000)
            .WithMessage("متن ارسالی بیش از حد مجاز است.");
    }
}
