using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace QalamAkhar.Domain.Entities
{
    /// <summary>
    /// شیوه‌نامه ناشر - مجموعه قوانین نگارشی که فقط برای این ناشر اعمال می‌شود
    /// </summary>
    public class PublisherStyleGuide
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }

        [Required]
        [MaxLength(450)] // Publisher Key
        public int PublisherId { get; set; }

        [Required]
        [MaxLength(100)]
        public string Name { get; set; }

        [Required]
        public bool VirastarEnabled { get; set; }

        [Required]
        public bool CompoundsEnabled { get; set; }

        [MaxLength(500)]
        public string? ProtectedTerms { get; set; } // JSON array of protected terms

        [MaxLength(500)]
        public string? DisabledRuleIds { get; set; } // JSON array of rule IDs to disable

        [Column(TypeName = "datetime2")]
        public DateTime CreatedAt { get; set; }

        [Column(TypeName = "datetime2")]
        public DateTime? UpdatedAt { get; set; }

        // Navigation properties
        [ForeignKey("PublisherId")]
        public virtual Publisher Publisher { get; set; }
    }
}