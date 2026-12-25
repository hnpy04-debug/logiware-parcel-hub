using System.ComponentModel.DataAnnotations;
using Warehouse.Api.Domain.Enums;

namespace Warehouse.Api.Application.DTOs;

// --- AUTH ---
public record RegisterRequest(
    [Required] string FullName,
    [Required, EmailAddress] string Email,
    [Required] string Phone,
    [Required, MinLength(6)] string Password,
    string? BuildingBlock,
    string? ApartmentCode
);

public record LoginRequest(
    [Required] string Email,
    [Required] string Password,
    UserRole? ExpectedRole = null
);

public record UserDto(
    long Id,
    string FullName,
    string? Email,
    string Phone,
    string? BuildingBlock,
    string? ApartmentCode,
    string Role,
    bool IsActive,
    DateTime CreatedAt
);

public record AuthResponse(string AccessToken, UserDto User);

// --- PRICING / LOCATIONS / SLOTS ---
public record PricingRuleDto(
    long Id,
    string RuleName,
    string SizeTier,
    decimal BaseHandlingFee,
    decimal DailyRate,
    decimal LateFeePerDay,
    int FreeGraceHours,
    bool IsActive
);

public record UpsertPricingRuleRequest(
    [Required] string RuleName,
    SizeTier SizeTier,
    decimal BaseHandlingFee,
    decimal DailyRate,
    decimal LateFeePerDay,
    int FreeGraceHours,
    bool IsActive = true
);

public record StorageLocationDto(
    long Id,
    string LocationCode,
    string ZoneName,
    string Floor,
    decimal MaxWeightKg,
    string Status
);

public record UpsertLocationRequest(
    [Required] string LocationCode,
    [Required] string ZoneName,
    string? Floor,
    decimal MaxWeightKg,
    LocationStatus Status = LocationStatus.AVAILABLE
);

public record TimeSlotDto(
    long Id,
    string SlotLabel,
    string StartTime,
    string EndTime,
    int MaxCapacity,
    bool IsActive
);

public record UpsertTimeSlotRequest(
    [Required] string SlotLabel,
    [Required] string StartTime,
    [Required] string EndTime,
    int MaxCapacity,
    bool IsActive = true
);

public record TimeSlotAvailabilityDto(
    long SlotId,
    string SlotLabel,
    string StartTime,
    string EndTime,
    int BookedCount,
    int MaxCapacity,
    int Remaining,
    bool IsFull
);

// --- ORDERS, DELIVERY, URGENT, MOVEMENTS ---
public record CreateOrderItemInput(
    long PricingRuleId,
    [Required, StringLength(150, MinimumLength = 1, ErrorMessage = "Tên kiện hàng tối đa 150 ký tự")] string ItemName,
    [Range(1, 100, ErrorMessage = "Số lượng phải từ 1 đến 100")] int Quantity = 1,
    decimal? WeightKg = null,
    long? LocationId = null,
    [StringLength(255)] string? ConditionOnReceive = null
);

public record CreateOnlineOrderRequest(
    [StringLength(60)]
    [RegularExpression(@"^[a-zA-Z0-9\-_]*$", ErrorMessage = "Mã vận đơn chỉ gồm chữ, số, dấu - hoặc _")]
    string? TrackingCode,
    [StringLength(50)] string? CarrierName,
    [StringLength(30)] string? ApartmentCode,
    bool IsCod,
    [Range(0, 50000000, ErrorMessage = "Số tiền COD phải từ 0 đến 50.000.000 đ")]
    decimal CodAmount,
    DateOnly ExpectedPickupDate,
    long? DropOffSlotId,
    DateOnly? DropOffDate,
    [StringLength(500)] string? CustomerNote,
    bool IsUrgent,
    [StringLength(300)] string? UrgentReason,
    [Required, MinLength(1)] List<CreateOrderItemInput> Items
);

public record WalkInCheckInRequest(
    [Required] string RecipientPhone,
    string? RecipientName,
    [Required] string ApartmentCode,
    string? TrackingCode,
    string? CarrierName,
    string? ShipperPhone,
    bool IsCod,
    decimal CodAmount,
    bool CodPaidByHub,
    DateOnly? ExpectedPickupDate,
    string? ReceivePhotoUrl,
    string? StaffNote,
    [Required, MinLength(1)] List<CreateOrderItemInput> Items
);

