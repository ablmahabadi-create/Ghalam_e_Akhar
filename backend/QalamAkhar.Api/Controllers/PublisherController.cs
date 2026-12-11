using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Qalamakhar.Application.Features.Books.Services;
using Qalamakhar.Domain.Entities;
using Qalamakhar.Domain.Entities.Publisher;
using Qalamakhar.Infrastructure;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Qalamakhar.Api.Controllers
{
    [ApiController]
    [Route("api/publishers")]
    [Authorize]
    public class PublisherController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public PublisherController(ApplicationDbContext context)
        {
            _context = context;
        }

        /// <summary>
        /// Get publisher by id
        /// </summary>
        [HttpGet("{id:int}")]
        [Authorize(Policy = "Publisher.View")]
        public async Task<IActionResult> Get(int id)
        {
            var publisher = await _context.Publishers.FindAsync(id);
            if (publisher == null) return NotFound();

            return Ok(new { success = true, publisher });
        }

        /// <summary>
        /// Get publisher style guides
        /// </summary>
        [HttpGet("{id:int}/style-guides")]
        [Authorize(Policy = "Publisher.View")]
        public async Task<IActionResult> GetStyleGuides(int id)
        {
            var guides = await _context.PublisherStyleGuides
                .Where(s => s.PublisherId == id)
                .Select(s => new
                {
                    s.Id,
                    s.Name,
                    s.VirastarEnabled,
                    s.CompoundsEnabled,
                    s.ProtectedTerms,
                    s.DisabledRuleIds,
                    s.CreatedAt
                })
                .ToListAsync();

            return Ok(new { success = true, guides });
        }

        /// <summary>
        /// Create publisher style guide
        /// </summary>
        [HttpPost]
        [Authorize(Policy = "Publisher.ManageAccess")]
        public async Task<IActionResult> CreateStyleGuide([FromBody] PublisherStyleGuideDto styleGuideDto)
        {
            var publisher = await _context.Publishers.FindAsync(styleGuideDto.PublisherId);
            if (publisher == null) return NotFound();

            var styleGuide = new PublisherStyleGuide
            {
                PublisherId = styleGuideDto.PublisherId,
                Name = styleGuideDto.Name,
                VirastarEnabled = styleGuideDto.VirastarEnabled,
                CompoundsEnabled = styleGuideDto.CompoundsEnabled,
                ProtectedTerms = styleGuideDto.ProtectedTerms,
                DisabledRuleIds = styleGuideDto.DisabledRuleIds,
                CreatedAt = DateTime.Now
            };

            _context.PublisherStyleGuides.Add(styleGuide);
            await _context.SaveChangesAsync();

            return Ok(new { success = true, styleGuide });
        }

        /// <summary>
        /// Update publisher style guide
        /// </summary>
        [HttpPut("{id:int}")]
        [Authorize(Policy = "Publisher.ManageAccess")]
        public async Task<IActionResult> UpdateStyleGuide(int id, [FromBody] PublisherStyleGuideDto styleGuideDto)
        {
            var styleGuide = await _context.PublisherStyleGuides.FindAsync(id);
            if (styleGuide == null) return NotFound();

            styleGuide.Name = styleGuideDto.Name;
            styleGuide.VirastarEnabled = styleGuideDto.VirastarEnabled;
            styleGuide.CompoundsEnabled = styleGuideDto.CompoundsEnabled;
            styleGuide.ProtectedTerms = styleGuideDto.ProtectedTerms;
            styleGuide.DisabledRuleIds = styleGuideDto.DisabledRuleIds;
            styleGuide.UpdatedAt = DateTime.Now;

            await _context.SaveChangesAsync();

            return Ok(new { success = true, styleGuide });
        }

        /// <summary>
        /// Delete publisher style guide
        /// </summary>
        [HttpDelete("{id:int}")]
        [Authorize(Policy = "Publisher.ManageAccess")]
        public async Task<IActionResult> DeleteStyleGuide(int id)
        {
            var styleGuide = await _context.PublisherStyleGuides.FindAsync(id);
            if (styleGuide == null) return NotFound();

            _context.PublisherStyleGuides.Remove(styleGuide);
            await _context.SaveChangesAsync();

            return Ok(new { success = true });
        }
    }

    /// <summary>
    /// DTO for publisher style guide creation/update
    /// </summary>
    public class PublisherStyleGuideDto
    {
        public int PublisherId { get; set; }
        public string Name { get; set; } = "";
        public bool VirastarEnabled { get; set; }
        public bool CompoundsEnabled { get; set; }
        public string? ProtectedTerms { get; set; }
        public string? DisabledRuleIds { get; set; }
    }
}