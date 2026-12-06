namespace QalamAkhar.Application.Features.Books.Proofreading;

public sealed class PersianBasicProofreader : ITextProofreader
{
    public string Name => "disabled-client-side-virastar";

    public IReadOnlyList<ProofreadSuggestionDraft> Proofread(string text) => [];
}
