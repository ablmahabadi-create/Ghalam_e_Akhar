using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace QalamAkhar.Domain.Entities
{
    /// <summary>
    دسترسی کتاب برای یک کاربر spécifique
    /// </summary>
    public class BookAccess
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }

        [Required]
        [MaxLength(450)] // ApplicationUser Key
        public string UserId { get; set; }

        [Required]
        public int BookId { get; set; }

        [Required]
        [MaxLength(20)]
        public string Role { get; set; } // Owner, Editor, Author, Viewer

        [Column(TypeName = "datetime2")]
        public DateTime GrantedAt { get; set; }

        [Column(TypeName = "datetime2")]
        public DateTime? RevokedAt { get; set; }

        // Navigation properties
        [ForeignKey("BookId")]
        public virtual Book Book { get; set; }

        [ForeignKey("UserId")]
        public virtual ApplicationUser User { get; set; }
    }

    /// <summary>
    /// Enum سطوح دسترسی کتاب
    /// </summary>
    public enum BookAccessRole
    {
        Owner = "Owner",
        Editor = "Editor",
        Author = "Author",
        Viewer = "Viewer"
    }
}