public record CheckInItemAssignment(
    long ItemId,
    long LocationId,
    string? ConditionOnReceive
);

public record StaffCheckInRequest(
    bool CodPaidByHub,
    string? ReceivePhotoUrl,
    string? StaffNote,
    [Required, MinLength(1)] List<CheckInItemAssignment> Assignments
);

public record SchedulePickupRequest(
    long SlotId,
    DateOnly AppointmentDate,
    string? Note
);

public record RequestHomeDeliveryRequest(
    [Required] string DeliveryAddress,
    string? DeliveryTimeWindow,
    bool IsUrgent,
    string? UrgentReason,
    string? Note
);

public record StaffCheckOutRequest(
    [Required] string PickupPin,
    decimal ExtraFee,
    PaymentMethod PaymentMethod,
    string? StaffNote
);

public record CreateUrgentRequestDto(
    long OrderId,
    [Required] string RequestType,
    [Required] string Reason
);

public record ReviewUrgentRequestDto(
    bool Approve,
    string? AdminNote
);

public record FeeBreakdownDto(
    int BilledDays,
    int OverdueDays,
    decimal BaseFee,
    decimal StorageFee,
    decimal LateFee,
    decimal DoorDeliveryFee,
    decimal ExtraFee,
    decimal CodReimbursement,
    decimal TotalAmount
);

public record StorageItemDto(
    long Id,
    string ItemCode,
    string ItemName,
    int Quantity,
    decimal? WeightKg,
    string? ConditionOnReceive,
    long PricingRuleId,
    string RuleName,
    long? LocationId,
    string? LocationCode,
    string? ZoneName,
    string? Floor,
    decimal SnapshotBaseFee,
    decimal SnapshotDailyRate,
    decimal SnapshotLateFeeRate,
    int SnapshotGraceHours
);

public record AppointmentSummaryDto(
    long Id,
    long OrderId,
    string OrderCode,
    string RecipientName,
    string RecipientPhone,
    string ApartmentCode,
    string AppointmentType,
    DateOnly AppointmentDate,
    long SlotId,
    string SlotLabel,
    string Status,
    string? Note,
    string OrderStatus,
    string? LocationCode
);

public record InvoiceDto(
    long Id,
    string InvoiceCode,
    long OrderId,
    string OrderCode,
    int BilledDays,
    int OverdueDays,
    decimal BaseFee,
    decimal StorageFee,
    decimal LateFee,
    decimal DoorDeliveryFee,
    decimal ExtraFee,
    decimal CodReimbursement,
    decimal TotalAmount,
    string? PaymentMethod,
    string PaymentStatus,
    DateTime? PaidAt,
    DateTime CreatedAt
);

public record UrgentRequestViewDto(
    long Id,
    long OrderId,
    string OrderCode,
    string ApartmentCode,
    string RecipientName,
    string RequestedByName,
    string RequestedByRole,
    string RequestType,
    string Reason,
    string Status,
    string? HandledByAdminName,
    string? AdminNote,
    DateTime? HandledAt,
    DateTime CreatedAt
);

public record WarehouseMovementDto(
    long Id,
    long OrderId,
    string OrderCode,
    string RecipientName,
    string ApartmentCode,
    string MovementType,
    long HandledByStaffId,
    string HandledByStaffName,
    string? LocationCode,
    string? TrackingCode,
    int Quantity,
    string? Note,
    DateTime CreatedAt
);

public record StorageOrderDto(
    long Id,
    string OrderCode,
    string? TrackingCode,
    string? CarrierName,
    long? CustomerId,
    long? AssignedStaffId,
    string? AssignedStaffName,
    string RecipientPhone,
    string? RecipientName,
    string ApartmentCode,
    string? ShipperPhone,
    string PickupPin,
    string DeliveryMode,
    string? DeliveryAddress,
    string? DeliveryTimeWindow,
    decimal DoorDeliveryFee,
    bool IsCod,
    decimal CodAmount,
    bool CodPaidByHub,
    string Status,
    DateOnly ExpectedPickupDate,
    DateTime? ActualCheckInAt,
    DateTime? ActualCheckOutAt,
    string? ReceivePhotoUrl,
    string? CustomerNote,
    string? StaffNote,
    DateTime CreatedAt,
    List<StorageItemDto> Items,
    FeeBreakdownDto EstimatedFee,
    List<AppointmentSummaryDto> Appointments,
    InvoiceDto? LatestInvoice,
    List<UrgentRequestViewDto> UrgentRequests,
    List<OrderStatusLogDto> StatusLogs
);

