using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Infrastructure.Persistence.Configurations;

/// <summary>
/// پیکربندی EF Core پیشنهاد ویرایشی: بازهٔ آفست، متن اصلی/جایگزین و وضعیت بررسی.
/// </summary>
public sealed class DocumentSuggestionConfiguration : IEntityTypeConfiguration<DocumentSuggestion>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<DocumentSuggestion> builder)
    {
        builder.ToTable("DocumentSuggestions");

        builder.HasKey(s => s.Id);

        builder.Property(s => s.Category)
            .HasConversion<string>()
            .HasMaxLength(24)
            .IsRequired();

        builder.Property(s => s.Status)
            .HasConversion<string>()
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(s => s.Severity)
            .HasConversion<string>()
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(s => s.Title)
            .HasMaxLength(200)
            .IsRequired();

        builder.Property(s => s.RuleId)
            .HasMaxLength(80)
            .IsRequired();

        builder.Property(s => s.OriginalText)
            .HasMaxLength(4000)
            .IsRequired();

        builder.Property(s => s.SuggestedText)
            .HasMaxLength(4000)
            .IsRequired();

        builder.Property(s => s.Explanation)
            .HasMaxLength(1000)
            .IsRequired();

        builder.HasOne(s => s.Document)
            .WithMany(d => d.Suggestions)
            .HasForeignKey(s => s.DocumentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(s => new { s.DocumentId, s.Status });

        builder.HasIndex(s => new { s.DocumentId, s.Category });
    }
}
