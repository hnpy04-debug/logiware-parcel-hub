using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Application.Common;
using Warehouse.Api.Application.DTOs;
using Warehouse.Api.Domain.Entities;
using Warehouse.Api.Domain.Enums;
using Warehouse.Api.Infrastructure.Persistence;

namespace Warehouse.Api.Application.Services;

public interface IAdminService
{
    Task<DashboardSummaryDto> GetDashboardSummaryAsync();
    Task<List<UrgentRequestViewDto>> GetUrgentRequestsAsync(UrgentRequestStatus? status = null);
    Task<UrgentRequestViewDto> ReviewUrgentRequestAsync(long adminId, long urgentId, ReviewUrgentRequestDto req);
    Task<List<StaffWorkloadDto>> GetStaffWorkloadsAsync();
    Task<List<PricingRuleDto>> GetPricingRulesAsync(bool activeOnly = false);
    Task<PricingRuleDto> CreatePricingRuleAsync(UpsertPricingRuleRequest req);
    Task<PricingRuleDto> UpdatePricingRuleAsync(long id, UpsertPricingRuleRequest req);
    Task<List<StorageLocationDto>> GetLocationsAsync(LocationStatus? status = null);
    Task<StorageLocationDto> CreateLocationAsync(UpsertLocationRequest req);
    Task<List<TimeSlotDto>> GetTimeSlotsAsync();
    Task<TimeSlotDto> CreateTimeSlotAsync(UpsertTimeSlotRequest req);
    Task<List<UserDto>> GetUsersAsync();
    Task<UserDto> ToggleUserActiveAsync(long id);
    Task<List<OrderStatusLogDto>> GetAuditLogsAsync(int limit = 50);
    Task<UserDto> CreateUserAsync(AdminUpsertUserRequest req);
    Task<UserDto> UpdateUserAsync(long id, AdminUpsertUserRequest req);
    Task DeleteUserAsync(long id);
    Task<List<StaffRankingDto>> GetStaffRankingsAsync();
    Task<List<StaffReviewDto>> GetAllReviewsAsync(FeedbackType? type = null);
    Task<StaffReviewDto> ReplyReviewAsync(long reviewId, ReplyReviewRequest req);
}

