using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Application.Common;
using Warehouse.Api.Application.DTOs;
using Warehouse.Api.Domain.Entities;
using Warehouse.Api.Domain.Enums;
using Warehouse.Api.Infrastructure.Persistence;

namespace Warehouse.Api.Application.Services;

public interface IAuthService
{
    Task<AuthResponse> RegisterAsync(RegisterRequest req);
    Task<AuthResponse> LoginAsync(LoginRequest req);
    Task<UserDto> GetMeAsync(long userId);
}

public class AuthService(AppDbContext db, IJwtTokenService jwt) : IAuthService
{
    public async Task<AuthResponse> RegisterAsync(RegisterRequest req)
    {
        var normalizedEmail = req.Email.Trim().ToLowerInvariant();
        var normalizedPhone = req.Phone.Trim();

        if (await db.Users.AnyAsync(u => u.Email == normalizedEmail))
            throw new AppException("Email đã được đăng ký.", 409, "EMAIL_EXISTS");

        if (await db.Users.AnyAsync(u => u.Phone == normalizedPhone))
            throw new AppException("Số điện thoại đã được đăng ký.", 409, "PHONE_EXISTS");

        await using var tx = await db.Database.BeginTransactionAsync();

        var user = new User
        {
            FullName = req.FullName.Trim(),
            Email = normalizedEmail,
            Phone = normalizedPhone,
            BuildingBlock = req.BuildingBlock?.Trim(),
            ApartmentCode = req.ApartmentCode?.Trim(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            Role = UserRole.CUSTOMER,
            IsActive = true
        };

        db.Users.Add(user);
        await db.SaveChangesAsync();

        // Auto-link các đơn hàng shipper đã gửi hộ trước đó cùng SĐT
        var orphanOrders = await db.StorageOrders
            .Where(o => o.CustomerId == null && o.RecipientPhone == normalizedPhone)
            .ToListAsync();

        foreach (var order in orphanOrders)
        {
            order.CustomerId = user.Id;
            order.UpdatedAt = DateTime.UtcNow;
        }
        if (orphanOrders.Count > 0)
            await db.SaveChangesAsync();

        await tx.CommitAsync();

        return new AuthResponse(jwt.GenerateToken(user), MapUser(user));
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest req)
    {
        var input = req.Email.Trim();
        var lower = input.ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u =>
            (u.Email != null && u.Email.ToLower() == lower) || u.Phone == input);

        if (user is null || !BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
            throw new AppException("Email/SĐT hoặc mật khẩu không chính xác.", 401, "INVALID_CREDENTIALS");

        if (!user.IsActive)
            throw new AppException("Tài khoản đã bị khóa. Vui lòng liên hệ Admin.", 403, "ACCOUNT_DISABLED");

        if (req.ExpectedRole.HasValue && user.Role != req.ExpectedRole.Value)
            throw new AppException($"Tài khoản này thuộc quyền {user.Role}, không thể đăng nhập ở cổng {req.ExpectedRole.Value}.", 403, "ROLE_MISMATCH");

        return new AuthResponse(jwt.GenerateToken(user), MapUser(user));
    }

    public async Task<UserDto> GetMeAsync(long userId)
    {
        var user = await db.Users.FindAsync(userId)
            ?? throw new AppException("Không tìm thấy người dùng.", 404, "USER_NOT_FOUND");
        return MapUser(user);
    }

    public static UserDto MapUser(User u) => new(
        u.Id, u.FullName, u.Email, u.Phone, u.BuildingBlock, u.ApartmentCode, u.Role.ToString(), u.IsActive, u.CreatedAt
    );
}