public record OrderStatusLogDto(
    long Id,
    long OrderId,
    string OrderCode,
    string ChangedByName,
    string? FromStatus,
    string ToStatus,
    string? Reason,
    DateTime CreatedAt
);

// --- ADMIN WORKLOAD & INCOME REPORT ---
public record StaffAssignedOrderBriefDto(
    long OrderId,
    string OrderCode,
    string RecipientName,
    string ApartmentCode,
    string Status,
    string DeliveryMode,
    DateOnly ExpectedPickupDate,
    string? LocationCode
);

public record StaffWorkloadDto(
    long StaffId,
    string FullName,
    string? Email,
    string Phone,
    bool IsActive,
    int ActiveAssignedCount,
    int PendingDropOffCount,
    int StoredCount,
    int HomeDeliveryTasksCount,
    int CompletedCount,
    int InboundMovementsCount,
    int OutboundMovementsCount,
    List<StaffAssignedOrderBriefDto> AssignedOrders
);

public record DailyRevenuePointDto(
    string Label,
    decimal StorageAndBaseFee,
    decimal LateFee,
    decimal DoorDeliveryFee
);

public record ZoneOccupancyDto(
    string ZoneName,
    int Occupied,
    int Total,
    int Percentage
);

public record IncomeBreakdownDto(
    decimal TotalRevenue,
    decimal BaseFeeTotal,
    decimal StorageFeeTotal,
    decimal LateFeeTotal,
    decimal DoorDeliveryFeeTotal,
    decimal ExtraFeeTotal,
    decimal CodReimbursedTotal,
    int TotalPaidInvoices
);

public record DashboardSummaryDto(
    int ActiveStoredOrders,
    int NewOrdersToday,
    int TodayAppointmentsTotal,
    int TodayDropOffCount,
    int TodayPickUpCount,
    int HomeDeliveryPendingCount,
    int PendingUrgentRequestsCount,
    int FullSlotsCount,
    decimal TodayRevenue,
    decimal TotalRevenue7Days,
    int OverdueOrdersCount,
    int OccupancyPercentage,
    IncomeBreakdownDto IncomeBreakdown,
    List<DailyRevenuePointDto> WeeklyRevenueChart,
    List<TimeSlotAvailabilityDto> TodayTimeSlots,
    List<ZoneOccupancyDto> ZoneOccupancies,
    List<StorageOrderDto> RecentActionableOrders
);


// --- V5 EXTENSIONS: ADMIN CRUD, RANKING, REVIEWS, STAFF COD REJECT & RESCHEDULE ---
public record AdminUpsertUserRequest(
    [Required] string FullName,
    [Required, EmailAddress] string Email,
    [Required] string Phone,
    string? Password,
    string? BuildingBlock,
    string? ApartmentCode,
    UserRole Role,
    bool IsActive = true
);

public record RejectHighCodRequest(
    [Required, StringLength(300)] string Reason
);

public record RequestRescheduleRequest(
    [Required] DateOnly NewExpectedDate,
    [Required, StringLength(300)] string Reason
);

public record CreateStaffReviewRequest(
    [Required] long OrderId,
    [Range(1, 5)] int Rating,
    FeedbackType FeedbackType,
    [Required, StringLength(500)] string Comment
);

public record StaffReviewDto(
    long Id,
    long OrderId,
    string OrderCode,
    long CustomerId,
    string CustomerName,
    string CustomerPhone,
    long StaffId,
    string StaffName,
    int Rating,
    string FeedbackType,
    string Comment,
    string? AdminReply,
    bool IsResolved,
    DateTime CreatedAt
);

public record ReplyReviewRequest(
    [Required, StringLength(500)] string AdminReply,
    bool IsResolved = true
);

public record StaffRankingDto(
    long StaffId,
    string FullName,
    string? Email,
    string Phone,
    int TotalOrders,
    int CompletedOrders,
    double CompletionRate,
    double AverageRating,
    int TotalReviews,
    int ComplaintCount,
    string RankTier // S, A, B, C
);