public class AdminService(AppDbContext db, IOrderService orderService) : IAdminService
{
    public async Task<DashboardSummaryDto> GetDashboardSummaryAsync()
    {
        var todayVn = TimeZoneHelper.TodayVietnam();
        var nowUtc = DateTime.UtcNow;

        var activeOrders = await db.StorageOrders.CountAsync(o =>
            o.Status != OrderStatus.COMPLETED && o.Status != OrderStatus.CANCELLED);

        var overdueCount = await db.StorageOrders.CountAsync(o => o.Status == OrderStatus.OVERDUE);
        var homeDeliveryPending = await db.StorageOrders.CountAsync(o =>
            o.Status == OrderStatus.DELIVERY_REQUESTED || o.Status == OrderStatus.OUT_FOR_DELIVERY);
        var pendingUrgent = await db.UrgentRequests.CountAsync(u => u.Status == UrgentRequestStatus.PENDING);

        var newOrdersToday = await db.StorageOrders.CountAsync(o => o.CreatedAt >= nowUtc.Date);

        var todayAppointments = await db.Appointments
            .AsNoTracking()
            .Where(a => a.AppointmentDate == todayVn && a.Status != AppointmentStatus.CANCELLED)
            .ToListAsync();

        var slotAvailability = await orderService.GetSlotAvailabilityAsync(todayVn);

        var allPaidInvoices = await db.Invoices
            .AsNoTracking()
            .Where(i => i.PaymentStatus == PaymentStatus.PAID)
            .ToListAsync();

        var paid7Days = allPaidInvoices.Where(i => i.PaidAt >= nowUtc.AddDays(-7)).ToList();

        var todayRevenue = paid7Days
            .Where(i => i.PaidAt.HasValue && TimeZoneHelper.ToVietnamDate(i.PaidAt.Value) == todayVn)
            .Sum(i => i.BaseFee + i.StorageFee + i.LateFee + i.DoorDeliveryFee + i.ExtraFee);

        var totalRevenue7Days = paid7Days.Sum(i => i.BaseFee + i.StorageFee + i.LateFee + i.DoorDeliveryFee + i.ExtraFee);

        var breakdown = new IncomeBreakdownDto(
            TotalRevenue: allPaidInvoices.Sum(i => i.BaseFee + i.StorageFee + i.LateFee + i.DoorDeliveryFee + i.ExtraFee),
            BaseFeeTotal: allPaidInvoices.Sum(i => i.BaseFee),
            StorageFeeTotal: allPaidInvoices.Sum(i => i.StorageFee),
            LateFeeTotal: allPaidInvoices.Sum(i => i.LateFee),
            DoorDeliveryFeeTotal: allPaidInvoices.Sum(i => i.DoorDeliveryFee),
            ExtraFeeTotal: allPaidInvoices.Sum(i => i.ExtraFee),
            CodReimbursedTotal: allPaidInvoices.Sum(i => i.CodReimbursement),
            TotalPaidInvoices: allPaidInvoices.Count
        );

        var weeklyChart = new List<DailyRevenuePointDto>();
        for (int offset = 6; offset >= 0; offset--)
        {
            var d = todayVn.AddDays(-offset);
            var dayInvs = paid7Days
                .Where(i => i.PaidAt.HasValue && TimeZoneHelper.ToVietnamDate(i.PaidAt.Value) == d)
                .ToList();

            weeklyChart.Add(new DailyRevenuePointDto(
                Label: offset == 0 ? "Hôm nay" : d.ToString("dd/MM"),
                StorageAndBaseFee: dayInvs.Sum(i => i.BaseFee + i.StorageFee + i.ExtraFee),
                LateFee: dayInvs.Sum(i => i.LateFee),
                DoorDeliveryFee: dayInvs.Sum(i => i.DoorDeliveryFee)
            ));
        }

        var locations = await db.StorageLocations.AsNoTracking().ToListAsync();
        var occupancyPct = locations.Count == 0
            ? 0
            : (int)Math.Round(locations.Count(l => l.Status == LocationStatus.OCCUPIED) * 100.0 / locations.Count);

        var zoneOccupancies = locations
            .GroupBy(l => l.ZoneName)
            .OrderBy(g => g.Key)
            .Select(g =>
            {
                var total = g.Count();
                var occ = g.Count(x => x.Status == LocationStatus.OCCUPIED);
                return new ZoneOccupancyDto(g.Key, occ, total, total == 0 ? 0 : (int)Math.Round(occ * 100.0 / total));
            }).ToList();

        var recentOrders = await orderService.SearchOrdersForStaffAsync(null, null, null, limit: 10);

        return new DashboardSummaryDto(
            ActiveStoredOrders: activeOrders,
            NewOrdersToday: newOrdersToday,
            TodayAppointmentsTotal: todayAppointments.Count,
            TodayDropOffCount: todayAppointments.Count(a => a.AppointmentType == AppointmentType.DROP_OFF),
            TodayPickUpCount: todayAppointments.Count(a => a.AppointmentType == AppointmentType.PICK_UP),
            HomeDeliveryPendingCount: homeDeliveryPending,
            PendingUrgentRequestsCount: pendingUrgent,
            FullSlotsCount: slotAvailability.Count(s => s.IsFull),
            TodayRevenue: todayRevenue,
            TotalRevenue7Days: totalRevenue7Days,
            OverdueOrdersCount: overdueCount,
            OccupancyPercentage: occupancyPct,
            IncomeBreakdown: breakdown,
            WeeklyRevenueChart: weeklyChart,
            TodayTimeSlots: slotAvailability,
            ZoneOccupancies: zoneOccupancies,
            RecentActionableOrders: recentOrders.Take(10).ToList()
        );
    }

    public async Task<List<UrgentRequestViewDto>> GetUrgentRequestsAsync(UrgentRequestStatus? status = null)
    {
        var q = db.UrgentRequests
            .Include(u => u.Order)
            .Include(u => u.RequestedByUser)
            .Include(u => u.HandledByAdmin)
            .AsQueryable();

        if (status.HasValue)
            q = q.Where(u => u.Status == status.Value);

        var list = await q
            .OrderBy(u => u.Status == UrgentRequestStatus.PENDING ? 0 : 1)
            .ThenByDescending(u => u.CreatedAt)
            .ToListAsync();

        return list.Select(OrderService.MapUrgent).ToList();
    }

