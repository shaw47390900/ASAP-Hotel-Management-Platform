using System.Text.Json;
using LeadsApi.Models;

namespace LeadsApi.Services;

/// <summary>
/// Offline/demo leads when Ticketmaster API key is absent.
/// </summary>
public sealed class SampleLeadsProvider
{
    private readonly PropertyStore _store;

    public SampleLeadsProvider(PropertyStore store)
    {
        _store = store;
    }

    public IReadOnlyList<NearbyLeadDto> GetForProperty(string propertyId)
    {
        var path = Path.Combine(_store.DataRoot, "properties", propertyId, "sample-leads.json");
        if (!File.Exists(path))
        {
            return Array.Empty<NearbyLeadDto>();
        }

        var json = File.ReadAllText(path);
        using var doc = JsonDocument.Parse(json);
        var list = new List<NearbyLeadDto>();
        foreach (var el in doc.RootElement.EnumerateArray())
        {
            list.Add(new NearbyLeadDto(
                el.GetProperty("eventId").GetString() ?? "",
                el.GetProperty("name").GetString() ?? "",
                el.TryGetProperty("startsAt", out var s) ? s.GetString() : null,
                el.TryGetProperty("endsAt", out var e) ? e.GetString() : null,
                el.TryGetProperty("venue", out var v) ? v.GetString() : null,
                el.TryGetProperty("organizer", out var o) ? o.GetString() : null,
                el.TryGetProperty("sourceUrl", out var u) ? u.GetString() : null,
                el.TryGetProperty("infoUrl", out var i) ? i.GetString() : null,
                el.TryGetProperty("publicEmail", out var em) ? em.GetString() : null,
                el.TryGetProperty("emailStatus", out var st) ? st.GetString() ?? "sample" : "sample",
                "sample_json"));
        }

        return list;
    }
}
