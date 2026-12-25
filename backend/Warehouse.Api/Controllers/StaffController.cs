using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Api.Application.Common;
using Warehouse.Api.Application.DTOs;
using Warehouse.Api.Application.Services;
using Warehouse.Api.Domain.Enums;

namespace Warehouse.Api.Controllers;

[Authorize(Roles = "STAFF,ADMIN")]
[Route("api/staff")]
public class StaffController(IOrderService orderService, IAdminService adminService) : BaseApiController
{
    [HttpGet("orders")]
    public async Task<ActionResult<List<StorageOrderDto>>> SearchOrders(
        [FromQuery] string? q,
        [FromQuery] OrderStatus? status,
        [FromQuery] bool mineOnly = false)
        => Ok(await orderService.SearchOrdersForStaffAsync(q, status, mineOnly ? CurrentUserId : null));

    [HttpGet("locations/available")]
    public async Task<ActionResult<List<StorageLocationDto>>> GetAvailableLocations()
        => Ok(await adminService.GetLocationsAsync(LocationStatus.AVAILABLE));

    [HttpGet("appointments")]
    public async Task<ActionResult<List<AppointmentSummaryDto>>> GetAppointments([FromQuery] DateOnly? date, [FromQuery] AppointmentType? type)
        => Ok(await orderService.GetStaffAppointmentsAsync(date ?? TimeZoneHelper.TodayVietnam(), type));

    [HttpPost("orders/walk-in-check-in")]
    public async Task<ActionResult<StorageOrderDto>> WalkInCheckIn([FromBody] WalkInCheckInRequest req)
        => Ok(await orderService.WalkInCheckInAsync(CurrentUserId, req));

    [HttpPost("orders/{id:long}/check-in")]
    public async Task<ActionResult<StorageOrderDto>> CheckInOnlineOrder(long id, [FromBody] StaffCheckInRequest req)
        => Ok(await orderService.StaffCheckInOnlineOrderAsync(CurrentUserId, id, req));

    [HttpPost("orders/{id:long}/claim")]
    public async Task<ActionResult<StorageOrderDto>> ClaimOrder(long id)
        => Ok(await orderService.ClaimOrderAsync(CurrentUserId, id));

    [HttpPost("orders/{id:long}/start-delivery")]
    public async Task<ActionResult<StorageOrderDto>> StartHomeDelivery(long id)
        => Ok(await orderService.StartHomeDeliveryAsync(CurrentUserId, id));

    [HttpGet("orders/{id:long}/preview-invoice")]
    public async Task<ActionResult<FeeBreakdownDto>> PreviewInvoice(long id, [FromQuery] decimal extraFee = 0m)
        => Ok(await orderService.PreviewInvoiceAsync(id, extraFee));

    [HttpPost("orders/{id:long}/check-out")]
    public async Task<ActionResult<StorageOrderDto>> CheckOut(long id, [FromBody] StaffCheckOutRequest req)
        => Ok(await orderService.StaffCheckOutAsync(CurrentUserId, id, req));

    [HttpPatch("appointments/{id:long}/no-show")]
    public async Task<ActionResult<AppointmentSummaryDto>> MarkNoShow(long id)
        => Ok(await orderService.MarkNoShowAsync(CurrentUserId, id));

    [HttpGet("movements")]
    public async Task<ActionResult<List<WarehouseMovementDto>>> GetMovements([FromQuery] bool mineOnly = false)
        => Ok(await orderService.GetMovementsAsync(mineOnly ? CurrentUserId : null));

    [HttpGet("invoices")]
    public async Task<ActionResult<List<InvoiceDto>>> GetInvoices()
        => Ok(await orderService.GetAllInvoicesAsync());

    [HttpPost("orders/{id:long}/reject-high-cod")]
    public async Task<ActionResult<StorageOrderDto>> RejectHighCod(long id, [FromBody] RejectHighCodRequest req)
        => Ok(await orderService.RejectHighCodAsync(CurrentUserId, id, req));

    [HttpPost("orders/{id:long}/request-reschedule")]
    public async Task<ActionResult<StorageOrderDto>> RequestReschedule(long id, [FromBody] RequestRescheduleRequest req)
        => Ok(await orderService.RequestRescheduleAsync(CurrentUserId, id, req));
}