    public async Task<UrgentRequestViewDto> ReviewUrgentRequestAsync(long adminId, long urgentId, ReviewUrgentRequestDto req)
    {
        var urgent = await db.UrgentRequests
            .Include(u => u.Order)
            .Include(u => u.RequestedByUser)
            .Include(u => u.HandledByAdmin)
            .FirstOrDefaultAsync(u => u.Id == urgentId)
            ?? throw new AppException("Không tìm thấy yêu cầu xử lý khẩn.", 404, "URGENT_NOT_FOUND");

        if (urgent.Status != UrgentRequestStatus.PENDING)
            throw new AppException("Yêu cầu khẩn này đã được xử lý trước đó.", 400, "ALREADY_HANDLED");

        urgent.Status = req.Approve ? UrgentRequestStatus.APPROVED : UrgentRequestStatus.REJECTED;
        urgent.HandledByAdminId = adminId;
        urgent.AdminNote = string.IsNullOrWhiteSpace(req.AdminNote)
            ? (req.Approve ? "Admin đã duyệt xử lý ưu tiên" : "Admin từ chối yêu cầu")
            : req.AdminNote.Trim();
        urgent.HandledAt = DateTime.UtcNow;

        db.OrderStatusLogs.Add(new OrderStatusLog
        {
            OrderId = urgent.OrderId,
            ChangedBy = adminId,
            FromStatus = urgent.Order.Status,
            ToStatus = urgent.Order.Status,
            Reason = $"Admin {(req.Approve ? "DUYỆT" : "TỪ CHỐI")} yêu cầu khẩn ({urgent.RequestType}): {urgent.AdminNote}"
        });

        await db.SaveChangesAsync();

        var reloaded = await db.UrgentRequests
            .Include(u => u.Order)
            .Include(u => u.RequestedByUser)
            .Include(u => u.HandledByAdmin)
            .FirstAsync(u => u.Id == urgent.Id);

        return OrderService.MapUrgent(reloaded);
    }

    public async Task<List<StaffWorkloadDto>> GetStaffWorkloadsAsync()
    {
        var staffs = await db.Users
            .AsNoTracking()
            .Where(u => u.Role == UserRole.STAFF)
            .OrderBy(u => u.Id)
            .ToListAsync();

        var orders = await db.StorageOrders
            .AsNoTracking()
            .Include(o => o.Items).ThenInclude(i => i.Location)
            .Where(o => o.AssignedStaffId != null)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync();

        var movements = await db.WarehouseMovements.AsNoTracking().ToListAsync();

        return staffs.Select(s =>
        {
            var myOrders = orders.Where(o => o.AssignedStaffId == s.Id).ToList();
            var active = myOrders.Where(o => o.Status != OrderStatus.COMPLETED && o.Status != OrderStatus.CANCELLED).ToList();
            var myMoves = movements.Where(m => m.HandledByStaffId == s.Id).ToList();

            return new StaffWorkloadDto(
                StaffId: s.Id,
                FullName: s.FullName,
                Email: s.Email,
                Phone: s.Phone,
                IsActive: s.IsActive,
                ActiveAssignedCount: active.Count,
                PendingDropOffCount: active.Count(o => o.Status == OrderStatus.PENDING_DROP_OFF),
                StoredCount: active.Count(o => o.Status is OrderStatus.STORED or OrderStatus.PICKUP_SCHEDULED or OrderStatus.OVERDUE),
                HomeDeliveryTasksCount: active.Count(o => o.Status is OrderStatus.DELIVERY_REQUESTED or OrderStatus.OUT_FOR_DELIVERY),
                CompletedCount: myOrders.Count(o => o.Status == OrderStatus.COMPLETED),
                InboundMovementsCount: myMoves.Count(m => m.MovementType == MovementType.INBOUND),
                OutboundMovementsCount: myMoves.Count(m => m.MovementType != MovementType.INBOUND),
                AssignedOrders: myOrders.Take(20).Select(o => new StaffAssignedOrderBriefDto(
                    o.Id,
                    o.OrderCode,
                    o.RecipientName ?? "",
                    o.ApartmentCode,
                    o.Status.ToString(),
                    o.DeliveryMode.ToString(),
                    o.ExpectedPickupDate,
                    o.Items.FirstOrDefault()?.Location?.LocationCode
                )).ToList()
            );
        }).ToList();
    }

    public async Task<List<PricingRuleDto>> GetPricingRulesAsync(bool activeOnly = false)
    {
        var q = db.PricingRules.AsQueryable();
        if (activeOnly) q = q.Where(r => r.IsActive);
        var list = await q.OrderBy(r => r.Id).ToListAsync();
        return list.Select(r => new PricingRuleDto(r.Id, r.RuleName, r.SizeTier.ToString(), r.BaseHandlingFee, r.DailyRate, r.LateFeePerDay, r.FreeGraceHours, r.IsActive)).ToList();
    }

