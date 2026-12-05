namespace PrintCalc.Core.Services;

public sealed record InvoiceNumberPreview(
    string Prefix,
    IReadOnlyList<string> Series,
    bool UseSeparator,
    int Digits,
    IReadOnlyDictionary<string, int> NextBySeries);

public interface IDocumentNumberService
{
    Task<string> NextQuoteNumberAsync(CancellationToken ct = default);
    Task<string> NextOrderNumberAsync(CancellationToken ct = default);
    Task<string> NextInvoiceNumberAsync(string? prefixOverride = null, CancellationToken ct = default);
    Task<string> NextInvoiceNumberAsync(string? prefixOverride, int? nextOverride, CancellationToken ct = default);
    Task<InvoiceNumberPreview> PreviewInvoiceNumberingAsync(CancellationToken ct = default);
}
