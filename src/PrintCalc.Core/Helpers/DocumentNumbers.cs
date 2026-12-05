namespace PrintCalc.Core.Helpers;

public static class DocumentNumbers
{
    public static string Sequence(string? number)
    {
        if (string.IsNullOrWhiteSpace(number))
            return "";
        foreach (var prefix in new[] { "QUOTE-", "ORDER-", "INV-" })
        {
            if (number.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                return number[prefix.Length..];
        }
        return number;
    }
}
