using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Api.Application.DTOs;
using Warehouse.Api.Application.Services;
using Warehouse.Api.Domain.Enums;

namespace Warehouse.Api.Controllers;

[Authorize(Roles = "ADMIN")]
[Route("api/admin")]
public class AdminController(IAdminService adminService, IOrderService orderService) : BaseApiController
{
    [HttpGet("dashboard/summary")]
    public async Task<ActionResult<DashboardSummaryDto>> GetDashboardSummary()
        => Ok(await adminService.GetDashboardSummaryAsync());

    [HttpGet("urgent-requests")]
    public async Task<ActionResult<List<UrgentRequestViewDto>>> GetUrgentRequests([FromQuery] UrgentRequestStatus? status)
        => Ok(await adminService.GetUrgentRequestsAsync(status));

    [HttpPatch("urgent-requests/{id:long}/review")]
    public async Task<ActionResult<UrgentRequestViewDto>> ReviewUrgentRequest(long id, [FromBody] ReviewUrgentRequestDto req)
        => Ok(await adminService.ReviewUrgentRequestAsync(CurrentUserId, id, req));

    [HttpGet("staff-workloads")]
    public async Task<ActionResult<List<StaffWorkloadDto>>> GetStaffWorkloads()
        => Ok(await adminService.GetStaffWorkloadsAsync());

    [HttpGet("movements")]
    public async Task<ActionResult<List<WarehouseMovementDto>>> GetMovements([FromQuery] long? staffId, [FromQuery] int limit = 100)
        => Ok(await orderService.GetMovementsAsync(staffId, limit));

    [HttpGet("pricing-rules")]
    public async Task<ActionResult<List<PricingRuleDto>>> GetPricingRules()
        => Ok(await adminService.GetPricingRulesAsync());

    [HttpPost("pricing-rules")]
    public async Task<ActionResult<PricingRuleDto>> CreatePricingRule([FromBody] UpsertPricingRuleRequest req)
        => Ok(await adminService.CreatePricingRuleAsync(req));

    [HttpPut("pricing-rules/{id:long}")]
    public async Task<ActionResult<PricingRuleDto>> UpdatePricingRule(long id, [FromBody] UpsertPricingRuleRequest req)
        => Ok(await adminService.UpdatePricingRuleAsync(id, req));

    [HttpGet("locations")]
    public async Task<ActionResult<List<StorageLocationDto>>> GetLocations([FromQuery] LocationStatus? status)
        => Ok(await adminService.GetLocationsAsync(status));

    [HttpPost("locations")]
    public async Task<ActionResult<StorageLocationDto>> CreateLocation([FromBody] UpsertLocationRequest req)
        => Ok(await adminService.CreateLocationAsync(req));

    [HttpGet("time-slots")]
    public async Task<ActionResult<List<TimeSlotDto>>> GetTimeSlots()
        => Ok(await adminService.GetTimeSlotsAsync());

    [HttpPost("time-slots")]
    public async Task<ActionResult<TimeSlotDto>> CreateTimeSlot([FromBody] UpsertTimeSlotRequest req)
        => Ok(await adminService.CreateTimeSlotAsync(req));

    [HttpGet("users")]
    public async Task<ActionResult<List<UserDto>>> GetUsers()
        => Ok(await adminService.GetUsersAsync());

    [HttpPatch("users/{id:long}/toggle-active")]
    public async Task<ActionResult<UserDto>> ToggleUserActive(long id)
        => Ok(await adminService.ToggleUserActiveAsync(id));

    [HttpGet("audit-logs")]
    public async Task<ActionResult<List<OrderStatusLogDto>>> GetAuditLogs([FromQuery] int limit = 50)
        => Ok(await adminService.GetAuditLogsAsync(limit));

    [HttpPost("users")]
    public async Task<ActionResult<UserDto>> CreateUser([FromBody] AdminUpsertUserRequest req)
        => Ok(await adminService.CreateUserAsync(req));

    [HttpPut("users/{id:long}")]
    public async Task<ActionResult<UserDto>> UpdateUser(long id, [FromBody] AdminUpsertUserRequest req)
        => Ok(await adminService.UpdateUserAsync(id, req));

    [HttpDelete("users/{id:long}")]
    public async Task<IActionResult> DeleteUser(long id)
    {
        await adminService.DeleteUserAsync(id);
        return NoContent();
    }

    [HttpGet("staff-rankings")]
    public async Task<ActionResult<List<StaffRankingDto>>> GetStaffRankings()
        => Ok(await adminService.GetStaffRankingsAsync());

    [HttpGet("reviews")]
    public async Task<ActionResult<List<StaffReviewDto>>> GetReviews([FromQuery] FeedbackType? type)
        => Ok(await adminService.GetAllReviewsAsync(type));

    [HttpPatch("reviews/{id:long}/reply")]
    public async Task<ActionResult<StaffReviewDto>> ReplyReview(long id, [FromBody] ReplyReviewRequest req)
        => Ok(await adminService.ReplyReviewAsync(id, req));
}
