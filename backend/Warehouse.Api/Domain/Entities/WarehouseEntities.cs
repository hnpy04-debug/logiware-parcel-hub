using Warehouse.Api.Domain.Enums;

namespace Warehouse.Api.Domain.Entities;

public class User
{
    public long Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string Phone { get; set; } = string.Empty;
    public string? BuildingBlock { get; set; }
    public string? ApartmentCode { get; set; }
    public string PasswordHash { get; set; } = string.Empty;
    public UserRole Role { get; set; } = UserRole.CUSTOMER;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class StorageLocation
{
    public long Id { get; set; }
    public string LocationCode { get; set; } = string.Empty;
    public string ZoneName { get; set; } = string.Empty;
    public string Floor { get; set; } = "Tầng 1";
    public decimal MaxWeightKg { get; set; } = 30.00m;
    public LocationStatus Status { get; set; } = LocationStatus.AVAILABLE;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class PricingRule
{
    public long Id { get; set; }
    public string RuleName { get; set; } = string.Empty;
    public SizeTier SizeTier { get; set; }
    public decimal BaseHandlingFee { get; set; } = 5000m;
    public decimal DailyRate { get; set; }
    public decimal LateFeePerDay { get; set; }
    public int FreeGraceHours { get; set; } = 12;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class TimeSlot
{
    public long Id { get; set; }
    public string SlotLabel { get; set; } = string.Empty;
    public TimeOnly StartTime { get; set; }
    public TimeOnly EndTime { get; set; }
    public int MaxCapacity { get; set; } = 15;
    public bool IsActive { get; set; } = true;
}

public class StorageOrder
{
    public long Id { get; set; }
    public string OrderCode { get; set; } = string.Empty;
    public string? TrackingCode { get; set; }
    public string? CarrierName { get; set; }

    public long? CustomerId { get; set; }
    public User? Customer { get; set; }

    // Nhân viên được phân công đều / nhận đơn và chịu trách nhiệm chính
    public long? AssignedStaffId { get; set; }
    public User? AssignedStaff { get; set; }

    public string RecipientPhone { get; set; } = string.Empty;
    public string? RecipientName { get; set; }
    public string ApartmentCode { get; set; } = string.Empty;
    public string? ShipperPhone { get; set; }
    public string PickupPin { get; set; } = string.Empty;

    // Phương thức nhận hàng: tại quầy (COUNTER_PICKUP) hoặc giao tận cửa (HOME_DELIVERY)
    public DeliveryMode DeliveryMode { get; set; } = DeliveryMode.COUNTER_PICKUP;
    public string? DeliveryAddress { get; set; }
    public string? DeliveryTimeWindow { get; set; }
    public decimal DoorDeliveryFee { get; set; }

    public bool IsCod { get; set; }
    public decimal CodAmount { get; set; }
    public bool CodPaidByHub { get; set; }

    public long? ReceivedByStaffId { get; set; }
    public User? ReceivedByStaff { get; set; }

    public long? ReleasedByStaffId { get; set; }
    public User? ReleasedByStaff { get; set; }

    public OrderStatus Status { get; set; } = OrderStatus.PENDING_DROP_OFF;
    public DateOnly ExpectedPickupDate { get; set; }
    public DateTime? ActualCheckInAt { get; set; }
    public DateTime? ActualCheckOutAt { get; set; }
    public string? ReceivePhotoUrl { get; set; }
    public string? CustomerNote { get; set; }
    public string? StaffNote { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<StorageItem> Items { get; set; } = new List<StorageItem>();
    public ICollection<Appointment> Appointments { get; set; } = new List<Appointment>();
    public ICollection<Invoice> Invoices { get; set; } = new List<Invoice>();
    public ICollection<OrderStatusLog> StatusLogs { get; set; } = new List<OrderStatusLog>();
    public ICollection<UrgentRequest> UrgentRequests { get; set; } = new List<UrgentRequest>();
    public ICollection<WarehouseMovement> Movements { get; set; } = new List<WarehouseMovement>();
}

public class StorageItem
{
    public long Id { get; set; }
    public long OrderId { get; set; }
    public StorageOrder Order { get; set; } = null!;

    public long PricingRuleId { get; set; }
    public PricingRule PricingRule { get; set; } = null!;

    public long? LocationId { get; set; }
    public StorageLocation? Location { get; set; }

    public string ItemCode { get; set; } = string.Empty;
    public string ItemName { get; set; } = string.Empty;
    public int Quantity { get; set; } = 1;
    public decimal? WeightKg { get; set; }
    public string? ConditionOnReceive { get; set; }

    public decimal SnapshotBaseFee { get; set; }
    public decimal SnapshotDailyRate { get; set; }
    public decimal SnapshotLateFeeRate { get; set; }
    public int SnapshotGraceHours { get; set; } = 12;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Appointment
{
    public long Id { get; set; }
    public long OrderId { get; set; }
    public StorageOrder Order { get; set; } = null!;

    public long CustomerId { get; set; }
    public User Customer { get; set; } = null!;

    public long SlotId { get; set; }
    public TimeSlot Slot { get; set; } = null!;

    public long? HandledByStaffId { get; set; }
    public User? HandledByStaff { get; set; }

    public AppointmentType AppointmentType { get; set; }
    public DateOnly AppointmentDate { get; set; }
    public AppointmentStatus Status { get; set; } = AppointmentStatus.PENDING;
    public string? Note { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class Invoice
{
    public long Id { get; set; }
    public string InvoiceCode { get; set; } = string.Empty;
    public long OrderId { get; set; }
    public StorageOrder Order { get; set; } = null!;

    public long? ConfirmedByStaffId { get; set; }
    public User? ConfirmedByStaff { get; set; }

    public int BilledDays { get; set; }
    public int OverdueDays { get; set; }
    public decimal BaseFee { get; set; }
    public decimal StorageFee { get; set; }
    public decimal LateFee { get; set; }
    public decimal DoorDeliveryFee { get; set; }
    public decimal ExtraFee { get; set; }
    public decimal CodReimbursement { get; set; }
    public decimal TotalAmount { get; set; }
    public PaymentMethod? PaymentMethod { get; set; }
    public PaymentStatus PaymentStatus { get; set; } = PaymentStatus.UNPAID;
    public DateTime? PaidAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class OrderStatusLog
{
    public long Id { get; set; }
    public long OrderId { get; set; }
    public StorageOrder Order { get; set; } = null!;

    public long ChangedBy { get; set; }
    public User ChangedByUser { get; set; } = null!;

    public OrderStatus? FromStatus { get; set; }
    public OrderStatus ToStatus { get; set; }
    public string? Reason { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class UrgentRequest
{
    public long Id { get; set; }
    public long OrderId { get; set; }
    public StorageOrder Order { get; set; } = null!;

    public long RequestedByUserId { get; set; }
    public User RequestedByUser { get; set; } = null!;

    public string RequestType { get; set; } = "URGENT_DELIVERY";
    public string Reason { get; set; } = string.Empty;
    public UrgentRequestStatus Status { get; set; } = UrgentRequestStatus.PENDING;

    public long? HandledByAdminId { get; set; }
    public User? HandledByAdmin { get; set; }
    public string? AdminNote { get; set; }
    public DateTime? HandledAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class WarehouseMovement
{
    public long Id { get; set; }
    public long OrderId { get; set; }
    public StorageOrder Order { get; set; } = null!;

    public MovementType MovementType { get; set; }
    public long HandledByStaffId { get; set; }
    public User HandledByStaff { get; set; } = null!;

    public string? LocationCode { get; set; }
    public string? TrackingCode { get; set; }
    public int Quantity { get; set; } = 1;
    public string? Note { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}


public class StaffReview
{
    public long Id { get; set; }
    public long OrderId { get; set; }
    public StorageOrder Order { get; set; } = null!;

    public long CustomerId { get; set; }
    public User Customer { get; set; } = null!;

    public long StaffId { get; set; }
    public User Staff { get; set; } = null!;

    public int Rating { get; set; } = 5; // 1-5 stars
    public FeedbackType FeedbackType { get; set; } = FeedbackType.RATING;
    public string Comment { get; set; } = string.Empty;
    public string? AdminReply { get; set; }
    public bool IsResolved { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
