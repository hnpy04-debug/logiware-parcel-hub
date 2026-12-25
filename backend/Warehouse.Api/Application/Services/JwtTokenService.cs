using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using Warehouse.Api.Domain.Entities;

namespace Warehouse.Api.Application.Services;

public interface IJwtTokenService
{
    string GenerateToken(User user);
}

public class JwtTokenService(IConfiguration config) : IJwtTokenService
{
    public string GenerateToken(User user)
    {
        var secret = config["Jwt:Secret"] ?? "LogiWare_SuperSecretKey_ChangeInProduction_AtLeast32Chars_2026!";
        var issuer = config["Jwt:Issuer"] ?? "LogiWare.Api";
        var audience = config["Jwt:Audience"] ?? "LogiWare.Client";
        var minutes = int.TryParse(config["Jwt:AccessTokenMinutes"], out var m) ? m : 480;

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.FullName),
            new(ClaimTypes.Role, user.Role.ToString()),
            new("phone", user.Phone)
        };
        if (!string.IsNullOrWhiteSpace(user.Email))
            claims.Add(new Claim(ClaimTypes.Email, user.Email));

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(minutes),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
