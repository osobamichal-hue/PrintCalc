using Microsoft.EntityFrameworkCore;
using PrintCalc.Core.Entities;
using PrintCalc.Core.Enums;
using PrintCalc.Infrastructure.Persistence;

namespace PrintCalc.Api;

public static class MapWorkshopEndpoints
{
    public static void MapWorkshop(this WebApplication app)
    {
        app.MapGet("/api/workshop", async (AppDbContext db, CancellationToken ct) =>
        {
            var printers = await db.Printers.AsNoTracking().OrderBy(p => p.Name).ToListAsync(ct);
            var orders = await OpenOrders(db, ct);
            var hours = await HoursByCalculation(db, orders, ct);
            var now = DateTime.UtcNow;
            return Results.Ok(printers.Select(p =>
            {
                var job = orders
                    .Where(o => o.PrinterId == p.Id && o.Status == OrderStatus.InProduction && o.PrintStartedAt != null && p.ShopStatus == PrinterShopStatus.Printing)
                    .OrderByDescending(o => o.PrintStartedAt)
                    .FirstOrDefault();
                return new WorkshopPrinterDto(
                    p.Id,
                    p.Name,
                    p.Kind.ToString(),
                    p.HourlyRate,
                    p.KwhPerHour,
                    p.StartFeePerPrint,
                    p.MaxVolumeDescription,
                    p.Notes,
                    p.ShopStatus.ToString(),
                    p.NozzleTempC,
                    p.BedTempC,
                    p.ChamberTempC,
                    p.MaintenanceDue,
                    p.MaintenanceNote,
                    job is null ? null : Job(job, hours, now));
            }));
        });

        app.MapPut("/api/printers/{id:int}/floor", async (int id, PrinterFloorDto body, AppDbContext db, CancellationToken ct) =>
        {
            var printer = await db.Printers.FirstOrDefaultAsync(p => p.Id == id, ct);
            if (printer is null) return Results.NotFound();
            if (!Enum.TryParse<PrinterShopStatus>(body.ShopStatus, true, out var status))
                return Results.BadRequest(new { error = "Neznámý stav tiskárny." });
            printer.ShopStatus = status;
            printer.NozzleTempC = Temp(body.NozzleTempC);
            printer.BedTempC = Temp(body.BedTempC);
            printer.ChamberTempC = Temp(body.ChamberTempC);
            printer.MaintenanceDue = body.MaintenanceDue;
            printer.MaintenanceNote = string.IsNullOrWhiteSpace(body.MaintenanceNote) ? null : body.MaintenanceNote.Trim();
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        app.MapGet("/api/print-schedule", async (int? days, AppDbContext db, CancellationToken ct) =>
        {
            var span = Math.Clamp(days ?? 4, 1, 14);
            var from = DateTime.UtcNow.Date;
            var to = from.AddDays(span);
            var orders = await db.Orders.AsNoTracking()
                .Include(o => o.Customer)
                .Include(o => o.Printer)
                .Include(o => o.Lines)
                .Where(o => o.Status != OrderStatus.Cancelled)
                .ToListAsync(ct);
            var hours = await HoursByCalculation(db, orders, ct);
            var jobs = orders
                .Select(o =>
                {
                    var start = o.PrintStartedAt ?? o.ScheduledStart;
                    if (start is null) return null;
                    var length = Math.Max(OrderHours(o, hours), 1);
                    var end = start.Value.AddHours(length);
                    if (end < from || start.Value.Date >= to) return null;
                    return new ScheduleJobDto(
                        o.Id,
                        o.Number,
                        o.Title,
                        o.Customer.Name,
                        o.PrinterId,
                        o.Printer?.Name,
                        start.Value,
                        length,
                        o.DueDate,
                        o.Status.ToString());
                })
                .Where(x => x is not null)
                .Cast<ScheduleJobDto>()
                .OrderBy(x => x.Start)
                .ToList();
            return Results.Ok(jobs);
        });

        app.MapGet("/api/stock/reservations", async (AppDbContext db, CancellationToken ct) =>
        {
            var orders = await OpenOrders(db, ct);
            var calcIds = orders.SelectMany(o => o.Lines).Where(l => l.SourceCalculationId != null).Select(l => l.SourceCalculationId!.Value).Distinct().ToList();
            if (calcIds.Count == 0) return Results.Ok(Array.Empty<ReservationDto>());
            var issued = await db.StockMovements.AsNoTracking()
                .Where(m => m.CalculationId != null && calcIds.Contains(m.CalculationId.Value) && m.MovementType == StockMovementType.Issue)
                .Select(m => m.CalculationId!.Value)
                .ToListAsync(ct);
            var issuedSet = issued.ToHashSet();
            var calcs = await db.Calculations.AsNoTracking()
                .Include(c => c.FilamentType)
                .Where(c => calcIds.Contains(c.Id) && !c.CustomerSuppliedMaterial && c.FilamentTypeId != null)
                .ToListAsync(ct);
            var rows = calcs
                .Where(c => !issuedSet.Contains(c.Id))
                .GroupBy(c => c.FilamentTypeId!.Value)
                .Select(g => new ReservationDto(
                    g.Key,
                    g.First().FilamentType?.Name ?? "Materiál",
                    g.Sum(c => c.MaterialGrams / 1000m * Math.Max(1, c.PrintRuns) * (1m + Math.Max(0, c.WasteCoefficientPercent) / 100m)),
                    orders.Count(o => o.Lines.Any(l => l.SourceCalculationId != null && g.Any(c => c.Id == l.SourceCalculationId)))))
                .Where(r => r.ReservedKg > 0)
                .OrderByDescending(r => r.ReservedKg)
                .ToList();
            return Results.Ok(rows);
        });

        app.MapPost("/api/orders/{id:int}/start-print", async (int id, AppDbContext db, CancellationToken ct) =>
        {
            var order = await db.Orders.Include(o => o.Lines).FirstOrDefaultAsync(o => o.Id == id, ct);
            if (order is null) return Results.NotFound();
            if (order.PrinterId is not int printerId)
                return Results.BadRequest(new { error = "Nejdřív u zakázky vyberte tiskárnu." });
            var printer = await db.Printers.FirstOrDefaultAsync(p => p.Id == printerId, ct);
            if (printer is null) return Results.BadRequest(new { error = "Tiskárna neexistuje." });

            order.Status = OrderStatus.InProduction;
            order.PrintStartedAt ??= DateTime.UtcNow;
            printer.ShopStatus = PrinterShopStatus.Printing;
            if (printer.NozzleTempC is null || printer.BedTempC is null)
            {
                var calcId = order.Lines.Select(l => l.SourceCalculationId).FirstOrDefault(x => x != null);
                if (calcId is int cid)
                {
                    var filamentId = await db.Calculations.AsNoTracking().Where(c => c.Id == cid).Select(c => c.FilamentTypeId).FirstOrDefaultAsync(ct);
                    if (filamentId is int fid)
                    {
                        var filament = await db.FilamentTypes.AsNoTracking().FirstOrDefaultAsync(f => f.Id == fid, ct);
                        if (filament is not null)
                        {
                            printer.NozzleTempC ??= Mid(filament.NozzleTempMinC, filament.NozzleTempMaxC);
                            printer.BedTempC ??= Mid(filament.BedTempMinC, filament.BedTempMaxC);
                        }
                    }
                }
            }

            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        app.MapPost("/api/orders/{id:int}/release-printer", async (int id, AppDbContext db, CancellationToken ct) =>
        {
            var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == id, ct);
            if (order is null) return Results.NotFound();
            if (order.PrinterId is int printerId)
            {
                var printer = await db.Printers.FirstOrDefaultAsync(p => p.Id == printerId, ct);
                if (printer is not null && printer.ShopStatus == PrinterShopStatus.Printing)
                    printer.ShopStatus = PrinterShopStatus.Idle;
            }
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });
    }

    private static async Task<List<Order>> OpenOrders(AppDbContext db, CancellationToken ct) =>
        await db.Orders.AsNoTracking()
            .Include(o => o.Customer)
            .Include(o => o.Lines)
            .Where(o => o.Status == OrderStatus.Draft || o.Status == OrderStatus.Confirmed || o.Status == OrderStatus.InProduction)
            .ToListAsync(ct);

    private static async Task<Dictionary<int, double>> HoursByCalculation(AppDbContext db, List<Order> orders, CancellationToken ct)
    {
        var ids = orders.SelectMany(o => o.Lines).Where(l => l.SourceCalculationId != null).Select(l => l.SourceCalculationId!.Value).Distinct().ToList();
        if (ids.Count == 0) return new Dictionary<int, double>();
        var calcs = await db.Calculations.AsNoTracking()
            .Where(c => ids.Contains(c.Id))
            .Select(c => new { c.Id, c.PrintHours, c.PrintRuns })
            .ToListAsync(ct);
        return calcs.ToDictionary(c => c.Id, c => (double)(c.PrintHours * Math.Max(1, c.PrintRuns)));
    }

    private static double OrderHours(Order order, Dictionary<int, double> hours) =>
        order.Lines
            .Select(l => l.SourceCalculationId)
            .Where(id => id != null)
            .Select(id => id!.Value)
            .Distinct()
            .Sum(id => hours.GetValueOrDefault(id));

    private static WorkshopJobDto Job(Order order, Dictionary<int, double> hours, DateTime now)
    {
        var duration = OrderHours(order, hours);
        int? percent = null;
        double? remaining = null;
        if (order.PrintStartedAt is DateTime started && duration > 0)
        {
            var elapsed = Math.Max(0, (now - started).TotalHours);
            remaining = Math.Max(0, duration - elapsed);
            percent = (int)Math.Clamp(elapsed / duration * 100, 0, 100);
        }
        return new WorkshopJobDto(order.Id, order.Number, order.Title, order.Customer.Name, percent, remaining, duration);
    }

    private static int? Temp(int? value) => value is null or < 0 or > 450 ? null : value;

    private static int? Mid(int? min, int? max)
    {
        if (min is null && max is null) return null;
        if (min is null) return max;
        if (max is null) return min;
        return (min.Value + max.Value) / 2;
    }
}

public record WorkshopJobDto(int OrderId, string Number, string Title, string CustomerName, int? ProgressPercent, double? RemainingHours, double DurationHours);

public record WorkshopPrinterDto(
    int Id,
    string Name,
    string Kind,
    decimal HourlyRate,
    decimal KwhPerHour,
    decimal StartFeePerPrint,
    string? MaxVolumeDescription,
    string? Notes,
    string ShopStatus,
    int? NozzleTempC,
    int? BedTempC,
    int? ChamberTempC,
    DateTime? MaintenanceDue,
    string? MaintenanceNote,
    WorkshopJobDto? ActiveJob);

public record PrinterFloorDto(string ShopStatus, int? NozzleTempC, int? BedTempC, int? ChamberTempC, DateTime? MaintenanceDue, string? MaintenanceNote);

public record ScheduleJobDto(int OrderId, string Number, string Title, string CustomerName, int? PrinterId, string? PrinterName, DateTime Start, double Hours, DateTime? DueDate, string Status);

public record ReservationDto(int FilamentTypeId, string Name, decimal ReservedKg, int OrderCount);
