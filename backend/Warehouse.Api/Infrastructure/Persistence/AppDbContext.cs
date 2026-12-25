using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Domain.Entities;

namespace Warehouse.Api.Infrastructure.Persistence;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<StorageLocation> StorageLocations => Set<StorageLocation>();
    public DbSet<PricingRule> PricingRules => Set<PricingRule>();
    public DbSet<TimeSlot> TimeSlots => Set<TimeSlot>();
    public DbSet<StorageOrder> StorageOrders => Set<StorageOrder>();
    public DbSet<StorageItem> StorageItems => Set<StorageItem>();
    public DbSet<Appointment> Appointments => Set<Appointment>();
    public DbSet<Invoice> Invoices => Set<Invoice>();
    public DbSet<OrderStatusLog> OrderStatusLogs => Set<OrderStatusLog>();
    public DbSet<UrgentRequest> UrgentRequests => Set<UrgentRequest>();
    public DbSet<WarehouseMovement> WarehouseMovements => Set<WarehouseMovement>();
    public DbSet<StaffReview> StaffReviews => Set<StaffReview>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>(e =>
        {
            e.HasIndex(x => x.Email).IsUnique();
            e.HasIndex(x => x.Phone).IsUnique();
            e.Property(x => x.Role).HasConversion<string>().HasMaxLength(20);
        });

        modelBuilder.Entity<StorageLocation>(e =>
        {
            e.HasIndex(x => x.LocationCode).IsUnique();
            e.Property(x => x.MaxWeightKg).HasPrecision(8, 2);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
        });

        modelBuilder.Entity<PricingRule>(e =>
        {
            e.Property(x => x.SizeTier).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.BaseHandlingFee).HasPrecision(12, 2);
            e.Property(x => x.DailyRate).HasPrecision(12, 2);
            e.Property(x => x.LateFeePerDay).HasPrecision(12, 2);
        });

        modelBuilder.Entity<StorageOrder>(e =>
        {
            e.HasIndex(x => x.OrderCode).IsUnique();
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(30);
            e.Property(x => x.DeliveryMode).HasConversion<string>().HasMaxLength(30);
            e.Property(x => x.DoorDeliveryFee).HasPrecision(12, 2);
            e.Property(x => x.CodAmount).HasPrecision(12, 2);
            e.HasOne(x => x.Customer).WithMany().HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.AssignedStaff).WithMany().HasForeignKey(x => x.AssignedStaffId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.ReceivedByStaff).WithMany().HasForeignKey(x => x.ReceivedByStaffId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.ReleasedByStaff).WithMany().HasForeignKey(x => x.ReleasedByStaffId).OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(x => new { x.CustomerId, x.Status });
            e.HasIndex(x => new { x.AssignedStaffId, x.Status });
            e.HasIndex(x => new { x.RecipientPhone, x.Status });
            e.HasIndex(x => x.ExpectedPickupDate).HasFilter("status = 'STORED'");
        });

        modelBuilder.Entity<StorageItem>(e =>
        {
            e.HasIndex(x => x.ItemCode).IsUnique();
            e.Property(x => x.WeightKg).HasPrecision(8, 2);
            e.Property(x => x.SnapshotBaseFee).HasPrecision(12, 2);
            e.Property(x => x.SnapshotDailyRate).HasPrecision(12, 2);
            e.Property(x => x.SnapshotLateFeeRate).HasPrecision(12, 2);
            e.HasIndex(x => x.OrderId);
        });

        modelBuilder.Entity<Appointment>(e =>
        {
            e.Property(x => x.AppointmentType).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
            e.HasOne(x => x.Customer).WithMany().HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.HandledByStaff).WithMany().HasForeignKey(x => x.HandledByStaffId).OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(x => new { x.AppointmentDate, x.SlotId, x.Status });
        });

        modelBuilder.Entity<Invoice>(e =>
        {
            e.HasIndex(x => x.InvoiceCode).IsUnique();
            e.Property(x => x.BaseFee).HasPrecision(12, 2);
            e.Property(x => x.StorageFee).HasPrecision(12, 2);
            e.Property(x => x.LateFee).HasPrecision(12, 2);
            e.Property(x => x.DoorDeliveryFee).HasPrecision(12, 2);
            e.Property(x => x.ExtraFee).HasPrecision(12, 2);
            e.Property(x => x.CodReimbursement).HasPrecision(12, 2);
            e.Property(x => x.TotalAmount).HasPrecision(12, 2);
            e.Property(x => x.PaymentMethod).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.PaymentStatus).HasConversion<string>().HasMaxLength(20);
            e.HasOne(x => x.ConfirmedByStaff).WithMany().HasForeignKey(x => x.ConfirmedByStaffId).OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(x => x.OrderId);
        });

        modelBuilder.Entity<OrderStatusLog>(e =>
        {
            e.Property(x => x.FromStatus).HasConversion<string>().HasMaxLength(30);
            e.Property(x => x.ToStatus).HasConversion<string>().HasMaxLength(30);
            e.HasOne(x => x.ChangedByUser).WithMany().HasForeignKey(x => x.ChangedBy).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<UrgentRequest>(e =>
        {
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
            e.HasOne(x => x.RequestedByUser).WithMany().HasForeignKey(x => x.RequestedByUserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.HandledByAdmin).WithMany().HasForeignKey(x => x.HandledByAdminId).OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(x => new { x.Status, x.CreatedAt });
        });

        modelBuilder.Entity<StaffReview>(e =>
        {
            e.Property(x => x.FeedbackType).HasConversion<string>().HasMaxLength(20);
            e.HasOne(x => x.Order).WithMany().HasForeignKey(x => x.OrderId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Customer).WithMany().HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Staff).WithMany().HasForeignKey(x => x.StaffId).OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(x => new { x.StaffId, x.CreatedAt });
            e.HasIndex(x => new { x.FeedbackType, x.IsResolved });
        });

        modelBuilder.Entity<WarehouseMovement>(e =>
        {
            e.Property(x => x.MovementType).HasConversion<string>().HasMaxLength(30);
            e.HasOne(x => x.HandledByStaff).WithMany().HasForeignKey(x => x.HandledByStaffId).OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(x => new { x.OrderId, x.CreatedAt });
        });
    }
}