    public async Task<PricingRuleDto> CreatePricingRuleAsync(UpsertPricingRuleRequest req)
    {
        var rule = new PricingRule
        {
            RuleName = req.RuleName.Trim(),
            SizeTier = req.SizeTier,
            BaseHandlingFee = req.BaseHandlingFee,
            DailyRate = req.DailyRate,
            LateFeePerDay = req.LateFeePerDay,
            FreeGraceHours = req.FreeGraceHours,
            IsActive = req.IsActive
        };
        db.PricingRules.Add(rule);
        await db.SaveChangesAsync();
        return new PricingRuleDto(rule.Id, rule.RuleName, rule.SizeTier.ToString(), rule.BaseHandlingFee, rule.DailyRate, rule.LateFeePerDay, rule.FreeGraceHours, rule.IsActive);
    }

    public async Task<PricingRuleDto> UpdatePricingRuleAsync(long id, UpsertPricingRuleRequest req)
    {
        var rule = await db.PricingRules.FindAsync(id)
            ?? throw new AppException("Không tìm thấy bảng giá.", 404, "PRICING_RULE_NOT_FOUND");
        rule.RuleName = req.RuleName.Trim();
        rule.SizeTier = req.SizeTier;
        rule.BaseHandlingFee = req.BaseHandlingFee;
        rule.DailyRate = req.DailyRate;
        rule.LateFeePerDay = req.LateFeePerDay;
        rule.FreeGraceHours = req.FreeGraceHours;
        rule.IsActive = req.IsActive;
        rule.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return new PricingRuleDto(rule.Id, rule.RuleName, rule.SizeTier.ToString(), rule.BaseHandlingFee, rule.DailyRate, rule.LateFeePerDay, rule.FreeGraceHours, rule.IsActive);
    }

    public async Task<List<StorageLocationDto>> GetLocationsAsync(LocationStatus? status = null)
    {
        var q = db.StorageLocations.AsQueryable();
        if (status.HasValue) q = q.Where(l => l.Status == status.Value);
        var list = await q.OrderBy(l => l.LocationCode).ToListAsync();
        return list.Select(l => new StorageLocationDto(l.Id, l.LocationCode, l.ZoneName, l.Floor, l.MaxWeightKg, l.Status.ToString())).ToList();
    }

    public async Task<StorageLocationDto> CreateLocationAsync(UpsertLocationRequest req)
    {
        var code = req.LocationCode.Trim().ToUpperInvariant();
        if (await db.StorageLocations.AnyAsync(l => l.LocationCode == code))
            throw new AppException($"Mã kệ {code} đã tồn tại.", 409, "LOCATION_EXISTS");

        var loc = new StorageLocation { LocationCode = code, ZoneName = req.ZoneName.Trim(), Floor = string.IsNullOrWhiteSpace(req.Floor) ? "Tầng 1" : req.Floor.Trim(), MaxWeightKg = req.MaxWeightKg, Status = req.Status };
        db.StorageLocations.Add(loc);
        await db.SaveChangesAsync();
        return new StorageLocationDto(loc.Id, loc.LocationCode, loc.ZoneName, loc.Floor, loc.MaxWeightKg, loc.Status.ToString());
    }

    public async Task<List<TimeSlotDto>> GetTimeSlotsAsync()
    {
        var list = await db.TimeSlots.OrderBy(s => s.StartTime).ToListAsync();
        return list.Select(s => new TimeSlotDto(s.Id, s.SlotLabel, s.StartTime.ToString("HH:mm"), s.EndTime.ToString("HH:mm"), s.MaxCapacity, s.IsActive)).ToList();
    }

    public async Task<TimeSlotDto> CreateTimeSlotAsync(UpsertTimeSlotRequest req)
    {
        var start = TimeOnly.Parse(req.StartTime);
        var end = TimeOnly.Parse(req.EndTime);
        if (end <= start)
            throw new AppException("Giờ kết thúc phải lớn hơn giờ bắt đầu.", 400, "INVALID_TIME_RANGE");

        var slot = new TimeSlot { SlotLabel = req.SlotLabel.Trim(), StartTime = start, EndTime = end, MaxCapacity = Math.Max(1, req.MaxCapacity), IsActive = req.IsActive };
        db.TimeSlots.Add(slot);
        await db.SaveChangesAsync();
        return new TimeSlotDto(slot.Id, slot.SlotLabel, slot.StartTime.ToString("HH:mm"), slot.EndTime.ToString("HH:mm"), slot.MaxCapacity, slot.IsActive);
    }

