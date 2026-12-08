using System.Text.Json;
using LeadsApi.Models;

namespace LeadsApi.Services;

public sealed class TicketmasterClient
{
    private readonly HttpClient _http;
    private readonly IConfiguration _config;
    private readonly PublicEmailFinder _emailFinder;
    private readonly ILogger<TicketmasterClient> _logger;

    public TicketmasterClient(
        HttpClient http,
        IConfiguration config,
        PublicEmailFinder emailFinder,
        ILogger<TicketmasterClient> logger)
    {
        _http = http;
        _config = config;
        _emailFinder = emailFinder;
        _logger = logger;
    }

    public bool HasApiKey => !string.IsNullOrWhiteSpace(_config["Ticketmaster:ApiKey"]);

    public async Task<IReadOnlyList<NearbyLeadDto>> SearchNearbyAsync(
        double lat,
        double lng,
        double radiusKm,
        CancellationToken ct)
    {
        var apiKey = _config["Ticketmaster:ApiKey"];
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            throw new InvalidOperationException(
                "Ticketmaster:ApiKey is not configured. Set env TICKETMASTER_API_KEY or appsettings.");
        }

        var radiusMiles = Math.Max(1, radiusKm * 0.621371);
        var url =
            $"https://app.ticketmaster.com/discovery/v2/events.json" +
            $"?apikey={Uri.EscapeDataString(apiKey)}" +
            $"&latlong={lat.ToString(System.Globalization.CultureInfo.InvariantCulture)},{lng.ToString(System.Globalization.CultureInfo.InvariantCulture)}" +
            $"&radius={radiusMiles.ToString("0.##", System.Globalization.CultureInfo.InvariantCulture)}" +
            $"&unit=miles&size=20&sort=date,asc";

        using var response = await _http.GetAsync(url, ct);
        if (!response.IsSuccessStatusCode)
        {
            var body = await response.Content.ReadAsStringAsync(ct);
            throw new InvalidOperationException(
                $"Ticketmaster request failed ({(int)response.StatusCode}): {body}");
        }

        await using var stream = await response.Content.ReadAsStreamAsync(ct);
        using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);

        if (!doc.RootElement.TryGetProperty("_embedded", out var embedded)
            || !embedded.TryGetProperty("events", out var events))
        {
            return Array.Empty<NearbyLeadDto>();
        }

        var leads = new List<NearbyLeadDto>();
        foreach (var ev in events.EnumerateArray())
        {
            var id = ev.GetProperty("id").GetString() ?? Guid.NewGuid().ToString("n");
            var name = ev.GetProperty("name").GetString() ?? "Untitled event";
            string? starts = null;
            if (ev.TryGetProperty("dates", out var dates) && dates.TryGetProperty("start", out var start))
            {
                if (start.TryGetProperty("dateTime", out var dt))
                {
                    starts = dt.GetString();
                }
                else if (start.TryGetProperty("localDate", out var ld))
                {
                    starts = ld.GetString();
                }
            }

            string? venue = null;
            string? organizer = null;
            string? infoUrl = null;
            string? sourceUrl = ev.TryGetProperty("url", out var u) ? u.GetString() : null;

            if (ev.TryGetProperty("_embedded", out var emb))
            {
                if (emb.TryGetProperty("venues", out var venues) && venues.GetArrayLength() > 0)
                {
                    venue = venues[0].TryGetProperty("name", out var vn) ? vn.GetString() : null;
                }

                if (emb.TryGetProperty("attractions", out var attractions) && attractions.GetArrayLength() > 0)
                {
                    organizer = attractions[0].TryGetProperty("name", out var an) ? an.GetString() : null;
                    if (attractions[0].TryGetProperty("url", out var au))
                    {
                        infoUrl = au.GetString();
                    }
                }
            }

            if (ev.TryGetProperty("pleaseNote", out _))
            {
                // keep for future contact heuristics
            }

            var (email, status) = await _emailFinder.TryFindAsync(
                new[] { infoUrl, sourceUrl },
                ct);

            leads.Add(new NearbyLeadDto(
                id,
                name,
                starts,
                null,
                venue,
                organizer,
                sourceUrl,
                infoUrl,
                email,
                status,
                "ticketmaster"));
        }

        _logger.LogInformation("Ticketmaster returned {Count} events near {Lat},{Lng}", leads.Count, lat, lng);
        return leads;
    }
}
