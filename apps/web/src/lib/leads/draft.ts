import { formatWhen } from "./meta";
import type { EventLead } from "./types";

export interface EmailDraft {
  subject: string;
  body: string;
}

interface HotelContext {
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  website: string;
}

/** Simple English outreach draft for Sales to review before sending. */
export function buildEmailDraft(hotel: HotelContext, lead: EventLead): EmailDraft {
  const buyer = lead.organizer ?? "there";
  const hotelLine = `${hotel.name}, ${hotel.address}, ${hotel.city}, ${hotel.state} ${hotel.zip}`;

  if (lead.demandKind === "periodic" || lead.category === "company") {
    return {
      subject: `Meeting and guest rooms near LaGuardia — ${hotel.name}`,
      body: [
        `Dear ${buyer} team,`,
        ``,
        `I'm reaching out from ${hotel.name}, conveniently located for teams working near LaGuardia Airport and Queens.`,
        lead.why ? `${lead.why}` : `We support nearby organizations with meeting space, banquet options, and overnight rooms for visitors.`,
        ``,
        `If you have upcoming meetings, training sessions, interviews, or visiting colleagues in the next few months, we would be glad to hold space or prepare a group rate.`,
        ``,
        `Our property offers guest rooms, meeting rooms, and banquet facilities at:`,
        hotelLine,
        `Phone: ${hotel.phone}`,
        `Web: ${hotel.website}`,
        ``,
        `Would you be open to a short call, or should I send availability for a specific date?`,
        ``,
        `Thank you,`,
        `Sales Team`,
        hotel.name,
      ].join("\n"),
    };
  }

  const when =
    lead.startsAt && lead.endsAt && lead.endsAt !== lead.startsAt
      ? `${formatWhen(lead.startsAt)} – ${formatWhen(lead.endsAt)}`
      : formatWhen(lead.startsAt);
  const venue = lead.venue ? ` at ${lead.venue}` : "";

  return {
    subject: `Lodging and meeting space for ${lead.name}`,
    body: [
      `Dear ${buyer} team,`,
      ``,
      `Congratulations on ${lead.name}${venue}${when !== "—" ? ` (${when})` : ""}.`,
      `I'm writing from ${hotel.name}, a short distance from the event location, to offer guest rooms, meeting space, and banquet options for organizers, exhibitors, staff, and visitors.`,
      ``,
      lead.fit.rationale,
      ``,
      `We can hold a room block and arrange meeting or reception space as needed:`,
      hotelLine,
      `Phone: ${hotel.phone}`,
      `Web: ${hotel.website}`,
      ``,
      `If helpful, I can send rates and availability for your travel window. Who is the best person to coordinate lodging and meeting needs?`,
      ``,
      `Thank you,`,
      `Sales Team`,
      hotel.name,
    ].join("\n"),
  };
}
