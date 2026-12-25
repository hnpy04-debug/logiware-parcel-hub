using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Caching.Memory;
using Warehouse.Api.Application.DTOs;
using Warehouse.Api.Application.Services;

namespace Warehouse.Api.Controllers;

[Authorize]
[Route("api/orders")]
public class OrdersController(IOrderService orderService, IMemoryCache cache) : BaseApiController
{
    [Authorize(Roles = "CUSTOMER")]
    [EnableRateLimiting("orders-create")]
    [HttpPost]
    public async Task<ActionResult<StorageOrderDto>> CreateOnlineOrder([FromBody] CreateOnlineOrderRequest req)
    {
        var idemKey = Request.Headers["Idempotency-Key"].FirstOrDefault()?.Trim();
        if (!string.IsNullOrEmpty(idemKey))
        {
            var cacheKey = $"idem:order:{CurrentUserId}:{idemKey}";
            if (cache.TryGetValue<StorageOrderDto>(cacheKey, out var cached) && cached is not null)
                return Ok(cached);

            var created = await orderService.CreateOnlineOrderAsync(CurrentUserId, req);
            cache.Set(cacheKey, created, TimeSpan.FromSeconds(60));
            return Ok(created);
        }

        return Ok(await orderService.CreateOnlineOrderAsync(CurrentUserId, req));
    }

    [Authorize(Roles = "CUSTOMER")]
    [HttpGet("my")]
    public async Task<ActionResult<List<StorageOrderDto>>> GetMyOrders()
        => Ok(await orderService.GetMyOrdersAsync(CurrentUserId));

    [Authorize(Roles = "CUSTOMER")]
    [HttpGet("my/invoices")]
    public async Task<ActionResult<List<InvoiceDto>>> GetMyInvoices()
        => Ok(await orderService.GetMyInvoicesAsync(CurrentUserId));

    [HttpGet("{id:long}")]
    public async Task<ActionResult<StorageOrderDto>> GetDetail(long id)
        => Ok(await orderService.GetOrderDetailAsync(id, CurrentUserId, CurrentUserRole));

    [Authorize(Roles = "CUSTOMER")]
    [HttpPost("{id:long}/schedule-pickup")]
    public async Task<ActionResult<StorageOrderDto>> SchedulePickup(long id, [FromBody] SchedulePickupRequest req)
        => Ok(await orderService.SchedulePickupAsync(CurrentUserId, id, req));

    [Authorize(Roles = "CUSTOMER")]
    [HttpPost("{id:long}/request-home-delivery")]
    public async Task<ActionResult<StorageOrderDto>> RequestHomeDelivery(long id, [FromBody] RequestHomeDeliveryRequest req)
        => Ok(await orderService.RequestHomeDeliveryAsync(CurrentUserId, id, req));

    [Authorize(Roles = "CUSTOMER")]
    [HttpPatch("{id:long}/cancel")]
    public async Task<ActionResult<StorageOrderDto>> Cancel(long id)
        => Ok(await orderService.CancelOrderAsync(CurrentUserId, id));

    [Authorize(Roles = "CUSTOMER,STAFF")]
    [HttpPost("/api/urgent-requests")]
    public async Task<ActionResult<UrgentRequestViewDto>> CreateUrgentRequest([FromBody] CreateUrgentRequestDto req)
        => Ok(await orderService.CreateUrgentRequestAsync(CurrentUserId, CurrentUserRole, req));

    [Authorize(Roles = "CUSTOMER")]
    [HttpPost("/api/reviews")]
    public async Task<ActionResult<StaffReviewDto>> CreateReview([FromBody] CreateStaffReviewRequest req)
        => Ok(await orderService.CreateStaffReviewAsync(CurrentUserId, req));

    [Authorize(Roles = "CUSTOMER")]
    [HttpGet("/api/reviews/my")]
    public async Task<ActionResult<List<StaffReviewDto>>> GetMyReviews()
        => Ok(await orderService.GetCustomerReviewsAsync(CurrentUserId));
}
