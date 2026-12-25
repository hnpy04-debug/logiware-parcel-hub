using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Application.Common;
using Warehouse.Api.Domain.Entities;
using Warehouse.Api.Domain.Enums;
using Warehouse.Api.Infrastructure.Persistence;

namespace Warehouse.Api.BackgroundJobs;

public class OverdueOrderWorker(
    IServiceScopeFactory scopeFactory,
    ILogger<OverdueOrderWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("OverdueOrderWorker started.");
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await MarkOverdueOrdersAsync(stoppingToken);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Error while scanning overdue orders.");
            }
            await Task.Delay(TimeSpan.FromMinutes(15), stoppingToken);
        }
    }

    public async Task<int> MarkOverdueOrdersAsync(CancellationToken ct = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var todayVn = TimeZoneHelper.TodayVietnam();
        var overdueOrders = await db.StorageOrders
            .Where(o => o.Status == OrderStatus.STORED && o.ExpectedPickupDate < todayVn)
            .ToListAsync(ct);

        if (overdueOrders.Count == 0) return 0;

        var adminId = await db.Users.Where(u => u.Role == UserRole.ADMIN).Select(u => u.Id).FirstOrDefaultAsync(ct);
        foreach (var order in overdueOrders)
        {
            order.Status = OrderStatus.OVERDUE;
            order.UpdatedAt = DateTime.UtcNow;
            if (adminId > 0)
            {
                db.OrderStatusLogs.Add(new OrderStatusLog
                {
                    OrderId = order.Id,
                    ChangedBy = adminId,
                    FromStatus = OrderStatus.STORED,
                    ToStatus = OrderStatus.OVERDUE,
                    Reason = $"Tự động đánh dấu quá hạn (hạn dự kiến: {order.ExpectedPickupDate:dd/MM/yyyy})"
                });
            }
        }
        await db.SaveChangesAsync(ct);
        return overdueOrders.Count;
    }
}
