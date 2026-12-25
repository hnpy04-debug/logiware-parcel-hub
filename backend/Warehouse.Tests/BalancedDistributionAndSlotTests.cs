using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Application.Common;
using Warehouse.Api.Application.Services;
using Warehouse.Api.Domain.Entities;
using Warehouse.Api.Domain.Enums;
using Warehouse.Api.Infrastructure.Persistence;
using Xunit;

namespace Warehouse.Tests;

public class BalancedDistributionAndSlotTests
{
    [Fact]
    public async Task PickBalancedStaff_ShouldDistributeOrdersEvenlyToLeastLoadedStaff()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"DistTest_{Guid.NewGuid()}")
            .Options;

        await using var db = new AppDbContext(options);
        var s1 = new User { FullName = "Staff 1", Phone = "0901", PasswordHash = "x", Role = UserRole.STAFF, IsActive = true };
        var s2 = new User { FullName = "Staff 2", Phone = "0902", PasswordHash = "x", Role = UserRole.STAFF, IsActive = true };
        db.Users.AddRange(s1, s2);
        await db.SaveChangesAsync();

        // s1 đang giữ 2 đơn active, s2 giữ 0 đơn -> phải chọn s2
        db.StorageOrders.AddRange(
            new StorageOrder { OrderCode = "O1", AssignedStaffId = s1.Id, RecipientPhone = "091", ApartmentCode = "A1", PickupPin = "111111", Status = OrderStatus.STORED },
            new StorageOrder { OrderCode = "O2", AssignedStaffId = s1.Id, RecipientPhone = "092", ApartmentCode = "A2", PickupPin = "222222", Status = OrderStatus.PENDING_DROP_OFF }
        );
        await db.SaveChangesAsync();

        var service = new OrderService(db, new PricingEngine());
        var picked = await service.PickBalancedStaffIdAsync();

        Assert.Equal(s2.Id, picked);
    }

    [Fact]
    public async Task EnsureSlotCapacity_WhenFull_ShouldThrow409Conflict()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"SlotTest_{Guid.NewGuid()}")
            .Options;

        await using var db = new AppDbContext(options);
        var slot = new TimeSlot { SlotLabel = "17:30 - 18:00", StartTime = new TimeOnly(17, 30), EndTime = new TimeOnly(18, 0), MaxCapacity = 2, IsActive = true };
        db.TimeSlots.Add(slot);
        await db.SaveChangesAsync();

        var date = new DateOnly(2026, 12, 22);
        db.Appointments.AddRange(
            new Appointment { OrderId = 1, CustomerId = 1, SlotId = slot.Id, AppointmentType = AppointmentType.PICK_UP, AppointmentDate = date, Status = AppointmentStatus.CONFIRMED },
            new Appointment { OrderId = 2, CustomerId = 2, SlotId = slot.Id, AppointmentType = AppointmentType.PICK_UP, AppointmentDate = date, Status = AppointmentStatus.PENDING }
        );
        await db.SaveChangesAsync();

        var service = new OrderService(db, new PricingEngine());
        var ex = await Assert.ThrowsAsync<AppException>(() => service.EnsureSlotCapacityWithLockAsync(slot.Id, date));

        Assert.Equal(409, ex.StatusCode);
    }
}
