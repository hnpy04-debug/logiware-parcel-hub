using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Api.Application.Common;
using Warehouse.Api.Domain.Enums;

namespace Warehouse.Api.Controllers;

[ApiController]
public abstract class BaseApiController : ControllerBase
{
    protected long CurrentUserId
    {
        get
        {
            var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!long.TryParse(raw, out var id))
                throw new AppException("Phiên đăng nhập không hợp lệ.", 401, "UNAUTHORIZED");
            return id;
        }
    }

    protected UserRole CurrentUserRole
    {
        get
        {
            var raw = User.FindFirstValue(ClaimTypes.Role);
            if (!Enum.TryParse<UserRole>(raw, out var role))
                throw new AppException("Không xác định được vai trò.", 401, "UNAUTHORIZED");
            return role;
        }
    }
}
