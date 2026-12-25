using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Application.Common;
using Warehouse.Api.Domain.Entities;
using Warehouse.Api.Domain.Enums;

namespace Warehouse.Api.Infrastructure.Persistence;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db)
    {
        if (await db.Users.AnyAsync()) return;

        var defaultHash = BCrypt.Net.BCrypt.HashPassword("Demo@123");

        var admin = new User
        {
            FullName = "Trần Minh Đức",
            Email = "admin@logiware.demo",
            Phone = "0900000001",
            PasswordHash = defaultHash,
            Role = UserRole.ADMIN
        };
        var staff1 = new User
        {
            FullName = "Lê Thị Mai",
            Email = "staff1@logiware.demo",
            Phone = "0900000002",
            PasswordHash = defaultHash,
            Role = UserRole.STAFF
        };
        var staff2 = new User
        {
            FullName = "Phạm Quốc Bảo",
            Email = "staff2@logiware.demo",
            Phone = "0900000012",
            PasswordHash = defaultHash,
            Role = UserRole.STAFF
        };
        var staff3 = new User
        {
            FullName = "Nguyễn Minh Tuấn",
            Email = "staff3@logiware.demo",
            Phone = "0900000022",
            PasswordHash = defaultHash,
            Role = UserRole.STAFF
        };
        var customer1 = new User
        {
            FullName = "Nguyễn Văn Khách",
            Email = "customer@logiware.demo",
            Phone = "0900000003",
            BuildingBlock = "S1.02",
            ApartmentCode = "1205",
            PasswordHash = defaultHash,
            Role = UserRole.CUSTOMER
        };
        var customer2 = new User
        {
            FullName = "Lê Hoàng Nam",
            Email = "nam.le@logiware.demo",
            Phone = "0900000004",
            BuildingBlock = "S1.01",
            ApartmentCode = "0802",
            PasswordHash = defaultHash,
            Role = UserRole.CUSTOMER
        };
        var customer3 = new User
        {
            FullName = "Trần Thị Thu",
            Email = "thu.tran@logiware.demo",
            Phone = "0900000005",
            BuildingBlock = "S2.03",
            ApartmentCode = "1508",
            PasswordHash = defaultHash,
            Role = UserRole.CUSTOMER
        };
        var customer4 = new User
        {
            FullName = "Phạm Văn Minh",
            Email = "minh.pham@logiware.demo",
            Phone = "0900000006",
            BuildingBlock = "S2.01",
            ApartmentCode = "0409",
            PasswordHash = defaultHash,
            Role = UserRole.CUSTOMER
        };

        db.Users.AddRange(admin, staff1, staff2, staff3, customer1, customer2, customer3, customer4);

        var smallRule = new PricingRule { RuleName = "Kiện nhỏ (Shopee/Tiki < 5kg)", SizeTier = SizeTier.SMALL, BaseHandlingFee = 5000m, DailyRate = 10000m, LateFeePerDay = 15000m, FreeGraceHours = 12 };
        var mediumRule = new PricingRule { RuleName = "Kiện vừa (Thùng 5 - 15kg)", SizeTier = SizeTier.MEDIUM, BaseHandlingFee = 8000m, DailyRate = 20000m, LateFeePerDay = 30000m, FreeGraceHours = 12 };
        var largeRule = new PricingRule { RuleName = "Kiện lớn / Cồng kềnh (> 15kg)", SizeTier = SizeTier.LARGE, BaseHandlingFee = 15000m, DailyRate = 35000m, LateFeePerDay = 50000m, FreeGraceHours = 12 };
        var oversizeRule = new PricingRule { RuleName = "Tủ mát / Hàng dễ vỡ", SizeTier = SizeTier.OVERSIZE, BaseHandlingFee = 12000m, DailyRate = 25000m, LateFeePerDay = 40000m, FreeGraceHours = 8 };
        db.PricingRules.AddRange(smallRule, mediumRule, largeRule, oversizeRule);

        var slot1 = new TimeSlot { SlotLabel = "17:00 - 17:30 (Tan làm 1)", StartTime = new TimeOnly(17, 0), EndTime = new TimeOnly(17, 30), MaxCapacity = 5 };
        var slot2 = new TimeSlot { SlotLabel = "17:30 - 18:00 (Cao điểm)", StartTime = new TimeOnly(17, 30), EndTime = new TimeOnly(18, 0), MaxCapacity = 5 };
        var slot3 = new TimeSlot { SlotLabel = "18:00 - 19:00 (Tan làm 2)", StartTime = new TimeOnly(18, 0), EndTime = new TimeOnly(19, 0), MaxCapacity = 8 };
        var slot4 = new TimeSlot { SlotLabel = "19:00 - 20:30 (Buổi tối)", StartTime = new TimeOnly(19, 0), EndTime = new TimeOnly(20, 30), MaxCapacity = 10 };
        var slot5 = new TimeSlot { SlotLabel = "09:00 - 11:30 (Giờ hành chính)", StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(11, 30), MaxCapacity = 6 };
        db.TimeSlots.AddRange(slot1, slot2, slot3, slot4, slot5);

        var locations = new List<StorageLocation>
        {
            new() { LocationCode = "A01-T1", ZoneName = "Khu A (Tiêu chuẩn)", Floor = "Tầng 1", MaxWeightKg = 20, Status = LocationStatus.OCCUPIED },
            new() { LocationCode = "A01-T2", ZoneName = "Khu A (Tiêu chuẩn)", Floor = "Tầng 2", MaxWeightKg = 20, Status = LocationStatus.AVAILABLE },
            new() { LocationCode = "A02-T1", ZoneName = "Khu A (Tiêu chuẩn)", Floor = "Tầng 1", MaxWeightKg = 20, Status = LocationStatus.AVAILABLE },
            new() { LocationCode = "A02-T2", ZoneName = "Khu A (Tiêu chuẩn)", Floor = "Tầng 2", MaxWeightKg = 20, Status = LocationStatus.AVAILABLE },
            new() { LocationCode = "B01-T1", ZoneName = "Khu B (Hàng dễ vỡ)", Floor = "Tầng 1", MaxWeightKg = 15, Status = LocationStatus.OCCUPIED },
            new() { LocationCode = "B02-T2", ZoneName = "Khu B (Hàng dễ vỡ)", Floor = "Tầng 2", MaxWeightKg = 15, Status = LocationStatus.AVAILABLE },
            new() { LocationCode = "C01-T1", ZoneName = "Khu C (Quá khổ)", Floor = "Tầng 1", MaxWeightKg = 60, Status = LocationStatus.OCCUPIED },
            new() { LocationCode = "C02-T1", ZoneName = "Khu C (Quá khổ)", Floor = "Tầng 3", MaxWeightKg = 60, Status = LocationStatus.AVAILABLE }
        };
        db.StorageLocations.AddRange(locations);
        await db.SaveChangesAsync();

        var todayVn = TimeZoneHelper.TodayVietnam();
        var nowUtc = DateTime.UtcNow;

        // Đơn 1: Giao cho Staff 1 phụ trách — đang lưu kho (cư dân có thể bấm "Lấy hàng tại nhà" hoặc "Hẹn 17h")
        var order1 = new StorageOrder
        {
            OrderCode = "WH-20261222-001",
            TrackingCode = "SPXVN0688991122",
            CarrierName = "SPX Express",
            CustomerId = customer1.Id,
            AssignedStaffId = staff1.Id,
            ReceivedByStaffId = staff1.Id,
            RecipientPhone = customer1.Phone,
            RecipientName = customer1.FullName,
            ApartmentCode = "S1.02-1205",
            ShipperPhone = "0988111222",
            PickupPin = "482910",
            DeliveryMode = DeliveryMode.COUNTER_PICKUP,
            Status = OrderStatus.STORED,
            ExpectedPickupDate = todayVn,
            ActualCheckInAt = nowUtc.AddHours(-3),
            CustomerNote = "Tan làm 17h30 mình ghé hoặc bấm giao lên tận phòng",
            StaffNote = "Lê Thị Mai đã nhận từ shipper SPX, kiểm tra nguyên vẹn",
            Items = new List<StorageItem>
            {
                new()
                {
                    PricingRuleId = smallRule.Id,
                    LocationId = locations[0].Id,
                    ItemCode = "PKG-100001",
                    ItemName = "Đơn Shopee — Tai nghe & cáp sạc",
                    Quantity = 1,
                    WeightKg = 1.2m,
                    ConditionOnReceive = "Nguyên seal",
                    SnapshotBaseFee = smallRule.BaseHandlingFee,
                    SnapshotDailyRate = smallRule.DailyRate,
                    SnapshotLateFeeRate = smallRule.LateFeePerDay,
                    SnapshotGraceHours = smallRule.FreeGraceHours
                }
            }
        };

        // Đơn 2: Giao cho Staff 2 phụ trách — khách đã bấm "Lấy hàng tại nhà" (DELIVERY_REQUESTED)
        var order2 = new StorageOrder
        {
            OrderCode = "WH-20261222-002",
            TrackingCode = "GHN88231109",
            CarrierName = "GHN",
            CustomerId = customer2.Id,
            AssignedStaffId = staff2.Id,
            ReceivedByStaffId = staff2.Id,
            RecipientPhone = customer2.Phone,
            RecipientName = customer2.FullName,
            ApartmentCode = "S1.01-0802",
            ShipperPhone = "0977222333",
            PickupPin = "739201",
            DeliveryMode = DeliveryMode.HOME_DELIVERY,
            DeliveryAddress = "Tòa S1.01 - Căn hộ 0802 (Giao tận cửa)",
            DeliveryTimeWindow = "17:30 - 18:00 hôm nay",
            DoorDeliveryFee = 10000m,
            IsCod = true,
            CodAmount = 185000m,
            CodPaidByHub = true,
            Status = OrderStatus.DELIVERY_REQUESTED,
            ExpectedPickupDate = todayVn,
            ActualCheckInAt = nowUtc.AddHours(-4),
            CustomerNote = "Em bận trông con, nhờ nhân viên mang lên tận cửa phòng 0802 giúp ạ",
            StaffNote = "Phạm Quốc Bảo đã ứng COD 185k và xếp tủ mát B01-T1",
            Items = new List<StorageItem>
            {
                new()
                {
                    PricingRuleId = oversizeRule.Id,
                    LocationId = locations[4].Id,
                    ItemCode = "PKG-100002",
                    ItemName = "Thùng sữa tươi & đồ lạnh dễ vỡ",
                    Quantity = 1,
                    WeightKg = 6.5m,
                    ConditionOnReceive = "Cần giữ mát",
                    SnapshotBaseFee = oversizeRule.BaseHandlingFee,
                    SnapshotDailyRate = oversizeRule.DailyRate,
                    SnapshotLateFeeRate = oversizeRule.LateFeePerDay,
                    SnapshotGraceHours = oversizeRule.FreeGraceHours
                }
            }
        };

        // Đơn 3: Cư dân gửi online chờ shipper mang tới kho — tự động phân cho Staff 3
        var order3 = new StorageOrder
        {
            OrderCode = "WH-20261222-003",
            TrackingCode = "GHTK99102938",
            CarrierName = "GHTK",
            CustomerId = customer1.Id,
            AssignedStaffId = staff3.Id,
            RecipientPhone = customer1.Phone,
            RecipientName = customer1.FullName,
            ApartmentCode = "S1.02-1205",
            PickupPin = "519044",
            IsCod = true,
            CodAmount = 120000m,
            Status = OrderStatus.PENDING_DROP_OFF,
            ExpectedPickupDate = todayVn,
            CustomerNote = "Đã đặt gửi online, shipper GHTK sẽ đem qua kho khoảng 14h",
            Items = new List<StorageItem>
            {
                new()
                {
                    PricingRuleId = smallRule.Id,
                    ItemCode = "PKG-100003",
                    ItemName = "Kiện áo khoác GHTK (nhờ kho nhận hộ)",
                    Quantity = 1,
                    WeightKg = 0.8m,
                    SnapshotBaseFee = smallRule.BaseHandlingFee,
                    SnapshotDailyRate = smallRule.DailyRate,
                    SnapshotLateFeeRate = smallRule.LateFeePerDay,
                    SnapshotGraceHours = smallRule.FreeGraceHours
                }
            }
        };

        // Đơn 4: Quá hạn 2 ngày — Staff 1 phụ trách
        var order4 = new StorageOrder
        {
            OrderCode = "WH-20261219-004",
            TrackingCode = "JNT77441100",
            CarrierName = "J&T Express",
            CustomerId = customer4.Id,
            AssignedStaffId = staff1.Id,
            ReceivedByStaffId = staff1.Id,
            RecipientPhone = customer4.Phone,
            RecipientName = customer4.FullName,
            ApartmentCode = "S2.01-0409",
            PickupPin = "904128",
            Status = OrderStatus.OVERDUE,
            ExpectedPickupDate = todayVn.AddDays(-2),
            ActualCheckInAt = nowUtc.AddDays(-3),
            CustomerNote = "Đi công tác đột xuất",
            StaffNote = "Đã gọi nhắc lịch lấy hàng",
            Items = new List<StorageItem>
            {
                new()
                {
                    PricingRuleId = largeRule.Id,
                    LocationId = locations[6].Id,
                    ItemCode = "PKG-100004",
                    ItemName = "Thùng nồi chiên không dầu",
                    Quantity = 1,
                    WeightKg = 16.5m,
                    ConditionOnReceive = "Nguyên thùng carton",
                    SnapshotBaseFee = largeRule.BaseHandlingFee,
                    SnapshotDailyRate = largeRule.DailyRate,
                    SnapshotLateFeeRate = largeRule.LateFeePerDay,
                    SnapshotGraceHours = largeRule.FreeGraceHours
                }
            }
        };

        // Đơn 5: Đã hoàn tất giao tận cửa (để có sổ Xuất kho + Báo cáo thu nhập)
        var order5 = new StorageOrder
        {
            OrderCode = "WH-20261221-005",
            TrackingCode = "SPXVN0555112233",
            CarrierName = "SPX Express",
            CustomerId = customer3.Id,
            AssignedStaffId = staff2.Id,
            ReceivedByStaffId = staff2.Id,
            ReleasedByStaffId = staff2.Id,
            RecipientPhone = customer3.Phone,
            RecipientName = customer3.FullName,
            ApartmentCode = "S2.03-1508",
            PickupPin = "112233",
            DeliveryMode = DeliveryMode.HOME_DELIVERY,
            DeliveryAddress = "Tòa S2.03 - Căn hộ 1508",
            DoorDeliveryFee = 10000m,
            Status = OrderStatus.COMPLETED,
            ExpectedPickupDate = todayVn.AddDays(-1),
            ActualCheckInAt = nowUtc.AddDays(-1).AddHours(-6),
            ActualCheckOutAt = nowUtc.AddHours(-2),
            Items = new List<StorageItem>
            {
                new()
                {
                    PricingRuleId = mediumRule.Id,
                    ItemCode = "PKG-100005",
                    ItemName = "Thùng đồ gia dụng bếp",
                    Quantity = 2,
                    WeightKg = 12.0m,
                    ConditionOnReceive = "Nguyên vẹn",
                    SnapshotBaseFee = mediumRule.BaseHandlingFee,
                    SnapshotDailyRate = mediumRule.DailyRate,
                    SnapshotLateFeeRate = mediumRule.LateFeePerDay,
                    SnapshotGraceHours = mediumRule.FreeGraceHours
                }
            }
        };

        db.StorageOrders.AddRange(order1, order2, order3, order4, order5);
        await db.SaveChangesAsync();

        // Appointments
        db.Appointments.Add(new Appointment
        {
            OrderId = order3.Id,
            CustomerId = customer1.Id,
            SlotId = slot1.Id,
            AppointmentType = AppointmentType.DROP_OFF,
            AppointmentDate = todayVn,
            Status = AppointmentStatus.PENDING,
            Note = "Shipper GHTK giao đến kho"
        });

        // Invoices (cho báo cáo thu nhập 7 ngày)
        db.Invoices.AddRange(
            new Invoice
            {
                InvoiceCode = "INV-20261222-001",
                OrderId = order5.Id,
                ConfirmedByStaffId = staff2.Id,
                BilledDays = 1,
                OverdueDays = 0,
                BaseFee = 16000m,
                StorageFee = 40000m,
                DoorDeliveryFee = 10000m,
                LateFee = 0m,
                TotalAmount = 66000m,
                PaymentMethod = PaymentMethod.QR_CODE,
                PaymentStatus = PaymentStatus.PAID,
                PaidAt = nowUtc.AddHours(-2),
                CreatedAt = nowUtc.AddHours(-2)
            },
            new Invoice
            {
                InvoiceCode = "INV-20261221-002",
                OrderId = order5.Id,
                ConfirmedByStaffId = staff1.Id,
                BilledDays = 2,
                OverdueDays = 1,
                BaseFee = 15000m,
                StorageFee = 70000m,
                DoorDeliveryFee = 10000m,
                LateFee = 30000m,
                TotalAmount = 125000m,
                PaymentMethod = PaymentMethod.BANK_TRANSFER,
                PaymentStatus = PaymentStatus.PAID,
                PaidAt = nowUtc.AddDays(-1),
                CreatedAt = nowUtc.AddDays(-1)
            },
            new Invoice
            {
                InvoiceCode = "INV-20261220-003",
                OrderId = order5.Id,
                ConfirmedByStaffId = staff3.Id,
                BilledDays = 1,
                OverdueDays = 0,
                BaseFee = 20000m,
                StorageFee = 55000m,
                DoorDeliveryFee = 0m,
                LateFee = 15000m,
                TotalAmount = 90000m,
                PaymentMethod = PaymentMethod.CASH,
                PaymentStatus = PaymentStatus.PAID,
                PaidAt = nowUtc.AddDays(-2),
                CreatedAt = nowUtc.AddDays(-2)
            }
        );

        // Urgent Requests chờ Admin duyệt
        db.UrgentRequests.AddRange(
            new UrgentRequest
            {
                OrderId = order2.Id,
                RequestedByUserId = customer2.Id,
                RequestType = "URGENT_DELIVERY",
                Reason = "Kiện có sữa tươi lạnh, nhờ Admin duyệt cho nhân viên ưu tiên giao lên phòng 0802 ngay trong 15 phút!",
                Status = UrgentRequestStatus.PENDING,
                CreatedAt = nowUtc.AddMinutes(-25)
            },
            new UrgentRequest
            {
                OrderId = order4.Id,
                RequestedByUserId = staff1.Id,
                RequestType = "LATE_FEE_WAIVER",
                Reason = "Cư dân báo đi công tác đột xuất và đã cam kết tối nay lấy hàng, xin Admin duyệt giảm 1 ngày phí phạt.",
                Status = UrgentRequestStatus.PENDING,
                CreatedAt = nowUtc.AddHours(-1)
            }
        );

        // Warehouse Movements (Ghi nhận đầy đủ mọi đơn VÀO và RA)
        db.WarehouseMovements.AddRange(
            new WarehouseMovement { OrderId = order1.Id, MovementType = MovementType.INBOUND, HandledByStaffId = staff1.Id, LocationCode = "A01-T1", TrackingCode = order1.TrackingCode, Quantity = 1, Note = "Nhập kho từ shipper SPX Express", CreatedAt = nowUtc.AddHours(-3) },
            new WarehouseMovement { OrderId = order2.Id, MovementType = MovementType.INBOUND, HandledByStaffId = staff2.Id, LocationCode = "B01-T1", TrackingCode = order2.TrackingCode, Quantity = 1, Note = "Nhập kho hàng lạnh từ GHN (ứng COD 185k)", CreatedAt = nowUtc.AddHours(-4) },
            new WarehouseMovement { OrderId = order4.Id, MovementType = MovementType.INBOUND, HandledByStaffId = staff1.Id, LocationCode = "C01-T1", TrackingCode = order4.TrackingCode, Quantity = 1, Note = "Nhập kho kiện lớn từ J&T", CreatedAt = nowUtc.AddDays(-3) },
            new WarehouseMovement { OrderId = order5.Id, MovementType = MovementType.INBOUND, HandledByStaffId = staff2.Id, LocationCode = "A02-T1", TrackingCode = order5.TrackingCode, Quantity = 2, Note = "Nhập kho từ shipper SPX", CreatedAt = nowUtc.AddDays(-1).AddHours(-6) },
            new WarehouseMovement { OrderId = order5.Id, MovementType = MovementType.OUTBOUND_HOME_DELIVERY, HandledByStaffId = staff2.Id, LocationCode = "A02-T1", TrackingCode = order5.TrackingCode, Quantity = 2, Note = "Xuất kho giao tận cửa căn hộ S2.03-1508 (Xác thực PIN)", CreatedAt = nowUtc.AddHours(-2) }
        );

        // Audit Logs
        db.OrderStatusLogs.AddRange(
            new OrderStatusLog { OrderId = order1.Id, ChangedBy = staff1.Id, FromStatus = null, ToStatus = OrderStatus.STORED, Reason = "Lê Thị Mai nhận đơn từ shipper SPX, xếp kệ A01-T1" },
            new OrderStatusLog { OrderId = order2.Id, ChangedBy = customer2.Id, FromStatus = OrderStatus.STORED, ToStatus = OrderStatus.DELIVERY_REQUESTED, Reason = "Cư dân bấm Lấy hàng tại nhà (S1.01-0802) kèm yêu cầu xử lý khẩn" },
            new OrderStatusLog { OrderId = order3.Id, ChangedBy = customer1.Id, FromStatus = null, ToStatus = OrderStatus.PENDING_DROP_OFF, Reason = "Cư dân gửi online chờ shipper GHTK — phân phối tự động cho Nguyễn Minh Tuấn" },
            new OrderStatusLog { OrderId = order4.Id, ChangedBy = admin.Id, FromStatus = OrderStatus.STORED, ToStatus = OrderStatus.OVERDUE, Reason = "Background Worker chuyển quá hạn" },
            new OrderStatusLog { OrderId = order5.Id, ChangedBy = staff2.Id, FromStatus = OrderStatus.OUT_FOR_DELIVERY, ToStatus = OrderStatus.COMPLETED, Reason = "Phạm Quốc Bảo giao tận cửa & thu QR thành công" }
        );

        // Sample Reviews & Complaints (V6)
        db.StaffReviews.AddRange(
            new StaffReview
            {
                OrderId = order5.Id,
                CustomerId = customer3.Id,
                StaffId = staff2.Id,
                Rating = 5,
                FeedbackType = FeedbackType.RATING,
                Comment = "Nhân viên giao tận cửa rất nhanh, gọi trước lịch sự và đóng gói nguyên vẹn!",
                IsResolved = true,
                CreatedAt = nowUtc.AddHours(-1)
            },
            new StaffReview
            {
                OrderId = order1.Id,
                CustomerId = customer1.Id,
                StaffId = staff1.Id,
                Rating = 3,
                FeedbackType = FeedbackType.COMPLAINT,
                Comment = "Hàng đến kho khá lâu mới thấy cập nhật vị trí kệ trên hệ thống.",
                IsResolved = false,
                CreatedAt = nowUtc.AddMinutes(-40)
            }
        );

        await db.SaveChangesAsync();
    }
}
