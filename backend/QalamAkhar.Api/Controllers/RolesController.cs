using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Admin.DTOs;
using QalamAkhar.Application.Features.Admin.Services;
using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Api.Controllers;

/// <summary>
/// نقاط پایانی مدیریت نقش‌ها و مجوزهای هر نقش.
/// نقش‌های سیستمی قابل حذف یا تغییر مجوز نیستند.
/// </summary>
[ApiController]
[Route("api/admin/roles")]
[HasPermission(Permissions.RolesManage)]
public sealed class RolesController : ControllerBase
{
    private readonly IAdminService _adminService;

    /// <summary>ساخت کنترلر نقش‌ها.</summary>
    public RolesController(IAdminService adminService)
    {
        _adminService = adminService;
    }

    /// <summary>فهرست همه نقش‌ها همراه با کلیدهای دسترسی.</summary>
    [HttpGet]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<RoleDto>>>> GetAll(CancellationToken cancellationToken)
    {
        var result = await _adminService.GetRolesAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<RoleDto>>.Ok(result));
    }

    /// <summary>ایجاد نقش جدید.</summary>
    [HttpPost]
    public async Task<ActionResult<IApiResponse<RoleDto>>> Create(
        [FromBody] CreateRoleRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _adminService.CreateRoleAsync(request, cancellationToken);
        return Ok(ApiResponse<RoleDto>.Ok(result, "نقش با موفقیت ایجاد شد."));
    }

    /// <summary>ویرایش نام و توضیح نقش.</summary>
    [HttpPut("{id:guid}")]
    public async Task<ActionResult<IApiResponse<RoleDto>>> Update(
        Guid id,
        [FromBody] UpdateRoleRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _adminService.UpdateRoleAsync(id, request, cancellationToken);
        return Ok(ApiResponse<RoleDto>.Ok(result, "نقش با موفقیت ویرایش شد."));
    }

    /// <summary>حذف نقش غیرسیستمی.</summary>
    [HttpDelete("{id:guid}")]
    public async Task<ActionResult<IApiResponse<object?>>> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _adminService.DeleteRoleAsync(id, cancellationToken);
        return Ok(ApiResponse<object?>.Ok(null, "نقش با موفقیت حذف شد."));
    }

    /// <summary>جایگزینی کامل مجموعه مجوزهای نقش.</summary>
    [HttpPut("{id:guid}/permissions")]
    public async Task<ActionResult<IApiResponse<RoleDto>>> ReplacePermissions(
        Guid id,
        [FromBody] ReplaceRolePermissionsRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _adminService.ReplaceRolePermissionsAsync(id, request, cancellationToken);
        return Ok(ApiResponse<RoleDto>.Ok(result, "مجوزهای نقش با موفقیت به‌روزرسانی شد."));
    }
}
