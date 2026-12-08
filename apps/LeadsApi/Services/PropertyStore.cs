using System.Text.Json;
using LeadsApi.Models;

namespace LeadsApi.Services;

public sealed class PropertyStore
{
    private readonly string _dataRoot;
    private readonly JsonSerializerOptions _json = new()
    {
        PropertyNameCaseInsensitive = true,
    };

    public PropertyStore(IConfiguration config, IWebHostEnvironment env)
    {
        var configured = config["DataRoot"];
        _dataRoot = string.IsNullOrWhiteSpace(configured)
            ? Path.GetFullPath(Path.Combine(env.ContentRootPath, "..", "..", "data"))
            : Path.GetFullPath(configured);
    }

    public string DataRoot => _dataRoot;

    public IReadOnlyList<PropertyDto> ListProperties()
    {
        var path = Path.Combine(_dataRoot, "properties.json");
        if (!File.Exists(path))
        {
            throw new InvalidOperationException($"Missing properties file: {path}");
        }

        var json = File.ReadAllText(path);
        using var doc = JsonDocument.Parse(json);
        var list = new List<PropertyDto>();
        foreach (var el in doc.RootElement.EnumerateArray())
        {
            list.Add(ToProperty(el));
        }

        return list.OrderBy(p => p.Name, StringComparer.OrdinalIgnoreCase).ToList();
    }

    public PropertyDto GetProperty(string propertyId)
    {
        var match = ListProperties()
            .FirstOrDefault(p => string.Equals(p.Id, propertyId, StringComparison.OrdinalIgnoreCase));
        if (match is null)
        {
            throw new KeyNotFoundException($"Property not found: {propertyId}");
        }

        return match;
    }

    private static PropertyDto ToProperty(JsonElement el)
    {
        return new PropertyDto(
            el.GetProperty("id").GetString() ?? "",
            el.GetProperty("name").GetString() ?? "",
            el.GetProperty("address").GetString() ?? "",
            el.GetProperty("city").GetString() ?? "",
            el.GetProperty("state").GetString() ?? "",
            el.GetProperty("zip").GetString() ?? "",
            el.GetProperty("lat").GetDouble(),
            el.GetProperty("lng").GetDouble(),
            el.TryGetProperty("searchRadiusKm", out var r) ? r.GetDouble() : 25,
            el.TryGetProperty("website", out var w) ? w.GetString() ?? "" : ""
        );
    }
}
