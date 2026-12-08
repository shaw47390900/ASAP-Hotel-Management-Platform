import { StubEventAdapter } from "@ahm/adapters";
import { classifyLeadTier } from "@ahm/domain";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    lat?: number;
    lng?: number;
    radiusKm?: number;
    zip?: string;
  };

  const { lat, lng, radiusKm, zip } = body;
  if (
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    typeof radiusKm !== "number"
  ) {
    return NextResponse.json(
      {
        error: "lat, lng, and radiusKm are required numbers",
        code: "INVALID_INPUT",
      },
      { status: 400 },
    );
  }

  const adapter = new StubEventAdapter();
  const events = await adapter.fetch({
    lat,
    lng,
    radiusKm,
    zip,
  });

  const leads = events.map((event) => {
    const tier = classifyLeadTier({
      roomsFit: event.attendance && event.attendance > 2000 ? 0.8 : 0.4,
      meetingFit: 0.6,
      banquetFit: 0.5,
      distanceKm: radiusKm / 2,
      daysUntil: 30,
      attendance: event.attendance,
    });
    return { event, tier, sourceType: adapter.sourceType };
  });

  return NextResponse.json({ leads });
}
