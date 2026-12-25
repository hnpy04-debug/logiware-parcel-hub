using Warehouse.Api.Application.Common;
using Warehouse.Api.Application.DTOs;
using Warehouse.Api.Domain.Entities;
using Warehouse.Api.Domain.Enums;

namespace Warehouse.Api.Application.Services;

public interface IPricingEngine
{
    FeeBreakdownDto CalculateFee(StorageOrder order, DateTime asOfUtc, decimal extraFee = 0m);
}

public class PricingEngine : IPricingEngine
{
    public const decimal StandardDoorDeliveryFee = 10000m;

    public FeeBreakdownDto CalculateFee(StorageOrder order, DateTime asOfUtc, decimal extraFee = 0m)
    {
        decimal doorFee = order.DeliveryMode == DeliveryMode.HOME_DELIVERY ? order.DoorDeliveryFee : 0m;
        decimal safeExtraFee = extraFee < 0m ? 0m : extraFee;
        decimal codReimbursement = order.IsCod && order.CodPaidByHub ? order.CodAmount : 0m;

        if (order.ActualCheckInAt is null || order.Items.Count == 0)
        {
            var preBase = order.Items.Sum(i => i.Quantity * i.SnapshotBaseFee);
            return new FeeBreakdownDto(0, 0, preBase, 0m, 0m, doorFee, safeExtraFee, codReimbursement,
                preBase + doorFee + safeExtraFee + codReimbursement);
        }

        var checkInUtc = DateTime.SpecifyKind(order.ActualCheckInAt.Value, DateTimeKind.Utc);
        var effectiveEndUtc = order.ActualCheckOutAt.HasValue
            ? DateTime.SpecifyKind(order.ActualCheckOutAt.Value, DateTimeKind.Utc)
            : DateTime.SpecifyKind(asOfUtc, DateTimeKind.Utc);

        var elapsedSpan = effectiveEndUtc > checkInUtc ? effectiveEndUtc - checkInUtc : TimeSpan.Zero;
        decimal elapsedMinutes = (decimal)elapsedSpan.Ticks / TimeSpan.TicksPerMinute;

        var checkoutLocalDate = TimeZoneHelper.ToVietnamDate(effectiveEndUtc);
        int overdueDays = Math.Max(0, checkoutLocalDate.DayNumber - order.ExpectedPickupDate.DayNumber);

        decimal totalBaseFee = 0m;
        decimal totalStorageFee = 0m;
        decimal totalLateFee = 0m;
        int maxBilledDays = 0;

        foreach (var item in order.Items)
        {
            decimal itemBaseFee = item.Quantity * item.SnapshotBaseFee;
            decimal graceMinutes = item.SnapshotGraceHours * 60m;

            int itemBilledDays;
            if (elapsedMinutes <= graceMinutes)
            {
                itemBilledDays = item.SnapshotBaseFee > 0m ? 0 : 1;
            }
            else
            {
                decimal billableMinutes = elapsedMinutes - graceMinutes;
                itemBilledDays = (int)Math.Ceiling(billableMinutes / 1440m);
                if (itemBilledDays < 1) itemBilledDays = 1;
            }

            if (itemBilledDays > maxBilledDays) maxBilledDays = itemBilledDays;

            totalBaseFee += itemBaseFee;
            totalStorageFee += item.Quantity * item.SnapshotDailyRate * itemBilledDays;
            totalLateFee += item.Quantity * item.SnapshotLateFeeRate * overdueDays;
        }

        decimal totalAmount = totalBaseFee + totalStorageFee + totalLateFee + doorFee + safeExtraFee + codReimbursement;

        return new FeeBreakdownDto(
            BilledDays: maxBilledDays,
            OverdueDays: overdueDays,
            BaseFee: totalBaseFee,
            StorageFee: totalStorageFee,
            LateFee: totalLateFee,
            DoorDeliveryFee: doorFee,
            ExtraFee: safeExtraFee,
            CodReimbursement: codReimbursement,
            TotalAmount: totalAmount
        );
    }
}
