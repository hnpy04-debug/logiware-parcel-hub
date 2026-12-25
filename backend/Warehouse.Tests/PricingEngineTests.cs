using Warehouse.Api.Application.Services;
using Warehouse.Api.Domain.Entities;
using Warehouse.Api.Domain.Enums;
using Xunit;

namespace Warehouse.Tests;

public class PricingEngineTests
{
    private readonly PricingEngine _engine = new();

    [Fact]
    public void SameDayPickup_WithHomeDelivery_ShouldIncludeDoorDeliveryFee()
    {
        var checkInUtc = new DateTime(2026, 12, 22, 2, 0, 0, DateTimeKind.Utc);
        var checkOutUtc = new DateTime(2026, 12, 22, 10, 30, 0, DateTimeKind.Utc);

        var order = new StorageOrder
        {
            Status = OrderStatus.OUT_FOR_DELIVERY,
            DeliveryMode = DeliveryMode.HOME_DELIVERY,
            DoorDeliveryFee = 10000m,
            ExpectedPickupDate = new DateOnly(2026, 12, 22),
            ActualCheckInAt = checkInUtc,
            Items = new List<StorageItem>
            {
                new()
                {
                    Quantity = 1,
                    SnapshotBaseFee = 5000m,
                    SnapshotDailyRate = 10000m,
                    SnapshotLateFeeRate = 15000m,
                    SnapshotGraceHours = 12
                }
            }
        };

        var result = _engine.CalculateFee(order, checkOutUtc);

        Assert.Equal(0, result.BilledDays);
        Assert.Equal(5000m, result.BaseFee);
        Assert.Equal(10000m, result.DoorDeliveryFee);
        Assert.Equal(15000m, result.TotalAmount);
    }

    [Fact]
    public void OvernightPickup_WithCodAndOverdue_ShouldCalculateAllFeesAccurately()
    {
        var checkInUtc = new DateTime(2026, 12, 20, 2, 0, 0, DateTimeKind.Utc);
        var checkOutUtc = new DateTime(2026, 12, 22, 11, 0, 0, DateTimeKind.Utc);

        var order = new StorageOrder
        {
            Status = OrderStatus.OVERDUE,
            ExpectedPickupDate = new DateOnly(2026, 12, 20),
            ActualCheckInAt = checkInUtc,
            IsCod = true,
            CodAmount = 185000m,
            CodPaidByHub = true,
            Items = new List<StorageItem>
            {
                new()
                {
                    Quantity = 2,
                    SnapshotBaseFee = 5000m,
                    SnapshotDailyRate = 10000m,
                    SnapshotLateFeeRate = 15000m,
                    SnapshotGraceHours = 12
                }
            }
        };

        var result = _engine.CalculateFee(order, checkOutUtc, extraFee: 5000m);

        Assert.Equal(2, result.BilledDays);
        Assert.Equal(2, result.OverdueDays);
        Assert.Equal(300000m, result.TotalAmount);
    }
}
