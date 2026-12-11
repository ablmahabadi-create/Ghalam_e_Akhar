using System;
using System.ComponentModel.DataAnnotations;

namespace QalamAkhar.Domain.Entities
{
    /// <summary>
    /// سیاست‌های مجوز کتاب
    /// </summary>
    public class BookPermission
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }

        [Required]
        [MaxLength(450)] // Book Key
        public string BookId { get; set; }

        [Required]
        [MaxLength(20)]
        public string Permission { get; set; } // Read, Edit, DecideSuggestion, Export, ManageAccess, Delete

        [Required]
        [MaxLength(450)] // User/Role Key
        public string RoleOrUserId { get; set; }

        [Column(TypeName = "datetime2")]
        public DateTime GrantedAt { get; set; }

        // Navigation properties
        [ForeignKey("BookId")]
        public virtual Book Book { get; set; }
    }

    /// <summary>
    /// Enum مجوزهای کتاب
    /// </summary>
    public enum BookPermissionType
    {
        Read = "Read",
        Edit = "Edit",
        DecideSuggestion = "DecideSuggestion",
        Export = "Export",
        ManageAccess = "ManageAccess",
        Delete = "Delete"
    }
}