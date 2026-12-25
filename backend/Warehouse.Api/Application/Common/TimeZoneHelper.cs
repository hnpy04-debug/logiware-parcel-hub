namespace Warehouse.Api.Application.Common;

public static class TimeZoneHelper
{
    private static readonly TimeZoneInfo VietnamTz = TimeZoneInfo.FindSystemTimeZoneById(
        OperatingSystem.IsWindows() ? "SE Asia Standard Time" : "Asia/Ho_Chi_Minh");

    public static DateTime ToVietnamTime(DateTime utcDateTime)
    {
        var utc = utcDateTime.Kind == DateTimeKind.Utc
            ? utcDateTime
            : DateTime.SpecifyKind(utcDateTime, DateTimeKind.Utc);
        return TimeZoneInfo.ConvertTimeFromUtc(utc, VietnamTz);
    }

    public static DateOnly ToVietnamDate(DateTime utcDateTime)
        => DateOnly.FromDateTime(ToVietnamTime(utcDateTime));

    public static DateOnly TodayVietnam()
        => ToVietnamDate(DateTime.UtcNow);
}
