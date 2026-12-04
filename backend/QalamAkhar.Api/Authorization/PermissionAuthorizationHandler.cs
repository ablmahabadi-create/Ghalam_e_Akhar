using Microsoft.AspNetCore.Authorization;

namespace QalamAkhar.Api.Authorization;

/// <summary>
/// ارزیاب نیازمندی مجوز: بررسی وجود claim «permission» با کلید موردنیاز در توکن کاربر.
/// کلیدهای مجوز به‌صورت پویا از پایگاه داده به توکن تزریق شده‌اند.
/// </summary>
public sealed class PermissionAuthorizationHandler : AuthorizationHandler<PermissionRequirement>
{
    /// <inheritdoc />
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, PermissionRequirement requirement)
    {
        if (context.User.Identity?.IsAuthenticated != true)
        {
            return Task.CompletedTask;
        }

        if (context.User.HasClaim(claim => claim.Type == "permission" && claim.Value == requirement.Permission))
        {
            context.Succeed(requirement);
        }

        return Task.CompletedTask;
    }
}
