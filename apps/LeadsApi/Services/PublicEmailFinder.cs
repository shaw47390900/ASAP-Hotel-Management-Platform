using System.Text.RegularExpressions;

namespace LeadsApi.Services;

public sealed partial class PublicEmailFinder
{
    private static readonly HashSet<string> BlockedDomains = new(StringComparer.OrdinalIgnoreCase)
    {
        "ticketmaster.com",
        "example.com",
        "sentry.io",
        "wixpress.com",
        "cloudflare.com",
        "schema.org",
    };

    private readonly HttpClient _http;
    private readonly ILogger<PublicEmailFinder> _logger;

    public PublicEmailFinder(HttpClient http, ILogger<PublicEmailFinder> logger)
    {
        _http = http;
        _logger = logger;
        _http.Timeout = TimeSpan.FromSeconds(8);
        if (!_http.DefaultRequestHeaders.UserAgent.Any())
        {
            _http.DefaultRequestHeaders.UserAgent.ParseAdd(
                "ASAP-LeadsApi/0.1 (+local-demo; public-contact-discovery)");
        }
    }

    public async Task<(string? Email, string Status)> TryFindAsync(
        IEnumerable<string?> candidateUrls,
        CancellationToken ct)
    {
        foreach (var url in candidateUrls.Where(u => !string.IsNullOrWhiteSpace(u)).Distinct())
        {
            try
            {
                using var response = await _http.GetAsync(url, ct);
                if (!response.IsSuccessStatusCode)
                {
                    continue;
                }

                var html = await response.Content.ReadAsStringAsync(ct);
                var email = ExtractFirstPublicEmail(html);
                if (email is not null)
                {
                    return (email, "found_on_public_page");
                }
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
            {
                _logger.LogDebug(ex, "Public email lookup failed for {Url}", url);
            }
        }

        return (null, "not_found");
    }

    public static string? ExtractFirstPublicEmail(string html)
    {
        foreach (Match m in MailtoRegex().Matches(html))
        {
            var email = Normalize(m.Groups[1].Value);
            if (IsAcceptable(email))
            {
                return email;
            }
        }

        foreach (Match m in EmailRegex().Matches(html))
        {
            var email = Normalize(m.Value);
            if (IsAcceptable(email))
            {
                return email;
            }
        }

        return null;
    }

    private static string Normalize(string value) =>
        Uri.UnescapeDataString(value).Trim().TrimEnd('.', ',', ';', ')');

    private static bool IsAcceptable(string? email)
    {
        if (string.IsNullOrWhiteSpace(email) || !email.Contains('@'))
        {
            return false;
        }

        var parts = email.Split('@');
        if (parts.Length != 2)
        {
            return false;
        }

        var domain = parts[1];
        if (BlockedDomains.Contains(domain))
        {
            return false;
        }

        if (domain.EndsWith(".png", StringComparison.OrdinalIgnoreCase)
            || domain.EndsWith(".jpg", StringComparison.OrdinalIgnoreCase)
            || domain.EndsWith(".gif", StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        return true;
    }

    [GeneratedRegex(@"mailto:([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})", RegexOptions.IgnoreCase)]
    private static partial Regex MailtoRegex();

    [GeneratedRegex(@"\b[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}\b")]
    private static partial Regex EmailRegex();
}
