using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Application.Common;
using Warehouse.Api.Application.DTOs;
using Warehouse.Api.Domain.Entities;
using Warehouse.Api.Domain.Enums;
using Warehouse.Api.Infrastructure.Persistence;

namespace Warehouse.Api.Application.Services;

public interface IOrderService
{
    Task<List<TimeSlotAvailabilityDto>> GetSlotAvailabilityAsync(DateOnly date);
    Task<long?> PickBalancedStaffIdAsync();
    Task<StorageOrderDto> CreateOnlineOrderAsync(long customerId, CreateOnlineOrderRequest req);
    Task<StorageOrderDto> WalkInCheckInAsync(long staffId, WalkInCheckInRequest req);
    Task<StorageOrderDto> StaffCheckInOnlineOrderAsync(long staffId, long orderId, StaffCheckInRequest req);
    Task<StorageOrderDto> ClaimOrderAsync(long staffId, long orderId);
    Task<StorageOrderDto> SchedulePickupAsync(long customerId, long orderId, SchedulePickupRequest req);
    Task<StorageOrderDto> RequestHomeDeliveryAsync(long customerId, long orderId, RequestHomeDeliveryRequest req);
    Task<StorageOrderDto> StartHomeDeliveryAsync(long staffId, long orderId);
    Task<FeeBreakdownDto> PreviewInvoiceAsync(long orderId, decimal extraFee = 0m);
    Task<StorageOrderDto> StaffCheckOutAsync(long staffId, long orderId, StaffCheckOutRequest req);
    Task<StorageOrderDto> CancelOrderAsync(long customerId, long orderId);
    Task<List<StorageOrderDto>> GetMyOrdersAsync(long customerId);
    Task<StorageOrderDto> GetOrderDetailAsync(long orderId, long requesterId, UserRole role);
    Task<List<StorageOrderDto>> SearchOrdersForStaffAsync(string? query, OrderStatus? status, long? assignedToStaffId = null, int limit = 100);
    Task<List<AppointmentSummaryDto>> GetStaffAppointmentsAsync(DateOnly date, AppointmentType? type);
    Task<AppointmentSummaryDto> MarkNoShowAsync(long staffId, long appointmentId);
    Task<List<InvoiceDto>> GetMyInvoicesAsync(long customerId);
    Task<List<InvoiceDto>> GetAllInvoicesAsync();
    Task<UrgentRequestViewDto> CreateUrgentRequestAsync(long userId, UserRole role, CreateUrgentRequestDto req);
    Task<List<WarehouseMovementDto>> GetMovementsAsync(long? staffId = null, int limit = 100);
    Task<StorageOrderDto> RejectHighCodAsync(long staffId, long orderId, RejectHighCodRequest req);
    Task<StorageOrderDto> RequestRescheduleAsync(long staffId, long orderId, RequestRescheduleRequest req);
    Task<StaffReviewDto> CreateStaffReviewAsync(long customerId, CreateStaffReviewRequest req);
    Task<List<StaffReviewDto>> GetCustomerReviewsAsync(long customerId);
}