    public async Task<List<UserDto>> GetUsersAsync()
    {
        var users = await db.Users.OrderBy(u => u.Role).ThenBy(u => u.Id).ToListAsync();
        return users.Select(AuthService.MapUser).ToList();
    }

    public async Task<UserDto> ToggleUserActiveAsync(long id)
    {
        var user = await db.Users.FindAsync(id)
            ?? throw new AppException("Không tìm thấy người dùng.", 404, "USER_NOT_FOUND");
        user.IsActive = !user.IsActive;
        user.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return AuthService.MapUser(user);
    }

    public async Task<List<OrderStatusLogDto>> GetAuditLogsAsync(int limit = 50)
    {
        var logs = await db.OrderStatusLogs
            .AsNoTracking()
            .Include(l => l.Order)
            .Include(l => l.ChangedByUser)
            .OrderByDescending(l => l.CreatedAt)
            .Take(Math.Clamp(limit, 1, 200))
            .ToListAsync();

        return logs.Select(l => new OrderStatusLogDto(
            l.Id, l.OrderId, l.Order?.OrderCode ?? "", l.ChangedByUser?.FullName ?? "Hệ thống",
            l.FromStatus?.ToString(), l.ToStatus.ToString(), l.Reason, l.CreatedAt
        )).ToList();
    }

