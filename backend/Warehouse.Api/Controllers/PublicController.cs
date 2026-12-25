using Microsoft.AspNetCore.Mvc;
using Warehouse.Api.Application.Common;
using Warehouse.Api.Application.DTOs;
using Warehouse.Api.Application.Services;

namespace Warehouse.Api.Controllers;

[Route("api")]
public class PublicController(IAdminService adminService, IOrderService orderService) : BaseApiController
{
    [HttpGet("public/pricing-rules")]
    public async Task<ActionResult<List<PricingRuleDto>>> GetPricingRules()
        => Ok(await adminService.GetPricingRulesAsync(activeOnly: true));

    [HttpGet("time-slots/availability")]
    public async Task<ActionResult<List<TimeSlotAvailabilityDto>>> GetAvailability([FromQuery] DateOnly? date)
        => Ok(await orderService.GetSlotAvailabilityAsync(date ?? TimeZoneHelper.TodayVietnam()));
}
