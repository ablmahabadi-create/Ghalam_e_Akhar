using QalamAkhar.Domain.Entities;
using Microsoft.EntityFrameworkCore.Migrations;

namespace QalamAkhar.Application.Features.Books.Services
{
    /// <summary>
    /// Seed data for default publisher style guides
    /// </summary>
    public static class DefaultStyleGuides
    {
        /// <summary>
        /// estilo_default1: "فرهنگستان" - konservative, many protected terms
        /// </summary>
        public static PublisherStyleGuide CultureStyleGuide => new PublisherStyleGuide
        {
            Name = "فرهنگستان",
            VirastarEnabled = true,
            CompoundsEnabled = true,
            ProtectedTerms = new string[] { "مبهم", "وضوح", "اخلاق", "ادب" }.ToJsonArray(), // helper to convert to JSON string
            DisabledRuleIds = new string[0].ToJsonArray()
        };

        /// <summary>
        /// estilo_default2: "ساده" - باز، Fewer restrictions
        /// </summary>
        public static PublisherStyleGuide SimpleStyleGuide => new PublisherStyleGuide
        {
            Name = "ساده",
            VirastarEnabled = true,
            CompoundsEnabled = false,
            ProtectedTerms = new string[0].ToJsonArray(),
            DisabledRuleIds = new string[0].ToJsonArray()
        };
    }
}