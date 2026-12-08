import type { SalesStatus } from "./types";

export interface LeadSalesProgress {
  status: SalesStatus;
  draftSubject: string;
  draftBody: string;
  followUpDate: string;
  notes: string;
  lastSentAt: string | null;
  updatedAt: string;
}

const DEFAULT: LeadSalesProgress = {
  status: "new",
  draftSubject: "",
  draftBody: "",
  followUpDate: "",
  notes: "",
  lastSentAt: null,
  updatedAt: "",
};

function storageKey(propertyId: string): string {
  return `ahm.leads.sales.v1.${propertyId}`;
}

export function loadAllProgress(propertyId: string): Record<string, LeadSalesProgress> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(storageKey(propertyId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LeadSalesProgress>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function loadProgress(propertyId: string, leadId: string): LeadSalesProgress {
  return loadAllProgress(propertyId)[leadId] ?? { ...DEFAULT };
}

export function saveProgress(
  propertyId: string,
  leadId: string,
  patch: Partial<LeadSalesProgress>,
): LeadSalesProgress {
  const all = loadAllProgress(propertyId);
  const next: LeadSalesProgress = {
    ...(all[leadId] ?? { ...DEFAULT }),
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  all[leadId] = next;
  window.localStorage.setItem(storageKey(propertyId), JSON.stringify(all));
  return next;
}
