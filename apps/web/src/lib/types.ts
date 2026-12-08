export interface Property {
  id: string;
  name: string;
  brand: string;
  tier: string;
  marriottCode?: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  lat: number;
  lng: number;
  phone: string;
  website: string;
  googleRating: number;
  googleReviewCount: number;
  googlePlaceId?: string;
  searchRadiusKm: number;
  dataPath: string;
  heroImage?: string;
}

export interface PricingData {
  propertyId: string;
  currency: string;
  asOf: string;
  own: { name: string; bar: number; roomTypeHint: string };
  comps: Array<{
    id: string;
    name: string;
    role: "peer" | "pricing_power";
    address: string;
    distanceKm: number;
    bar: number;
    roomTypeHint: string;
  }>;
}

export interface ReviewsData {
  propertyId: string;
  note?: string;
  summary: {
    overallRating: number;
    totalReviews: number;
    sourcesRepresented: string[];
    negativeThemes?: string[];
    categoryCounts?: Record<string, number>;
    googleMapsUri?: string;
    live?: boolean;
    fetchedAt?: string;
    needsApiKey?: boolean;
  };
  reviews: Array<{
    id: string;
    source: string;
    rating: number;
    date: string;
    author: string;
    title: string | null;
    content: string;
    categories: string[];
  }>;
}

export interface FinancialPeriod {
  month: string;
  roomsSold: number;
  roomsAvailable: number;
  occupancyPct: number;
  adr: number;
  revpar: number;
  roomsRevenue: number;
  fbRevenue: number;
  otherRevenue: number;
  revenue: number;
  trevpar: number;
  roomsExpense: number;
  fbExpense: number;
  payroll: number;
  utilities: number;
  repairs: number;
  housekeeping: number;
  marketing: number;
  insurance: number;
  undistributed: number;
  gop: number;
  gopMarginPct: number;
  goppar: number;
  noi: number;
  noiMarginPct: number;
  ebitda: number;
  ebitdaMarginPct: number;
  payrollPct: number;
  fbProfit: number;
  fbMarginPct: number;
  costPerOccupiedRoom: number;
  flowThroughPct: number | null;
  expenses: Array<{
    category: string;
    glCode: string;
    actual: number;
    priorYear: number;
    budget: number;
  }>;
}

export interface FinancialsData {
  propertyId: string;
  currency: string;
  roomsAvailable?: number;
  note?: string;
  kpiDefinitions?: Array<{ key: string; label: string; formula: string }>;
  periods: FinancialPeriod[];
}

export interface NearbyLeadsResponse {
  propertyId: string;
  propertyName: string;
  lat: number;
  lng: number;
  radiusKm: number;
  mode: string;
  leads: Array<{
    eventId: string;
    name: string;
    startsAt: string | null;
    endsAt: string | null;
    venue: string | null;
    organizer: string | null;
    sourceUrl: string | null;
    infoUrl: string | null;
    publicEmail: string | null;
    emailStatus: string;
    source: string;
  }>;
}
