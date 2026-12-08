import { readOptionalJson } from "@/lib/data";
import type { RawEvent, SearchContext } from "../adapters";

/**
 * Hand-picked nearby companies / institutions for periodic meeting and room
 * outreach. Not date-bound — Sales checks whether they have upcoming needs.
 */
export interface CompanySourceConfig {
  id: string;
  label: string;
  type: "company";
  /** File under data/properties/<id>/, default "curated-companies.json". */
  file?: string;
  enabled?: boolean;
}

interface CuratedCompany {
  id: string;
  name: string;
  industry?: string | null;
  address?: string | null;
  lat: number;
  lng: number;
  website?: string | null;
  infoUrl?: string | null;
  publicEmail?: string | null;
  why?: string | null;
  lastVerified?: string;
}

interface CompanyFile {
  companies?: CuratedCompany[];
}

export async function fetchCompanies(
  cfg: CompanySourceConfig,
  ctx: SearchContext,
): Promise<RawEvent[]> {
  const file = cfg.file ?? "curated-companies.json";
  const data = await readOptionalJson<CompanyFile>(`properties/${ctx.propertyId}/${file}`);
  if (!data) throw new Error(`File not found: data/properties/${ctx.propertyId}/${file}`);

  return (data.companies ?? []).map((c) => {
    const hasEmail = Boolean(c.publicEmail);
    const industry = c.industry?.trim();
    return {
      id: `${cfg.id}-${c.id}`,
      name: industry ? `${c.name} (${industry})` : c.name,
      startsAt: null,
      endsAt: null,
      venue: c.name,
      address: c.address ?? null,
      lat: c.lat,
      lng: c.lng,
      capacity: null,
      category: "company" as const,
      organizer: c.name,
      sourceUrl: c.website ?? null,
      infoUrl: c.infoUrl ?? c.website ?? null,
      publicEmail: c.publicEmail ?? null,
      emailStatus: hasEmail ? "curated_contact" : c.website ? null : "no_public_page",
      why: c.why ?? null,
      source: {
        id: cfg.id,
        label: c.lastVerified ? `${cfg.label} (checked ${c.lastVerified})` : cfg.label,
        type: "company" as const,
        url: c.website ?? null,
      },
    };
  });
}
