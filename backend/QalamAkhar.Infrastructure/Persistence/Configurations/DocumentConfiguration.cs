using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Infrastructure.Persistence.Configurations;

/// <summary>
/// پیکربندی EF Core سند: محتوای متنی بدون سقف طول، رابطه با مالک و ایندکس‌های فهرست‌بندی.
/// </summary>
public sealed class DocumentConfiguration : IEntityTypeConfiguration<Document>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<Document> builder)
    {
        builder.ToTable("Documents");

        builder.HasKey(d => d.Id);

        builder.HasOne(d => d.BookChunk)
            .WithOne()
            .HasForeignKey<Document>(d => d.BookChunkId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Property(d => d.Title)
            .HasMaxLength(300)
            .IsRequired();

        // Include the original text in UPDATE predicates to reject concurrent writes.
        builder.Property(d => d.Content)
            .IsRequired()
            .IsConcurrencyToken();

        builder.Property(d => d.ContentRevision).IsConcurrencyToken();

        builder.Property(d => d.GoalsJson)
            .HasColumnType("text");

        builder.Property(d => d.OverallScore)
            .IsRequired();

        builder.Property(d => d.WordCount)
            .IsRequired();

        builder.Property(d => d.IsDeleted)
            .IsRequired()
            .HasDefaultValue(false);

        builder.HasOne(d => d.User)
            .WithMany()
            .HasForeignKey(d => d.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(d => new { d.UserId, d.IsDeleted, d.UpdatedAt });

        builder.HasIndex(d => new { d.UserId, d.Title });
    }
}
