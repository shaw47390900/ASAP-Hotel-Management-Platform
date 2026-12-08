import { readFile } from "node:fs/promises";
import path from "node:path";
import type {
  FinancialsData,
  PricingData,
  Property,
  ReviewsData,
} from "./types";

function dataRoot(): string {
  return path.resolve(process.cwd(), "../../data");
}

async function readJson<T>(relativePath: string): Promise<T> {
  const full = path.join(dataRoot(), relativePath);
  try {
    const raw = await readFile(full, "utf8");
    return JSON.parse(raw) as T;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to read ${relativePath}: ${message}`);
  }
}

/** Like readJson, but returns null when the file does not exist. */
export async function readOptionalJson<T>(relativePath: string): Promise<T | null> {
  const full = path.join(dataRoot(), relativePath);
  let raw: string;
  try {
    raw = await readFile(full, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
  try {
    return JSON.parse(raw) as T;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON in ${relativePath}: ${message}`);
  }
}

export async function listProperties(): Promise<Property[]> {
  const props = await readJson<Property[]>("properties.json");
  return [...props].sort((a, b) => a.name.localeCompare(b.name));
}

export async function getProperty(id: string): Promise<Property> {
  const props = await listProperties();
  const match = props.find((p) => p.id === id);
  if (!match) {
    throw new Error(`Property not found: ${id}`);
  }
  return match;
}

export async function getPricing(propertyId: string): Promise<PricingData> {
  return readJson(`properties/${propertyId}/pricing.json`);
}

export async function getReviews(propertyId: string): Promise<ReviewsData> {
  return readJson(`properties/${propertyId}/reviews.json`);
}

export async function getFinancials(propertyId: string): Promise<FinancialsData> {
  return readJson(`properties/${propertyId}/financials.json`);
}
