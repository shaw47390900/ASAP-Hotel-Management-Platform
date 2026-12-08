namespace LeadsApi.Models;

public sealed record PropertyDto(
    string Id,
    string Name,
    string Address,
    string City,
    string State,
    string Zip,
    double Lat,
    double Lng,
    double SearchRadiusKm,
    string Website
);

public sealed record NearbyLeadDto(
    string EventId,
    string Name,
    string? StartsAt,
    string? EndsAt,
    string? Venue,
    string? Organizer,
    string? SourceUrl,
    string? InfoUrl,
    string? PublicEmail,
    string EmailStatus,
    string Source
);

public sealed record NearbyLeadsResponse(
    string PropertyId,
    string PropertyName,
    double Lat,
    double Lng,
    double RadiusKm,
    string Mode,
    IReadOnlyList<NearbyLeadDto> Leads
);