public class OrderService(AppDbContext db, IPricingEngine pricingEngine) : IOrderService
{
    // --- PHÂN PHỐI ĐỀU ĐƠN ONLINE CHO NHÂN VIÊN (LEAST-LOADED AUTO-ASSIGNMENT) ---
    public async Task<long?> PickBalancedStaffIdAsync()
    {
        var activeStaffIds = await db.Users
            .Where(u => u.Role == UserRole.STAFF && u.IsActive)
            .OrderBy(u => u.Id)
            .Select(u => u.Id)
            .ToListAsync();

        if (activeStaffIds.Count == 0) return null;

        var activeCounts = await db.StorageOrders
            .Where(o => o.AssignedStaffId != null &&
                        o.Status != OrderStatus.COMPLETED &&
                        o.Status != OrderStatus.CANCELLED)
            .GroupBy(o => o.AssignedStaffId!.Value)
            .Select(g => new { StaffId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.StaffId, x => x.Count);

        var totalCounts = await db.StorageOrders
            .Where(o => o.AssignedStaffId != null)
            .GroupBy(o => o.AssignedStaffId!.Value)
            .Select(g => new { StaffId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.StaffId, x => x.Count);

        return activeStaffIds
            .OrderBy(id => activeCounts.GetValueOrDefault(id, 0))
            .ThenBy(id => totalCounts.GetValueOrDefault(id, 0))
            .ThenBy(id => id)
            .First();
    }

    public async Task<List<TimeSlotAvailabilityDto>> GetSlotAvailabilityAsync(DateOnly date)
    {
        var slots = await db.TimeSlots
            .AsNoTracking()
            .Where(s => s.IsActive)
            .OrderBy(s => s.StartTime)
            .ToListAsync();

        var bookedCounts = await db.Appointments
            .Where(a => a.AppointmentDate == date &&
                        (a.Status == AppointmentStatus.PENDING || a.Status == AppointmentStatus.CONFIRMED))
            .GroupBy(a => a.SlotId)
            .Select(g => new { SlotId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.SlotId, x => x.Count);

        return slots.Select(s =>
        {
            var booked = bookedCounts.GetValueOrDefault(s.Id, 0);
            var remaining = Math.Max(0, s.MaxCapacity - booked);
            return new TimeSlotAvailabilityDto(
                s.Id,
                s.SlotLabel,
                s.StartTime.ToString("HH:mm"),
                s.EndTime.ToString("HH:mm"),
                booked,
                s.MaxCapacity,
                remaining,
                remaining == 0
            );
        }).ToList();
    }

    // --- KHÁCH HÀNG GỬI ONLINE NHỜ SHIPPER ĐƯA ĐẾN KHO (TỰ ĐỘNG CHIA ĐỀU NHÂN VIÊN) ---
    public async Task<StorageOrderDto> CreateOnlineOrderAsync(long customerId, CreateOnlineOrderRequest req)
    {
        var customer = await db.Users.FindAsync(customerId)
            ?? throw new AppException("Không tìm thấy tài khoản khách hàng.", 404, "USER_NOT_FOUND");

        var pendingCount = await db.StorageOrders.CountAsync(o =>
            o.CustomerId == customerId && o.Status == OrderStatus.PENDING_DROP_OFF);
        if (pendingCount >= 10)
            throw new AppException("Bạn đang có tối đa 10 đơn chờ shipper giao. Vui lòng chờ kho tiếp nhận trước khi tạo thêm.", 429, "TOO_MANY_PENDING_ORDERS");

        var trimmedTracking = req.TrackingCode?.Trim();
        if (!string.IsNullOrEmpty(trimmedTracking))
        {
            var recentDup = await db.StorageOrders.AnyAsync(o =>
                o.CustomerId == customerId &&
                o.TrackingCode == trimmedTracking &&
                o.CreatedAt >= DateTime.UtcNow.AddSeconds(-60));
            if (recentDup)
                throw new AppException("Mã vận đơn này vừa được gửi trong 60 giây gần đây. Vui lòng không bấm gửi lặp.", 409, "DUPLICATE_TRACKING_CODE");
        }

        var ruleIds = req.Items.Select(i => i.PricingRuleId).Distinct().ToList();
        var rules = await db.PricingRules
            .Where(r => ruleIds.Contains(r.Id) && r.IsActive)
            .ToDictionaryAsync(r => r.Id);

        if (rules.Count != ruleIds.Count)
            throw new AppException("Bảng giá không hợp lệ hoặc đã ngừng áp dụng.", 400, "INVALID_PRICING_RULE");

        await using var tx = await db.Database.BeginTransactionAsync();

        if (req.DropOffSlotId.HasValue && req.DropOffDate.HasValue)
            await EnsureSlotCapacityWithLockAsync(req.DropOffSlotId.Value, req.DropOffDate.Value);

        var assignedStaffId = await PickBalancedStaffIdAsync();
        var assignedStaffName = assignedStaffId.HasValue
            ? (await db.Users.FindAsync(assignedStaffId.Value))?.FullName
            : null;

        var aptCode = !string.IsNullOrWhiteSpace(req.ApartmentCode)
            ? req.ApartmentCode.Trim()
            : string.Join("-", new[] { customer.BuildingBlock, customer.ApartmentCode }.Where(s => !string.IsNullOrWhiteSpace(s)));
        if (string.IsNullOrWhiteSpace(aptCode)) aptCode = "Chưa cập nhật";

        var order = new StorageOrder
        {
            OrderCode = GenerateOrderCode(),
            TrackingCode = req.TrackingCode?.Trim(),
            CarrierName = string.IsNullOrWhiteSpace(req.CarrierName) ? "Shipper gửi đến kho" : req.CarrierName.Trim(),
            CustomerId = customer.Id,
            AssignedStaffId = assignedStaffId,
            RecipientPhone = customer.Phone,
            RecipientName = customer.FullName,
            ApartmentCode = aptCode,
            PickupPin = GenerateSixDigitPin(),
            IsCod = req.IsCod,
            CodAmount = req.IsCod ? Math.Max(0m, req.CodAmount) : 0m,
            CodPaidByHub = false,
            Status = OrderStatus.PENDING_DROP_OFF,
            ExpectedPickupDate = req.ExpectedPickupDate,
            CustomerNote = req.CustomerNote?.Trim()
        };

        foreach (var itemIn in req.Items)
        {
            var rule = rules[itemIn.PricingRuleId];
            order.Items.Add(new StorageItem
            {
                PricingRuleId = rule.Id,
                ItemCode = GenerateItemCode(),
                ItemName = itemIn.ItemName.Trim(),
                Quantity = Math.Max(1, itemIn.Quantity),
                WeightKg = itemIn.WeightKg,
                SnapshotBaseFee = rule.BaseHandlingFee,
                SnapshotDailyRate = rule.DailyRate,
                SnapshotLateFeeRate = rule.LateFeePerDay,
                SnapshotGraceHours = rule.FreeGraceHours
            });
        }

        db.StorageOrders.Add(order);
        await db.SaveChangesAsync();

        if (req.DropOffSlotId.HasValue && req.DropOffDate.HasValue)
        {
            db.Appointments.Add(new Appointment
            {
                OrderId = order.Id,
                CustomerId = customer.Id,
                SlotId = req.DropOffSlotId.Value,
                AppointmentType = AppointmentType.DROP_OFF,
                AppointmentDate = req.DropOffDate.Value,
                Status = AppointmentStatus.PENDING,
                Note = req.CustomerNote?.Trim()
            });
        }

        if (req.IsUrgent)
        {
            db.UrgentRequests.Add(new UrgentRequest
            {
                OrderId = order.Id,
                RequestedByUserId = customer.Id,
                RequestType = "FRAGILE_PRIORITY",
                Reason = string.IsNullOrWhiteSpace(req.UrgentReason) ? "Khách yêu cầu ưu tiên xử lý khẩn khi shipper tới" : req.UrgentReason.Trim(),
                Status = UrgentRequestStatus.PENDING
            });
        }

        db.OrderStatusLogs.Add(new OrderStatusLog
        {
            OrderId = order.Id,
            ChangedBy = customer.Id,
            FromStatus = null,
            ToStatus = OrderStatus.PENDING_DROP_OFF,
            Reason = assignedStaffName is not null
                ? $"Cư dân gửi online chờ shipper đưa tới kho — phân phối đều cho nhân viên {assignedStaffName}"
                : "Cư dân gửi online chờ shipper đưa tới kho"
        });

        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return await LoadOrderDtoAsync(order.Id);
    }

    // --- NHÂN VIÊN NHẬN TRỰC TIẾP TỪ SHIPPER (NHÂN VIÊN NÀO NHẬN CHỊU TRÁCH NHIỆM + GHI SỔ VÀO) ---
    public async Task<StorageOrderDto> WalkInCheckInAsync(long staffId, WalkInCheckInRequest req)
    {
        var normalizedPhone = req.RecipientPhone.Trim();
        var existingCustomer = await db.Users.FirstOrDefaultAsync(u => u.Phone == normalizedPhone);

        var ruleIds = req.Items.Select(i => i.PricingRuleId).Distinct().ToList();
        var rules = await db.PricingRules
            .Where(r => ruleIds.Contains(r.Id) && r.IsActive)
            .ToDictionaryAsync(r => r.Id);

        if (rules.Count != ruleIds.Count)
            throw new AppException("Bảng giá không hợp lệ.", 400, "INVALID_PRICING_RULE");

        var locationIds = req.Items.Where(i => i.LocationId.HasValue).Select(i => i.LocationId!.Value).Distinct().ToList();

        await using var tx = await db.Database.BeginTransactionAsync();

        var locations = await db.StorageLocations
            .Where(l => locationIds.Contains(l.Id))
            .ToDictionaryAsync(l => l.Id);

        foreach (var locId in locationIds)
        {
            if (!locations.TryGetValue(locId, out var loc))
                throw new AppException($"Không tìm thấy vị trí kệ #{locId}.", 404, "LOCATION_NOT_FOUND");
            if (loc.Status != LocationStatus.AVAILABLE)
                throw new AppException($"Kệ {loc.LocationCode} hiện không trống.", 409, "LOCATION_OCCUPIED");
            loc.Status = LocationStatus.OCCUPIED;
        }

        var nowUtc = DateTime.UtcNow;
        var todayVn = TimeZoneHelper.TodayVietnam();
        var staffUser = await db.Users.FindAsync(staffId);

        var order = new StorageOrder
        {
            OrderCode = GenerateOrderCode(),
            TrackingCode = req.TrackingCode?.Trim(),
            CarrierName = string.IsNullOrWhiteSpace(req.CarrierName) ? "Shipper giao trực tiếp" : req.CarrierName.Trim(),
            CustomerId = existingCustomer?.Id,
            AssignedStaffId = staffId,
            ReceivedByStaffId = staffId,
            RecipientPhone = normalizedPhone,
            RecipientName = !string.IsNullOrWhiteSpace(req.RecipientName)
                ? req.RecipientName.Trim()
                : existingCustomer?.FullName ?? "Cư dân vãng lai",
            ApartmentCode = req.ApartmentCode.Trim(),
            ShipperPhone = req.ShipperPhone?.Trim(),
            PickupPin = GenerateSixDigitPin(),
            IsCod = req.IsCod,
            CodAmount = req.IsCod ? Math.Max(0m, req.CodAmount) : 0m,
            CodPaidByHub = req.IsCod && req.CodPaidByHub,
            Status = OrderStatus.STORED,
            ExpectedPickupDate = req.ExpectedPickupDate ?? todayVn,
            ActualCheckInAt = nowUtc,
            ReceivePhotoUrl = req.ReceivePhotoUrl?.Trim(),
            StaffNote = req.StaffNote?.Trim()
        };

        var locCodes = new List<string>();
        foreach (var itemIn in req.Items)
        {
            var rule = rules[itemIn.PricingRuleId];
            if (itemIn.LocationId.HasValue && locations.TryGetValue(itemIn.LocationId.Value, out var l))
                locCodes.Add(l.LocationCode);

            order.Items.Add(new StorageItem
            {
                PricingRuleId = rule.Id,
                LocationId = itemIn.LocationId,
                ItemCode = GenerateItemCode(),
                ItemName = itemIn.ItemName.Trim(),
                Quantity = Math.Max(1, itemIn.Quantity),
                WeightKg = itemIn.WeightKg,
                ConditionOnReceive = string.IsNullOrWhiteSpace(itemIn.ConditionOnReceive) ? "Nguyên vẹn" : itemIn.ConditionOnReceive.Trim(),
                SnapshotBaseFee = rule.BaseHandlingFee,
                SnapshotDailyRate = rule.DailyRate,
                SnapshotLateFeeRate = rule.LateFeePerDay,
                SnapshotGraceHours = rule.FreeGraceHours
            });
        }

        db.StorageOrders.Add(order);
        await db.SaveChangesAsync();

        // Ghi sổ Nhập kho (INBOUND)
        db.WarehouseMovements.Add(new WarehouseMovement
        {
            OrderId = order.Id,
            MovementType = MovementType.INBOUND,
            HandledByStaffId = staffId,
            LocationCode = string.Join(", ", locCodes),
            TrackingCode = order.TrackingCode,
            Quantity = order.Items.Sum(i => i.Quantity),
            Note = $"Nhận Walk-in từ {order.CarrierName}" + (order.CodPaidByHub ? $" (Ứng COD {order.CodAmount:N0}đ)" : "")
        });

        db.OrderStatusLogs.Add(new OrderStatusLog
        {
            OrderId = order.Id,
            ChangedBy = staffId,
            FromStatus = null,
            ToStatus = OrderStatus.STORED,
            Reason = $"{staffUser?.FullName ?? "Nhân viên"} nhận đơn trực tiếp và chịu trách nhiệm. Mã PIN: {order.PickupPin}"
        });

        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return await LoadOrderDtoAsync(order.Id);
    }

    // --- NHÂN VIÊN XÁC NHẬN NHẬP KHO ĐƠN ONLINE (GHI SỔ VÀO + ĐÓNG BĂNG GIÁ) ---
    public async Task<StorageOrderDto> StaffCheckInOnlineOrderAsync(long staffId, long orderId, StaffCheckInRequest req)
    {
        await using var tx = await db.Database.BeginTransactionAsync();

        var order = await db.StorageOrders
            .Include(o => o.Items).ThenInclude(i => i.PricingRule)
            .Include(o => o.Appointments)
            .FirstOrDefaultAsync(o => o.Id == orderId)
            ?? throw new AppException("Không tìm thấy đơn hàng.", 404, "ORDER_NOT_FOUND");

        if (order.Status != OrderStatus.PENDING_DROP_OFF)
            throw new AppException("Chỉ có thể Check-in đơn đang ở trạng thái PENDING_DROP_OFF.", 400, "INVALID_STATE");

        var locationIds = req.Assignments.Select(a => a.LocationId).Distinct().ToList();
        var locations = await db.StorageLocations
            .Where(l => locationIds.Contains(l.Id))
            .ToDictionaryAsync(l => l.Id);

        var assignedCodes = new List<string>();
        foreach (var assign in req.Assignments)
        {
            var item = order.Items.FirstOrDefault(i => i.Id == assign.ItemId)
                ?? throw new AppException($"Không tìm thấy kiện hàng #{assign.ItemId}.", 404, "ITEM_NOT_FOUND");

            if (!locations.TryGetValue(assign.LocationId, out var loc))
                throw new AppException($"Không tìm thấy vị trí kệ #{assign.LocationId}.", 404, "LOCATION_NOT_FOUND");

            if (loc.Status != LocationStatus.AVAILABLE)
                throw new AppException($"Kệ {loc.LocationCode} hiện không trống.", 409, "LOCATION_OCCUPIED");

            loc.Status = LocationStatus.OCCUPIED;
            assignedCodes.Add(loc.LocationCode);
            item.LocationId = loc.Id;
            item.ConditionOnReceive = string.IsNullOrWhiteSpace(assign.ConditionOnReceive) ? "Nguyên vẹn" : assign.ConditionOnReceive.Trim();

            item.SnapshotBaseFee = item.PricingRule.BaseHandlingFee;
            item.SnapshotDailyRate = item.PricingRule.DailyRate;
            item.SnapshotLateFeeRate = item.PricingRule.LateFeePerDay;
            item.SnapshotGraceHours = item.PricingRule.FreeGraceHours;
        }

        order.Status = OrderStatus.STORED;
        order.AssignedStaffId = staffId; // Nhân viên thực nhận chịu trách nhiệm đơn hàng
        order.ReceivedByStaffId = staffId;
        order.ActualCheckInAt = DateTime.UtcNow;
        order.CodPaidByHub = order.IsCod && req.CodPaidByHub;
        order.ReceivePhotoUrl = req.ReceivePhotoUrl?.Trim();
        order.StaffNote = req.StaffNote?.Trim();
        order.UpdatedAt = DateTime.UtcNow;

        foreach (var apt in order.Appointments.Where(a => a.AppointmentType == AppointmentType.DROP_OFF && a.Status is AppointmentStatus.PENDING or AppointmentStatus.CONFIRMED))
        {
            apt.Status = AppointmentStatus.COMPLETED;
            apt.HandledByStaffId = staffId;
            apt.UpdatedAt = DateTime.UtcNow;
        }

        // Ghi sổ Nhập kho (INBOUND)
        db.WarehouseMovements.Add(new WarehouseMovement
        {
            OrderId = order.Id,
            MovementType = MovementType.INBOUND,
            HandledByStaffId = staffId,
            LocationCode = string.Join(", ", assignedCodes),
            TrackingCode = order.TrackingCode,
            Quantity = order.Items.Sum(i => i.Quantity),
            Note = "Nhập kho đơn gửi online từ shipper, đóng băng đơn giá"
        });

        db.OrderStatusLogs.Add(new OrderStatusLog
        {
            OrderId = order.Id,
            ChangedBy = staffId,
            FromStatus = OrderStatus.PENDING_DROP_OFF,
            ToStatus = OrderStatus.STORED,
            Reason = $"Xác nhận nhập kho & nhận trách nhiệm phụ trách đơn (Kệ: {string.Join(", ", assignedCodes)})"
        });

        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return await LoadOrderDtoAsync(order.Id);
    }

    public async Task<StorageOrderDto> ClaimOrderAsync(long staffId, long orderId)
    {
        var order = await db.StorageOrders.FindAsync(orderId)
            ?? throw new AppException("Không tìm thấy đơn hàng.", 404, "ORDER_NOT_FOUND");

        if (order.Status is OrderStatus.COMPLETED or OrderStatus.CANCELLED)
            throw new AppException("Đơn hàng đã kết thúc.", 400, "INVALID_STATE");

        var staff = await db.Users.FindAsync(staffId);
        order.AssignedStaffId = staffId;
        order.UpdatedAt = DateTime.UtcNow;

        db.OrderStatusLogs.Add(new OrderStatusLog
        {
            OrderId = order.Id,
            ChangedBy = staffId,
            FromStatus = order.Status,
            ToStatus = order.Status,
            Reason = $"Nhân viên {staff?.FullName} nhận phụ trách chịu trách nhiệm đơn hàng"
        });

        await db.SaveChangesAsync();
        return await LoadOrderDtoAsync(order.Id);
    }

    public async Task<StorageOrderDto> SchedulePickupAsync(long customerId, long orderId, SchedulePickupRequest req)
    {
        await using var tx = await db.Database.BeginTransactionAsync();

        var order = await db.StorageOrders.FirstOrDefaultAsync(o => o.Id == orderId)
            ?? throw new AppException("Không tìm thấy đơn hàng.", 404, "ORDER_NOT_FOUND");

        if (order.CustomerId != customerId)
            throw new AppException("Bạn không có quyền đặt lịch cho đơn này.", 403, "FORBIDDEN");

        if (order.Status is not (OrderStatus.STORED or OrderStatus.OVERDUE or OrderStatus.PICKUP_SCHEDULED or OrderStatus.DELIVERY_REQUESTED))
            throw new AppException("Đơn hàng chưa nhập kho hoặc đang giao/đã hoàn tất.", 400, "INVALID_STATE");

        var slot = await EnsureSlotCapacityWithLockAsync(req.SlotId, req.AppointmentDate);

        var oldPickups = await db.Appointments
            .Where(a => a.OrderId == orderId && a.AppointmentType == AppointmentType.PICK_UP &&
                        (a.Status == AppointmentStatus.PENDING || a.Status == AppointmentStatus.CONFIRMED))
            .ToListAsync();
        foreach (var old in oldPickups)
        {
            old.Status = AppointmentStatus.CANCELLED;
            old.UpdatedAt = DateTime.UtcNow;
        }

        db.Appointments.Add(new Appointment
        {
            OrderId = order.Id,
            CustomerId = customerId,
            SlotId = slot.Id,
            AppointmentType = AppointmentType.PICK_UP,
            AppointmentDate = req.AppointmentDate,
            Status = AppointmentStatus.CONFIRMED,
            Note = string.IsNullOrWhiteSpace(req.Note) ? "Hẹn xuống kho lấy sau giờ tan làm" : req.Note.Trim()
        });

        var previousStatus = order.Status;
        order.DeliveryMode = DeliveryMode.COUNTER_PICKUP;
        order.DoorDeliveryFee = 0m;
        order.Status = OrderStatus.PICKUP_SCHEDULED;
        order.UpdatedAt = DateTime.UtcNow;

        db.OrderStatusLogs.Add(new OrderStatusLog
        {
            OrderId = order.Id,
            ChangedBy = customerId,
            FromStatus = previousStatus,
            ToStatus = OrderStatus.PICKUP_SCHEDULED,
            Reason = $"Cư dân đặt lịch xuống kho lấy ngày {req.AppointmentDate:dd/MM/yyyy} khung {slot.SlotLabel}"
        });

        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return await LoadOrderDtoAsync(order.Id);
    }

    // --- KHÁCH BẤM NÚT "LẤY HÀNG TẠI NHÀ" (GIAO TẬN CỬA CĂN HỘ) ---
    public async Task<StorageOrderDto> RequestHomeDeliveryAsync(long customerId, long orderId, RequestHomeDeliveryRequest req)
    {
        await using var tx = await db.Database.BeginTransactionAsync();

        var order = await db.StorageOrders.FirstOrDefaultAsync(o => o.Id == orderId)
            ?? throw new AppException("Không tìm thấy đơn hàng.", 404, "ORDER_NOT_FOUND");

        if (order.CustomerId != customerId)
            throw new AppException("Bạn không có quyền thao tác đơn hàng này.", 403, "FORBIDDEN");

        if (order.Status is not (OrderStatus.STORED or OrderStatus.OVERDUE or OrderStatus.PICKUP_SCHEDULED))
            throw new AppException("Chỉ có thể yêu cầu giao tận cửa khi hàng đang lưu trong kho.", 400, "INVALID_STATE");

        var prevStatus = order.Status;
        order.DeliveryMode = DeliveryMode.HOME_DELIVERY;
        order.DeliveryAddress = req.DeliveryAddress.Trim();
        order.DeliveryTimeWindow = string.IsNullOrWhiteSpace(req.DeliveryTimeWindow) ? "Giao trong khung 17:30 - 19:00" : req.DeliveryTimeWindow.Trim();
        order.DoorDeliveryFee = PricingEngine.StandardDoorDeliveryFee;
        order.Status = OrderStatus.DELIVERY_REQUESTED;
        if (!string.IsNullOrWhiteSpace(req.Note))
            order.CustomerNote = req.Note.Trim();
        order.UpdatedAt = DateTime.UtcNow;

        if (order.AssignedStaffId is null)
            order.AssignedStaffId = await PickBalancedStaffIdAsync();

        if (req.IsUrgent)
        {
            db.UrgentRequests.Add(new UrgentRequest
            {
                OrderId = order.Id,
                RequestedByUserId = customerId,
                RequestType = "URGENT_DELIVERY",
                Reason = string.IsNullOrWhiteSpace(req.UrgentReason)
                    ? $"Yêu cầu giao tận cửa khẩn đến {order.DeliveryAddress}"
                    : req.UrgentReason.Trim(),
                Status = UrgentRequestStatus.PENDING
            });
        }

        db.OrderStatusLogs.Add(new OrderStatusLog
        {
            OrderId = order.Id,
            ChangedBy = customerId,
            FromStatus = prevStatus,
            ToStatus = OrderStatus.DELIVERY_REQUESTED,
            Reason = $"Khách bấm Lấy hàng tại nhà — Giao tận cửa: {order.DeliveryAddress} ({order.DeliveryTimeWindow})"
        });

        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return await LoadOrderDtoAsync(order.Id);
    }

    // --- NHÂN VIÊN BẮT ĐẦU ĐI GIAO TẬN CỬA ---
    public async Task<StorageOrderDto> StartHomeDeliveryAsync(long staffId, long orderId)
    {
        var order = await db.StorageOrders.FindAsync(orderId)
            ?? throw new AppException("Không tìm thấy đơn hàng.", 404, "ORDER_NOT_FOUND");

        if (order.Status is not (OrderStatus.DELIVERY_REQUESTED or OrderStatus.RESCHEDULE_REQUESTED))
            throw new AppException("Đơn hàng không ở trạng thái chờ giao tận cửa.", 400, "INVALID_STATE");

        var staff = await db.Users.FindAsync(staffId);
        order.Status = OrderStatus.OUT_FOR_DELIVERY;
        order.AssignedStaffId ??= staffId;
        order.UpdatedAt = DateTime.UtcNow;

        db.OrderStatusLogs.Add(new OrderStatusLog
        {
            OrderId = order.Id,
            ChangedBy = staffId,
            FromStatus = OrderStatus.DELIVERY_REQUESTED,
            ToStatus = OrderStatus.OUT_FOR_DELIVERY,
            Reason = $"Nhân viên {staff?.FullName} đang mang hàng lên giao tận cửa {order.DeliveryAddress}"
        });

        await db.SaveChangesAsync();
        return await LoadOrderDtoAsync(order.Id);
    }

    public async Task<FeeBreakdownDto> PreviewInvoiceAsync(long orderId, decimal extraFee = 0m)
    {
        var order = await db.StorageOrders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == orderId)
            ?? throw new AppException("Không tìm thấy đơn hàng.", 404, "ORDER_NOT_FOUND");

        return pricingEngine.CalculateFee(order, DateTime.UtcNow, extraFee);
    }

    // --- NHÂN VIÊN TRẢ HÀNG (TẠI QUẦY HOẶC GIAO TẬN CỬA) + GHI SỔ XUẤT KHO ---
    public async Task<StorageOrderDto> StaffCheckOutAsync(long staffId, long orderId, StaffCheckOutRequest req)
    {
        await using var tx = await db.Database.BeginTransactionAsync();

        var order = await db.StorageOrders
            .Include(o => o.Items).ThenInclude(i => i.Location)
            .Include(o => o.Appointments)
            .FirstOrDefaultAsync(o => o.Id == orderId)
            ?? throw new AppException("Không tìm thấy đơn hàng.", 404, "ORDER_NOT_FOUND");

        if (order.Status is not (OrderStatus.STORED or OrderStatus.PICKUP_SCHEDULED or OrderStatus.OVERDUE or OrderStatus.DELIVERY_REQUESTED or OrderStatus.OUT_FOR_DELIVERY or OrderStatus.RESCHEDULE_REQUESTED))
            throw new AppException("Trạng thái đơn hiện tại không thể xuất kho.", 400, "INVALID_STATE");

        if (!string.Equals(order.PickupPin, req.PickupPin.Trim(), StringComparison.Ordinal))
            throw new AppException("Mã PIN nhận hàng không khớp. Vui lòng kiểm tra lại với cư dân.", 400, "INVALID_PICKUP_PIN");

        var nowUtc = DateTime.UtcNow;
        order.ActualCheckOutAt = nowUtc;
        var fee = pricingEngine.CalculateFee(order, nowUtc, req.ExtraFee);

        var invoice = new Invoice
        {
            InvoiceCode = GenerateInvoiceCode(),
            OrderId = order.Id,
            ConfirmedByStaffId = staffId,
            BilledDays = fee.BilledDays,
            OverdueDays = fee.OverdueDays,
            BaseFee = fee.BaseFee,
            StorageFee = fee.StorageFee,
            LateFee = fee.LateFee,
            DoorDeliveryFee = fee.DoorDeliveryFee,
            ExtraFee = fee.ExtraFee,
            CodReimbursement = fee.CodReimbursement,
            TotalAmount = fee.TotalAmount,
            PaymentMethod = req.PaymentMethod,
            PaymentStatus = PaymentStatus.PAID,
            PaidAt = nowUtc
        };
        db.Invoices.Add(invoice);

        var freedCodes = new List<string>();
        foreach (var item in order.Items)
        {
            if (item.Location is not null)
            {
                freedCodes.Add(item.Location.LocationCode);
                item.Location.Status = LocationStatus.AVAILABLE;
            }
        }

        foreach (var apt in order.Appointments.Where(a => a.AppointmentType == AppointmentType.PICK_UP && a.Status is AppointmentStatus.PENDING or AppointmentStatus.CONFIRMED))
        {
            apt.Status = AppointmentStatus.COMPLETED;
            apt.HandledByStaffId = staffId;
            apt.UpdatedAt = nowUtc;
        }

        var prevStatus = order.Status;
        order.Status = OrderStatus.COMPLETED;
        order.ReleasedByStaffId = staffId;
        order.AssignedStaffId ??= staffId;
        if (!string.IsNullOrWhiteSpace(req.StaffNote))
            order.StaffNote = req.StaffNote.Trim();
        order.UpdatedAt = nowUtc;

        var isDoorDelivery = order.DeliveryMode == DeliveryMode.HOME_DELIVERY;

        // Ghi sổ Xuất kho (OUTBOUND_COUNTER hoặc OUTBOUND_HOME_DELIVERY)
        db.WarehouseMovements.Add(new WarehouseMovement
        {
            OrderId = order.Id,
            MovementType = isDoorDelivery ? MovementType.OUTBOUND_HOME_DELIVERY : MovementType.OUTBOUND_COUNTER,
            HandledByStaffId = staffId,
            LocationCode = string.Join(", ", freedCodes),
            TrackingCode = order.TrackingCode,
            Quantity = order.Items.Sum(i => i.Quantity),
            Note = isDoorDelivery
                ? $"Xuất kho giao tận cửa ({order.DeliveryAddress}) — thu {fee.TotalAmount:N0}đ ({req.PaymentMethod})"
                : $"Xuất kho trả tại quầy — thu {fee.TotalAmount:N0}đ ({req.PaymentMethod})"
        });

        db.OrderStatusLogs.Add(new OrderStatusLog
        {
            OrderId = order.Id,
            ChangedBy = staffId,
            FromStatus = prevStatus,
            ToStatus = OrderStatus.COMPLETED,
            Reason = isDoorDelivery
                ? $"Hoàn tất giao tận cửa, xác thực PIN, thu {fee.TotalAmount:N0}đ ({req.PaymentMethod})"
                : $"Hoàn tất trả tại quầy, xác thực PIN, thu {fee.TotalAmount:N0}đ ({req.PaymentMethod})"
        });

        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return await LoadOrderDtoAsync(order.Id);
    }

    public async Task<StorageOrderDto> CancelOrderAsync(long customerId, long orderId)
    {
        var order = await db.StorageOrders
            .Include(o => o.Appointments)
            .FirstOrDefaultAsync(o => o.Id == orderId)
            ?? throw new AppException("Không tìm thấy đơn hàng.", 404, "ORDER_NOT_FOUND");

        if (order.CustomerId != customerId)
            throw new AppException("Không có quyền hủy đơn này.", 403, "FORBIDDEN");

        if (order.Status != OrderStatus.PENDING_DROP_OFF)
            throw new AppException("Chỉ được hủy khi hàng chưa nhập kho.", 400, "CANNOT_CANCEL");

        order.Status = OrderStatus.CANCELLED;
        order.UpdatedAt = DateTime.UtcNow;

        foreach (var apt in order.Appointments.Where(a => a.Status is AppointmentStatus.PENDING or AppointmentStatus.CONFIRMED))
        {
            apt.Status = AppointmentStatus.CANCELLED;
            apt.UpdatedAt = DateTime.UtcNow;
        }

        db.OrderStatusLogs.Add(new OrderStatusLog
        {
            OrderId = order.Id,
            ChangedBy = customerId,
            FromStatus = OrderStatus.PENDING_DROP_OFF,
            ToStatus = OrderStatus.CANCELLED,
            Reason = "Cư dân hủy đơn gửi online trước khi shipper giao"
        });

        await db.SaveChangesAsync();
        return await LoadOrderDtoAsync(order.Id);
    }

    public async Task<UrgentRequestViewDto> CreateUrgentRequestAsync(long userId, UserRole role, CreateUrgentRequestDto req)
    {
        var order = await db.StorageOrders.FindAsync(req.OrderId)
            ?? throw new AppException("Không tìm thấy đơn hàng.", 404, "ORDER_NOT_FOUND");

        if (role == UserRole.CUSTOMER && order.CustomerId != userId)
            throw new AppException("Bạn không có quyền gửi yêu cầu khẩn cho đơn này.", 403, "FORBIDDEN");

        var urgent = new UrgentRequest
        {
            OrderId = order.Id,
            RequestedByUserId = userId,
            RequestType = req.RequestType.Trim(),
            Reason = req.Reason.Trim(),
            Status = UrgentRequestStatus.PENDING
        };
        db.UrgentRequests.Add(urgent);

        db.OrderStatusLogs.Add(new OrderStatusLog
        {
            OrderId = order.Id,
            ChangedBy = userId,
            FromStatus = order.Status,
            ToStatus = order.Status,
            Reason = $"Gửi yêu cầu xử lý khẩn ({urgent.RequestType}): {urgent.Reason}"
        });

        await db.SaveChangesAsync();

        var loaded = await db.UrgentRequests
            .Include(u => u.Order)
            .Include(u => u.RequestedByUser)
            .Include(u => u.HandledByAdmin)
            .FirstAsync(u => u.Id == urgent.Id);

        return MapUrgent(loaded);
    }

    public async Task<List<WarehouseMovementDto>> GetMovementsAsync(long? staffId = null, int limit = 100)
    {
        var q = db.WarehouseMovements
            .AsNoTracking()
            .Include(m => m.Order)
            .Include(m => m.HandledByStaff)
            .AsQueryable();

        if (staffId.HasValue)
            q = q.Where(m => m.HandledByStaffId == staffId.Value);

        var list = await q.OrderByDescending(m => m.CreatedAt).Take(Math.Clamp(limit, 1, 200)).ToListAsync();

        return list.Select(m => new WarehouseMovementDto(
            m.Id,
            m.OrderId,
            m.Order?.OrderCode ?? "",
            m.Order?.RecipientName ?? "",
            m.Order?.ApartmentCode ?? "",
            m.MovementType.ToString(),
            m.HandledByStaffId,
            m.HandledByStaff?.FullName ?? "",
            m.LocationCode,
            m.TrackingCode,
            m.Quantity,
            m.Note,
            m.CreatedAt
        )).ToList();
    }

    public async Task<List<StorageOrderDto>> GetMyOrdersAsync(long customerId)
    {
        var orders = await BaseOrderQuery()
            .AsNoTracking()
            .Where(o => o.CustomerId == customerId)
            .OrderByDescending(o => o.CreatedAt)
            .Take(50)
            .ToListAsync();

        var now = DateTime.UtcNow;
        return orders.Select(o => MapOrderDto(o, now)).ToList();
    }

    public async Task<StorageOrderDto> GetOrderDetailAsync(long orderId, long requesterId, UserRole role)
    {
        var order = await BaseOrderQuery().FirstOrDefaultAsync(o => o.Id == orderId)
            ?? throw new AppException("Không tìm thấy đơn hàng.", 404, "ORDER_NOT_FOUND");

        if (role == UserRole.CUSTOMER && order.CustomerId != requesterId)
            throw new AppException("Không có quyền xem đơn hàng này.", 403, "FORBIDDEN");

        return MapOrderDto(order, DateTime.UtcNow);
    }

    public async Task<List<StorageOrderDto>> SearchOrdersForStaffAsync(string? query, OrderStatus? status, long? assignedToStaffId = null, int limit = 100)
    {
        var q = BaseOrderQuery().AsNoTracking();

        if (assignedToStaffId.HasValue)
            q = q.Where(o => o.AssignedStaffId == assignedToStaffId.Value);

        if (status.HasValue)
            q = q.Where(o => o.Status == status.Value);

        if (!string.IsNullOrWhiteSpace(query))
        {
            var term = query.Trim().ToLower();
            q = q.Where(o =>
                o.OrderCode.ToLower().Contains(term) ||
                o.RecipientPhone.ToLower().Contains(term) ||
                (o.RecipientName != null && o.RecipientName.ToLower().Contains(term)) ||
                o.ApartmentCode.ToLower().Contains(term) ||
                (o.TrackingCode != null && o.TrackingCode.ToLower().Contains(term)) ||
                o.PickupPin.Contains(term));
        }

        var orders = await q.OrderByDescending(o => o.CreatedAt).Take(Math.Clamp(limit, 1, 100)).ToListAsync();
        var now = DateTime.UtcNow;
        return orders.Select(o => MapOrderDto(o, now)).ToList();
    }

    public async Task<List<AppointmentSummaryDto>> GetStaffAppointmentsAsync(DateOnly date, AppointmentType? type)
    {
        var q = db.Appointments
            .Include(a => a.Order).ThenInclude(o => o.Items).ThenInclude(i => i.Location)
            .Include(a => a.Slot)
            .Where(a => a.AppointmentDate == date);

        if (type.HasValue)
            q = q.Where(a => a.AppointmentType == type.Value);

        var list = await q.OrderBy(a => a.Slot.StartTime).ThenBy(a => a.Id).ToListAsync();
        return list.Select(MapAppointment).ToList();
    }

    public async Task<AppointmentSummaryDto> MarkNoShowAsync(long staffId, long appointmentId)
    {
        var apt = await db.Appointments
            .Include(a => a.Order).ThenInclude(o => o.Items).ThenInclude(i => i.Location)
            .Include(a => a.Slot)
            .FirstOrDefaultAsync(a => a.Id == appointmentId)
            ?? throw new AppException("Không tìm thấy lịch hẹn.", 404, "APPOINTMENT_NOT_FOUND");

        apt.Status = AppointmentStatus.NO_SHOW;
        apt.HandledByStaffId = staffId;
        apt.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();

        return MapAppointment(apt);
    }

    public async Task<List<InvoiceDto>> GetMyInvoicesAsync(long customerId)
    {
        var invoices = await db.Invoices
            .AsNoTracking()
            .Include(i => i.Order)
            .Where(i => i.Order.CustomerId == customerId)
            .OrderByDescending(i => i.CreatedAt)
            .ToListAsync();
        return invoices.Select(MapInvoice).ToList();
    }

    public async Task<List<InvoiceDto>> GetAllInvoicesAsync()
    {
        var invoices = await db.Invoices
            .AsNoTracking()
            .Include(i => i.Order)
            .OrderByDescending(i => i.CreatedAt)
            .Take(100)
            .ToListAsync();
        return invoices.Select(MapInvoice).ToList();
    }

    public async Task<TimeSlot> EnsureSlotCapacityWithLockAsync(long slotId, DateOnly appointmentDate)
    {
        TimeSlot? slot;
        if (db.Database.IsRelational())
        {
            slot = await db.TimeSlots
                .FromSqlInterpolated($"SELECT * FROM time_slots WHERE id = {slotId} FOR UPDATE")
                .FirstOrDefaultAsync();
        }
        else
        {
            slot = await db.TimeSlots.FirstOrDefaultAsync(s => s.Id == slotId);
        }

        if (slot is null || !slot.IsActive)
            throw new AppException("Khung giờ hẹn không tồn tại hoặc đã tắt.", 404, "SLOT_NOT_FOUND");

        var currentBooked = await db.Appointments.CountAsync(a =>
            a.AppointmentDate == appointmentDate &&
            a.SlotId == slotId &&
            (a.Status == AppointmentStatus.PENDING || a.Status == AppointmentStatus.CONFIRMED));

        if (currentBooked >= slot.MaxCapacity)
            throw new AppException($"Khung giờ {slot.SlotLabel} ngày {appointmentDate:dd/MM/yyyy} đã đầy ({currentBooked}/{slot.MaxCapacity}).", 409, "SLOT_FULL");

        return slot;
    }

    private IQueryable<StorageOrder> BaseOrderQuery() => db.StorageOrders
        .AsSplitQuery()
        .Include(o => o.AssignedStaff)
        .Include(o => o.Items).ThenInclude(i => i.PricingRule)
        .Include(o => o.Items).ThenInclude(i => i.Location)
        .Include(o => o.Appointments).ThenInclude(a => a.Slot)
        .Include(o => o.Invoices)
        .Include(o => o.UrgentRequests).ThenInclude(u => u.RequestedByUser)
        .Include(o => o.UrgentRequests).ThenInclude(u => u.HandledByAdmin)
        .Include(o => o.StatusLogs).ThenInclude(l => l.ChangedByUser);

    private async Task<StorageOrderDto> LoadOrderDtoAsync(long orderId)
    {
        var order = await BaseOrderQuery().FirstAsync(o => o.Id == orderId);
        return MapOrderDto(order, DateTime.UtcNow);
    }

    public StorageOrderDto MapOrderDto(StorageOrder o, DateTime asOfUtc)
    {
        var latestInv = o.Invoices.OrderByDescending(i => i.CreatedAt).FirstOrDefault();
        var fee = latestInv is not null
            ? new FeeBreakdownDto(latestInv.BilledDays, latestInv.OverdueDays, latestInv.BaseFee, latestInv.StorageFee, latestInv.LateFee, latestInv.DoorDeliveryFee, latestInv.ExtraFee, latestInv.CodReimbursement, latestInv.TotalAmount)
            : pricingEngine.CalculateFee(o, asOfUtc);

        return new StorageOrderDto(
            o.Id,
            o.OrderCode,
            o.TrackingCode,
            o.CarrierName,
            o.CustomerId,
            o.AssignedStaffId,
            o.AssignedStaff?.FullName,
            o.RecipientPhone,
            o.RecipientName,
            o.ApartmentCode,
            o.ShipperPhone,
            o.PickupPin,
            o.DeliveryMode.ToString(),
            o.DeliveryAddress,
            o.DeliveryTimeWindow,
            o.DoorDeliveryFee,
            o.IsCod,
            o.CodAmount,
            o.CodPaidByHub,
            o.Status.ToString(),
            o.ExpectedPickupDate,
            o.ActualCheckInAt,
            o.ActualCheckOutAt,
            o.ReceivePhotoUrl,
            o.CustomerNote,
            o.StaffNote,
            o.CreatedAt,
            o.Items.Select(i => new StorageItemDto(
                i.Id, i.ItemCode, i.ItemName, i.Quantity, i.WeightKg, i.ConditionOnReceive,
                i.PricingRuleId, i.PricingRule?.RuleName ?? "", i.LocationId, i.Location?.LocationCode, i.Location?.ZoneName, i.Location?.Floor,
                i.SnapshotBaseFee, i.SnapshotDailyRate, i.SnapshotLateFeeRate, i.SnapshotGraceHours
            )).ToList(),
            fee,
            o.Appointments.OrderByDescending(a => a.CreatedAt).Select(MapAppointment).ToList(),
            latestInv is null ? null : MapInvoice(latestInv, o.OrderCode),
            o.UrgentRequests.OrderByDescending(u => u.CreatedAt).Select(MapUrgent).ToList(),
            o.StatusLogs.OrderByDescending(l => l.CreatedAt).Select(l => new OrderStatusLogDto(
                l.Id, l.OrderId, o.OrderCode, l.ChangedByUser?.FullName ?? "Hệ thống",
                l.FromStatus?.ToString(), l.ToStatus.ToString(), l.Reason, l.CreatedAt
            )).ToList()
        );
    }

    public static UrgentRequestViewDto MapUrgent(UrgentRequest u) => new(
        u.Id,
        u.OrderId,
        u.Order?.OrderCode ?? "",
        u.Order?.ApartmentCode ?? "",
        u.Order?.RecipientName ?? "",
        u.RequestedByUser?.FullName ?? "",
        u.RequestedByUser?.Role.ToString() ?? "",
        u.RequestType,
        u.Reason,
        u.Status.ToString(),
        u.HandledByAdmin?.FullName,
        u.AdminNote,
        u.HandledAt,
        u.CreatedAt
    );

    private static AppointmentSummaryDto MapAppointment(Appointment a) => new(
        a.Id, a.OrderId, a.Order?.OrderCode ?? "", a.Order?.RecipientName ?? "", a.Order?.RecipientPhone ?? "",
        a.Order?.ApartmentCode ?? "", a.AppointmentType.ToString(), a.AppointmentDate, a.SlotId,
        a.Slot?.SlotLabel ?? "", a.Status.ToString(), a.Note, a.Order?.Status.ToString() ?? "",
        a.Order?.Items.FirstOrDefault()?.Location?.LocationCode
    );

    private static InvoiceDto MapInvoice(Invoice i) => MapInvoice(i, i.Order?.OrderCode ?? "");

    private static InvoiceDto MapInvoice(Invoice i, string orderCode) => new(
        i.Id, i.InvoiceCode, i.OrderId, orderCode, i.BilledDays, i.OverdueDays,
        i.BaseFee, i.StorageFee, i.LateFee, i.DoorDeliveryFee, i.ExtraFee, i.CodReimbursement,
        i.TotalAmount, i.PaymentMethod?.ToString(), i.PaymentStatus.ToString(), i.PaidAt, i.CreatedAt
    );


    // --- V6: NHÂN VIÊN TỪ CHỐI ĐƠN COD QUÁ LỚN (>= 999.000đ) ---
    public async Task<StorageOrderDto> RejectHighCodAsync(long staffId, long orderId, RejectHighCodRequest req)
    {
        var order = await db.StorageOrders.FirstOrDefaultAsync(o => o.Id == orderId)
            ?? throw new AppException("Không tìm thấy đơn hàng.", 404, "ORDER_NOT_FOUND");

        if (!order.IsCod || order.CodAmount < 999000m)
            throw new AppException("Chỉ được từ chối đơn hàng có tiền COD từ 999.000 đ trở lên.", 400, "COD_BELOW_THRESHOLD");

        if (order.Status is OrderStatus.COMPLETED or OrderStatus.CANCELLED or OrderStatus.REJECTED_HIGH_COD)
            throw new AppException("Trạng thái đơn hàng hiện tại không thể từ chối.", 400, "INVALID_STATE");

        var staff = await db.Users.FindAsync(staffId);
        var prev = order.Status;
        order.Status = OrderStatus.REJECTED_HIGH_COD;
        order.StaffNote = $"[TỪ CHỐI COD {order.CodAmount:N0}đ] {req.Reason.Trim()}";
        order.UpdatedAt = DateTime.UtcNow;

        db.OrderStatusLogs.Add(new OrderStatusLog
        {
            OrderId = order.Id,
            ChangedBy = staffId,
            FromStatus = prev,
            ToStatus = OrderStatus.REJECTED_HIGH_COD,
            Reason = $"NV {staff?.FullName} từ chối nhận/giao đơn COD quá lớn ({order.CodAmount:N0}đ): {req.Reason.Trim()}"
        });

        await db.SaveChangesAsync();
        return await LoadOrderDtoAsync(order.Id);
    }

    // --- V6: NHÂN VIÊN GỬI YÊU CẦU GIAO LẠI / HẸN NGÀY KHÁC ---
    public async Task<StorageOrderDto> RequestRescheduleAsync(long staffId, long orderId, RequestRescheduleRequest req)
    {
        var order = await db.StorageOrders.FirstOrDefaultAsync(o => o.Id == orderId)
            ?? throw new AppException("Không tìm thấy đơn hàng.", 404, "ORDER_NOT_FOUND");

        if (order.Status is OrderStatus.COMPLETED or OrderStatus.CANCELLED or OrderStatus.REJECTED_HIGH_COD)
            throw new AppException("Không thể hẹn lại ngày cho đơn đã kết thúc.", 400, "INVALID_STATE");

        var staff = await db.Users.FindAsync(staffId);
        var prev = order.Status;
        order.Status = OrderStatus.RESCHEDULE_REQUESTED;
        order.ExpectedPickupDate = req.NewExpectedDate;
        order.StaffNote = $"[HẸN GIAO LẠI {req.NewExpectedDate:dd/MM/yyyy}] {req.Reason.Trim()}";
        order.UpdatedAt = DateTime.UtcNow;

        db.OrderStatusLogs.Add(new OrderStatusLog
        {
            OrderId = order.Id,
            ChangedBy = staffId,
            FromStatus = prev,
            ToStatus = OrderStatus.RESCHEDULE_REQUESTED,
            Reason = $"NV {staff?.FullName} yêu cầu hẹn giao lại ngày {req.NewExpectedDate:dd/MM/yyyy}: {req.Reason.Trim()}"
        });

        await db.SaveChangesAsync();
        return await LoadOrderDtoAsync(order.Id);
    }

    // --- V6: KHÁCH HÀNG ĐÁNH GIÁ / PHẢN ÁNH NHÂN VIÊN PHỤ TRÁCH ---
    public async Task<StaffReviewDto> CreateStaffReviewAsync(long customerId, CreateStaffReviewRequest req)
    {
        var order = await db.StorageOrders
            .Include(o => o.AssignedStaff)
            .FirstOrDefaultAsync(o => o.Id == req.OrderId)
            ?? throw new AppException("Không tìm thấy đơn hàng.", 404, "ORDER_NOT_FOUND");

        if (order.CustomerId != customerId)
            throw new AppException("Bạn không có quyền đánh giá đơn hàng này.", 403, "FORBIDDEN");

        var staffId = order.AssignedStaffId ?? order.ReleasedByStaffId ?? order.ReceivedByStaffId
            ?? throw new AppException("Đơn hàng chưa có nhân viên phụ trách để đánh giá.", 400, "NO_STAFF_ASSIGNED");

        if (req.FeedbackType == FeedbackType.RATING && await db.StaffReviews.AnyAsync(r => r.OrderId == order.Id && r.CustomerId == customerId && r.FeedbackType == FeedbackType.RATING))
            throw new AppException("Bạn đã gửi đánh giá sao cho đơn hàng này rồi.", 409, "ALREADY_RATED");

        var review = new StaffReview
        {
            OrderId = order.Id,
            CustomerId = customerId,
            StaffId = staffId,
            Rating = Math.Clamp(req.Rating, 1, 5),
            FeedbackType = req.FeedbackType,
            Comment = req.Comment.Trim(),
            IsResolved = false
        };
        db.StaffReviews.Add(review);
        await db.SaveChangesAsync();

        var loaded = await db.StaffReviews
            .Include(r => r.Order)
            .Include(r => r.Customer)
            .Include(r => r.Staff)
            .FirstAsync(r => r.Id == review.Id);

        return new StaffReviewDto(
            loaded.Id, loaded.OrderId, loaded.Order.OrderCode,
            loaded.CustomerId, loaded.Customer.FullName, loaded.Customer.Phone,
            loaded.StaffId, loaded.Staff.FullName,
            loaded.Rating, loaded.FeedbackType.ToString(), loaded.Comment,
            loaded.AdminReply, loaded.IsResolved, loaded.CreatedAt
        );
    }

    public async Task<List<StaffReviewDto>> GetCustomerReviewsAsync(long customerId)
    {
        var list = await db.StaffReviews
            .AsNoTracking()
            .Include(r => r.Order)
            .Include(r => r.Customer)
            .Include(r => r.Staff)
            .Where(r => r.CustomerId == customerId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        return list.Select(r => new StaffReviewDto(
            r.Id, r.OrderId, r.Order.OrderCode,
            r.CustomerId, r.Customer.FullName, r.Customer.Phone,
            r.StaffId, r.Staff.FullName,
            r.Rating, r.FeedbackType.ToString(), r.Comment,
            r.AdminReply, r.IsResolved, r.CreatedAt
        )).ToList();
    }

    private static string GenerateOrderCode()
    {
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(4));
        return $"WH-{TimeZoneHelper.TodayVietnam():yyyyMMdd}-{token}";
    }

    private static string GenerateItemCode()
        => $"PKG-{Convert.ToHexString(RandomNumberGenerator.GetBytes(4))}";

    private static string GenerateInvoiceCode()
        => $"INV-{TimeZoneHelper.TodayVietnam():yyyyMMdd}-{Convert.ToHexString(RandomNumberGenerator.GetBytes(4))}";

    private static string GenerateSixDigitPin()
        => RandomNumberGenerator.GetInt32(100000, 999999).ToString();
}
