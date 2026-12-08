using LeadsApi.Models;
using LeadsApi.Services;

var builder = WebApplication.CreateBuilder(args);

// Prefer explicit env var used in .env.example
var tmKey = Environment.GetEnvironmentVariable("TICKETMASTER_API_KEY");
if (!string.IsNullOrWhiteSpace(tmKey))
{
    builder.Configuration["Ticketmaster:ApiKey"] = tmKey;
}

var dataRootEnv = Environment.GetEnvironmentVariable("DATA_ROOT");
if (!string.IsNullOrWhiteSpace(dataRootEnv))
{
    builder.Configuration["DataRoot"] = dataRootEnv;
}

builder.Services.AddOpenApi();
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyHeader().AllowAnyMethod().AllowAnyOrigin());
});
builder.Services.AddSingleton<PropertyStore>();
builder.Services.AddSingleton<SampleLeadsProvider>();
builder.Services.AddHttpClient<PublicEmailFinder>();
builder.Services.AddHttpClient<TicketmasterClient>();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors();

app.MapGet("/api/health", () => Results.Ok(new
{
    ok = true,
    service = "asap-leads-api",
    auth = "none",
}));

app.MapGet("/api/properties", (PropertyStore store) =>
{
    try
    {
        return Results.Ok(store.ListProperties());
    }
    catch (Exception ex)
    {
        return Results.Problem(ex.Message, statusCode: 500);
    }
});

app.MapGet("/api/properties/{propertyId}/leads/nearby", async (
    string propertyId,
    PropertyStore store,
    TicketmasterClient ticketmaster,
    SampleLeadsProvider samples,
    double? radiusKm,
    CancellationToken ct) =>
{
    try
    {
        var property = store.GetProperty(propertyId);
        var radius = radiusKm ?? property.SearchRadiusKm;

        if (ticketmaster.HasApiKey)
        {
            var live = await ticketmaster.SearchNearbyAsync(property.Lat, property.Lng, radius, ct);
            return Results.Ok(new NearbyLeadsResponse(
                property.Id,
                property.Name,
                property.Lat,
                property.Lng,
                radius,
                "ticketmaster",
                live));
        }

        var sample = samples.GetForProperty(property.Id);
        return Results.Ok(new NearbyLeadsResponse(
            property.Id,
            property.Name,
            property.Lat,
            property.Lng,
            radius,
            "sample_json_no_api_key",
            sample));
    }
    catch (KeyNotFoundException ex)
    {
        return Results.NotFound(new { error = ex.Message });
    }
    catch (Exception ex)
    {
        return Results.Problem(
            detail: ex.Message,
            statusCode: 502,
            title: "Nearby leads retrieval failed");
    }
});

app.Run();

public partial class Program;
