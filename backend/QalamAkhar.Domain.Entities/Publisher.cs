using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace QalamAkhar.Domain.Entities
{
    /// <summary>
    /// ناشر (Publisher) - سازمان یا Individual که کتاب‌ها را نگهداری و انتشار می‌دهد
    /// </summary>
    public class Publisher
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }

        [Required]
        [MaxLength(100)]
        public string Name { get; set; }

        [MaxLength(255)]
        public string Description { get; set; }

        [Required]
        [MaxLength(450)] // ApplicationUser Key
        public string OwnerUserId { get; set; }

        [MaxLength(255)]
        public string? LogoUrl { get; set; }

        [MaxLength(100)]
        public string? DefaultStyleGuideName { get; set; }

        [Column(TypeName = "datetime2")]
        public DateTime CreatedAt { get; set; }

        [Column(TypeName = "datetime2")]
        public DateTime? UpdatedAt { get; set; }

        // Navigation properties
        public virtual ApplicationUser Owner { get; set; }

        // Collection of publisher members
        public virtual ICollection<PublisherMember> Members { get; set; } = new List<PublisherMember>();

        // Collection of books published by this publisher
        public virtual ICollection<Book> Books { get; set; } = new List<Book>();
    }

    /// <summary>
    /// عضو ناشر - تمایز سطوح دسترسی در سطح ناشر
    /// </summary>
    public class PublisherMember
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }

        [Required]
        [MaxLength(450)] // ApplicationUser Key
        public string UserId { get; set; }

        [Required]
        public int PublisherId { get; set; }

        [Required]
        [MaxLength(20)]
        public string Role { get; set; } // Manager, Editor, Author, Viewer

        [Column(TypeName = "datetime2")]
        public DateTime JoinedAt { get; set; }

        [Column(TypeName = "datetime2")]
        public DateTime? LeftAt { get; set; }

        // Navigation properties
        [ForeignKey("PublisherId")]
        public virtual Publisher Publisher { get; set; }

        [ForeignKey("UserId")]
        public virtual ApplicationUser User { get; set; }
    }

    /// <summary>
    /// Enum سطوح دسترسی ناشر
    /// </summary>
    public enum PublisherRole
    {
        Manager = "Manager",
        Editor = "Editor",
        Author = "Author",
        Viewer = "Viewer"
    }
}