using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Infrastructure.Persistence.Configurations;

/// <summary>
/// پیکربندی EF Core کتاب: وضعیت به‌صورت رشته، مسیر فایل اصلی و شمارنده‌های پردازش.
/// </summary>
public sealed class BookDocumentConfiguration : IEntityTypeConfiguration<BookDocument>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<BookDocument> builder)
    {
        builder.ToTable("BookDocuments");

        builder.HasKey(b => b.Id);

        builder.Property(b => b.Title)
            .HasMaxLength(300)
            .IsRequired();

        builder.Property(b => b.OriginalFilePath)
            .HasMaxLength(500)
            .IsRequired();

        builder.Property(b => b.OriginalFileName)
            .HasMaxLength(300)
            .IsRequired();

        builder.Property(b => b.Status)
            .HasConversion<string>()
            .HasMaxLength(24)
            .IsRequired();

        builder.Property(b => b.ErrorMessage)
            .HasMaxLength(1000);

        builder.Property(b => b.LastEditedChunkIndex)
            .IsRequired();

        builder.Property(b => b.StyleGuideRevision).IsConcurrencyToken();

        builder.HasOne(b => b.User)
            .WithMany()
            .HasForeignKey(b => b.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(b => new { b.UserId, b.Status });
    }
}

/// <summary>
/// پیکربندی EF Core چانک کتاب: ترتیب یکتا در کتاب، نگاشت المان‌ها و وضعیت پردازش.
/// </summary>
public sealed class BookChunkConfiguration : IEntityTypeConfiguration<BookChunk>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<BookChunk> builder)
    {
        builder.ToTable("BookChunks");

        builder.HasKey(c => c.Id);

        builder.Property(c => c.ChapterTitle)
            .HasMaxLength(300)
            .IsRequired();

        builder.Property(c => c.OriginalText)
            .IsRequired();

        builder.Property(c => c.EditedText);

        builder.Property(c => c.ElementMappingJson)
            .IsRequired();

        builder.Property(c => c.Status)
            .HasConversion<string>()
            .HasMaxLength(16)
            .IsRequired();

        builder.HasOne(c => c.BookDocument)
            .WithMany(b => b.Chunks)
            .HasForeignKey(c => c.BookDocumentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(c => new { c.BookDocumentId, c.ChunkIndex })
            .IsUnique();

        builder.HasIndex(c => new { c.BookDocumentId, c.Status });
    }
}

/// <summary>
/// پیکربندی EF Core پیشنهاد چانک: بازهٔ آفست نسبت به متن اصلی و وضعیت بررسی.
/// </summary>
public sealed class ChunkSuggestionConfiguration : IEntityTypeConfiguration<ChunkSuggestion>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<ChunkSuggestion> builder)
    {
        builder.ToTable("ChunkSuggestions");

        builder.HasKey(s => s.Id);

        builder.Property(s => s.Category)
            .HasConversion<string>()
            .HasMaxLength(24)
            .IsRequired();

        builder.Property(s => s.Status)
            .HasConversion<string>()
            .HasMaxLength(16)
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

        builder.HasOne(s => s.BookChunk)
            .WithMany(c => c.Suggestions)
            .HasForeignKey(s => s.BookChunkId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(s => new { s.BookChunkId, s.Status });
    }
}