    // --- V6: ADMIN CRUD NHÂN VIÊN & KHÁCH HÀNG ---
    public async Task<UserDto> CreateUserAsync(AdminUpsertUserRequest req)
    {
        var email = req.Email.Trim().ToLowerInvariant();
        var phone = req.Phone.Trim();
        if (await db.Users.AnyAsync(u => u.Email == email))
            throw new AppException("Email đã tồn tại trong hệ thống.", 409, "EMAIL_EXISTS");
        if (await db.Users.AnyAsync(u => u.Phone == phone))
            throw new AppException("Số điện thoại đã tồn tại trong hệ thống.", 409, "PHONE_EXISTS");

        var pwd = string.IsNullOrWhiteSpace(req.Password) ? "Demo@123" : req.Password.Trim();
        var user = new User
        {
            FullName = req.FullName.Trim(),
            Email = email,
            Phone = phone,
            BuildingBlock = req.BuildingBlock?.Trim(),
            ApartmentCode = req.ApartmentCode?.Trim(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(pwd),
            Role = req.Role,
            IsActive = req.IsActive
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();
        return AuthService.MapUser(user);
    }

    public async Task<UserDto> UpdateUserAsync(long id, AdminUpsertUserRequest req)
    {
        var user = await db.Users.FindAsync(id)
            ?? throw new AppException("Không tìm thấy người dùng.", 404, "USER_NOT_FOUND");

        var email = req.Email.Trim().ToLowerInvariant();
        var phone = req.Phone.Trim();
        if (await db.Users.AnyAsync(u => u.Id != id && u.Email == email))
            throw new AppException("Email đã được sử dụng bởi tài khoản khác.", 409, "EMAIL_EXISTS");
        if (await db.Users.AnyAsync(u => u.Id != id && u.Phone == phone))
            throw new AppException("Số điện thoại đã được sử dụng bởi tài khoản khác.", 409, "PHONE_EXISTS");

        user.FullName = req.FullName.Trim();
        user.Email = email;
        user.Phone = phone;
        user.BuildingBlock = req.BuildingBlock?.Trim();
        user.ApartmentCode = req.ApartmentCode?.Trim();
        user.Role = req.Role;
        user.IsActive = req.IsActive;
        if (!string.IsNullOrWhiteSpace(req.Password))
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password.Trim());
        user.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();
        return AuthService.MapUser(user);
    }

    public async Task DeleteUserAsync(long id)
    {
        var user = await db.Users.FindAsync(id)
            ?? throw new AppException("Không tìm thấy người dùng.", 404, "USER_NOT_FOUND");

        var hasOrders = await db.StorageOrders.AnyAsync(o =>
            o.CustomerId == id || o.AssignedStaffId == id || o.ReceivedByStaffId == id || o.ReleasedByStaffId == id);
        if (hasOrders)
            throw new AppException("Không thể xóa tài khoản đang gắn với đơn hàng. Hãy dùng chức năng Khóa tài khoản.", 409, "USER_HAS_ORDERS");

        db.Users.Remove(user);
        await db.SaveChangesAsync();
    }

    // --- V6: XẾP LOẠI NHÂN VIÊN THEO SỐ ĐƠN, TỶ LỆ HOÀN THÀNH, ĐÁNH GIÁ & PHẢN ÁNH ---
    public async Task<List<StaffRankingDto>> GetStaffRankingsAsync()
    {
        var staffs = await db.Users
            .AsNoTracking()
            .Where(u => u.Role == UserRole.STAFF)
            .OrderBy(u => u.Id)
            .ToListAsync();

        var orders = await db.StorageOrders
            .AsNoTracking()
            .Where(o => o.AssignedStaffId != null)
            .ToListAsync();

        var reviews = await db.StaffReviews.AsNoTracking().ToListAsync();

        return staffs.Select(s =>
        {
            var myOrders = orders.Where(o => o.AssignedStaffId == s.Id).ToList();
            var total = myOrders.Count;
            var completed = myOrders.Count(o => o.Status == OrderStatus.COMPLETED);
            var rate = total == 0 ? 0 : Math.Round(completed * 100.0 / total, 1);

            var myReviews = reviews.Where(r => r.StaffId == s.Id).ToList();
            var avgRating = myReviews.Count == 0 ? 5.0 : Math.Round(myReviews.Average(r => r.Rating), 2);
            var complaints = myReviews.Count(r => r.FeedbackType == FeedbackType.COMPLAINT);

            string tier;
            if (rate >= 80 && avgRating >= 4.5 && complaints == 0) tier = "S";
            else if (rate >= 60 && avgRating >= 4.0) tier = "A";
            else if (rate >= 40 && complaints <= 1) tier = "B";
            else tier = "C";

            return new StaffRankingDto(
                s.Id, s.FullName, s.Email, s.Phone,
                total, completed, rate, avgRating, myReviews.Count, complaints, tier
            );
        })
        .OrderByDescending(x => x.CompletionRate)
        .ThenByDescending(x => x.AverageRating)
        .ThenByDescending(x => x.CompletedOrders)
        .ToList();
    }

    // --- V6: QUẢN LÝ ĐÁNH GIÁ & PHẢN ÁNH TỪ KHÁCH HÀNG ---
    public async Task<List<StaffReviewDto>> GetAllReviewsAsync(FeedbackType? type = null)
    {
        var q = db.StaffReviews
            .AsNoTracking()
            .Include(r => r.Order)
            .Include(r => r.Customer)
            .Include(r => r.Staff)
            .AsQueryable();

        if (type.HasValue)
            q = q.Where(r => r.FeedbackType == type.Value);

        var list = await q.OrderBy(r => r.IsResolved).ThenByDescending(r => r.CreatedAt).ToListAsync();

        return list.Select(r => new StaffReviewDto(
            r.Id, r.OrderId, r.Order.OrderCode,
            r.CustomerId, r.Customer.FullName, r.Customer.Phone,
            r.StaffId, r.Staff.FullName,
            r.Rating, r.FeedbackType.ToString(), r.Comment,
            r.AdminReply, r.IsResolved, r.CreatedAt
        )).ToList();
    }

    public async Task<StaffReviewDto> ReplyReviewAsync(long reviewId, ReplyReviewRequest req)
    {
        var review = await db.StaffReviews
            .Include(r => r.Order)
            .Include(r => r.Customer)
            .Include(r => r.Staff)
            .FirstOrDefaultAsync(r => r.Id == reviewId)
            ?? throw new AppException("Không tìm thấy đánh giá/phản ánh.", 404, "REVIEW_NOT_FOUND");

        review.AdminReply = req.AdminReply.Trim();
        review.IsResolved = req.IsResolved;
        await db.SaveChangesAsync();

        return new StaffReviewDto(
            review.Id, review.OrderId, review.Order.OrderCode,
            review.CustomerId, review.Customer.FullName, review.Customer.Phone,
            review.StaffId, review.Staff.FullName,
            review.Rating, review.FeedbackType.ToString(), review.Comment,
            review.AdminReply, review.IsResolved, review.CreatedAt
        );
    }
}
