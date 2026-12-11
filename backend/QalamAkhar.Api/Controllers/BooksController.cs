using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Qalamakhar.Application.Features.Books.Services;
using Qalamakhar.Domain.Entities;
using Qalamakhar.Domain.Entities.BookAccess;
using Qalamakhar.Domain.Entities.Permission;
using Qalamakhar.Domain.Entities.Publisher;
using Qalamakhar.Infrastructure;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Qalamakhar.Api.Controllers
{
    [ApiController]
    [Route("api/books")]
    [Authorize]
    public class BooksController : ControllerBase
    {
        private readonly IBookFileStorage _fileStorage;
        private readonly IBookProcessingService _processingService;
        private readonly ApplicationDbContext _context;

        public BooksController(IBookFileStorage fileStorage, IBookProcessingService processingService, ApplicationDbContext context)
        {
            _fileStorage = fileStorage;
            _processingService = processingService;
            _context = context;
        }

        /// <summary>
        /// Share book with user or email
        /// </summary>
        [HttpPost("{bookId}/access")]
        [Authorize(Policy = "Book.Access")]
        public async Task<IActionResult> ShareBook(int bookId, [FromBody] ShareBookDto shareDto)
        {
            var book = await _context.Books.FindAsync(bookId);
            if (book == null) return NotFound();

            var userId = User.FindFirst("sub")?.Value;
            if (string.IsNullOrEmpty(userId)) return Unauthorized();

            var member = new PublisherMember
            {
                UserId = userId,
                PublisherId = book.PublisherId.Value,
                Role = shareDto.Role ?? PublisherRole.Editor
            };

            _context.PublisherMembers.Add(member);
            await _context.SaveChangesAsync();

            return Ok(new { success = true, message = "Book shared successfully" });
        }

        /// <summary>
        /// Remove book access for user
        /// </summary>
        [HttpDelete("{bookId}/access/{userId}")]
        [Authorize(Policy = "Book.ManageAccess")]
        public async Task<IActionResult> RemoveAccess(int bookId, string userId)
        {
            var member = await _context.PublisherMembers
                .FirstOrDefaultAsync(m => m.PublisherId == bookId && m.UserId == userId);

            if (member == null) return NotFound();

            _context.PublisherMembers.Remove(member);
            await _context.SaveChangesAsync();

            return Ok(new { success = true, message = "Access removed successfully" });
        }

        /// <summary>
        /// Get book access list
        /// </summary>
        [HttpGet("{bookId}/access")]
        [Authorize(Policy = "Book.View")]
        public async Task<IActionResult> GetAccess(int bookId)
        {
            var members = await _context.PublisherMembers
                .Where(m => m.PublisherId == bookId)
                .Select(m => new
                {
                    m.UserId,
                    m.Role,
                    m.JoinedAt
                })
                .ToListAsync();

            return Ok(new { success = true, members });
        }

        /// <summary>
        /// Record suggestion decision
        /// </summary>
        [HttpPost("{bookId}/chapters/{chapterId}/suggestions/{suggestionId}/decision")]
        [Authorize(Policy = "Book.DecideSuggestion")]
        public async Task<IActionResult> RecordDecision(int bookId, int chapterId, int suggestionId, [FromBody] DecisionDto decision)
        {
            var suggestion = await _context.Suggestions
                .FirstOrDefaultAsync(s => s.Id == suggestionId && s.ChapterId == chapterId);

            if (suggestion == null) return NotFound();

            suggestion.DecidedByUserId = User.FindFirst("sub")?.Value;
            suggestion.DecidedAt = DateTime.Now;
            suggestion.Status = decision.Status;

            await _context.SaveChangesAsync();

            return Ok(new { success = true, suggestion });
        }

        /// <summary>
        /// Get book activity log
        /// </summary>
        [HttpGet("{bookId}/activity")]
        [Authorize(Policy = "Book.View")]
        public async Task<IActionResult> GetActivity(int bookId)
        {
            var activity = await _context.BookActivities
                .Where(a => a.BookId == bookId)
                .OrderByDescending(a => a.Timestamp)
                .Take(20)
                .Select(a => new
                {
                    a.Action,
                    a.Timestamp,
                    a.UserId,
                    a.Details
                })
                .ToListAsync();

            return Ok(new { success = true, activity });
        }
    }

    /// <summary>
    /// DTO for sharing book
    /// </summary>
    public class ShareBookDto
    {
        public PublisherRole? Role { get; set; }
        public string? Email { get; set; }
    }

    /// <summary>
    /// DTO for decision recording
    /// </summary>
    public class DecisionDto
    {
        public string Status { get; set; } = "Accepted"; // Accepted or Rejected
    }
}