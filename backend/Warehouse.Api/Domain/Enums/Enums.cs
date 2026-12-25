namespace Warehouse.Api.Domain.Enums;

public enum UserRole { ADMIN, STAFF, CUSTOMER }
public enum LocationStatus { AVAILABLE, OCCUPIED, MAINTENANCE }
public enum SizeTier { SMALL, MEDIUM, LARGE, OVERSIZE }
public enum DeliveryMode { COUNTER_PICKUP, HOME_DELIVERY }
public enum OrderStatus
{
    PENDING_DROP_OFF,
    STORED,
    PICKUP_SCHEDULED,
    DELIVERY_REQUESTED,
    OUT_FOR_DELIVERY,
    RESCHEDULE_REQUESTED,
    REJECTED_HIGH_COD,
    COMPLETED,
    OVERDUE,
    CANCELLED
}
public enum AppointmentType { DROP_OFF, PICK_UP }
public enum AppointmentStatus { PENDING, CONFIRMED, COMPLETED, CANCELLED, NO_SHOW }
public enum PaymentMethod { CASH, BANK_TRANSFER, QR_CODE }
public enum PaymentStatus { UNPAID, PAID, REFUNDED }
public enum UrgentRequestStatus { PENDING, APPROVED, REJECTED }
public enum MovementType { INBOUND, OUTBOUND_COUNTER, OUTBOUND_HOME_DELIVERY }
public enum FeedbackType { RATING, COMPLAINT }
