export interface BrandLogo {
  file: string | null;
  status: string;
  source: string | null;
  note: string | null;
}

export interface MotoModel {
  name: string;
  cc: number | null;
  type: string;
  price: string | null;
  priceMin: number | null;
  priceMax: number | null;
  priceFrom: boolean;
  priceUnit: string | null;
  source: string | null;
  bucket: string;
  note: string | null;
}

export interface UncertainEntryObj {
  name?: string;
  cc?: number | null;
  type?: string;
  price?: string;
  reason?: string;
  source?: string;
}

export type UncertainEntry = string | UncertainEntryObj;

export interface Brand {
  id: string;
  name: string;
  nameEn: string;
  company: string;
  category: '国产自主' | '合资及台系' | '进口大贸' | string;
  subCategory: string;
  group: string;
  marketStatus: 'official' | 'parallel';
  website: string | null;
  logo: BrandLogo;
  logoDark: boolean;
  models: MotoModel[];
  modelCount: number;
  uncertain: UncertainEntry[];
  sources: string[];
  note: string;
}

export interface MarketItem {
  label: string;
  value: string;
  unit: string;
  delta: string;
  note: string;
}

export interface Advisory {
  type: 'http_source' | 'homepage_source' | 'cc_diff' | 'price_diff';
  brand: string;
  model: string;
  detail: string;
}

export interface DashboardData {
  meta: {
    title: string;
    updated: string;
    scope: string;
    principles: string[];
    sources: string[];
  };
  stats: {
    brandCount: number;
    brandCountWithModels: number;
    modelCount: number;
    modelCountAll: number;
    parallelBrandCount: number;
    parallelModelCount: number;
    logoCount: number;
    logoMissing: number;
    byCategory: Record<string, number>;
    byCategoryModels: Record<string, number>;
    byBucket: Record<string, number>;
    byType: Record<string, number>;
  };
  advisories: Advisory[];
  market: {
    year: number;
    source: string;
    items: MarketItem[];
    leaders250: string[];
    leaders500: string[];
    leadersSource: string;
  };
  brands: Brand[];
}

export interface ModelSpec {
  variant?: string;
  price?: string | number;
  kw?: number;
  kwRpm?: number | string;
  nm?: number;
  nmRpm?: number | string;
  cc?: number;
  cyl?: string;
  cmp?: string;
  cool?: string;
  gear?: string;
  clutch?: string;
  drive?: string;
  frame?: string;
  lwh?: string;
  seat?: number | string;
  wb?: number;
  tank?: number;
  dry?: number;
  weight?: number;
  clearance?: number | string;
  suspF?: string;
  suspR?: string;
  brkF?: string;
  brkR?: string;
  tireF?: string;
  tireR?: string;
  abs?: string;
  tcs?: string;
  qs?: string;
  cruise?: string;
  tpms?: string;
  keyless?: string;
  dash?: string;
  src?: string;
  [key: string]: unknown;
}

export interface SpecsData {
  meta: {
    asOf: string;
    source: string;
    sourceNote?: string;
    totalModels: number;
  };
  models: Record<string, ModelSpec>;
}

export interface MonthlyPoint {
  month: string;
  prod: number;
  sales: number;
  yoyProd: number;
  yoySales: number;
  url: string;
  title: string;
  published: string;
}

export interface MonthlyData {
  kind: string;
  scope: string;
  source: string;
  sourceUrl: string;
  asOf: string;
  lastFetched: string;
  years: number[];
  series: MonthlyPoint[];
}

export type SpecQuickFilter = 'abs' | 'tcs' | 'qs' | 'cruise' | 'lowSeat' | 'light' | 'bigTank';

export interface CompareRef {
  brandId: string;
  modelIndex: number;
}

export interface FilterState {
  q: string;
  cat: string;
  brandId: string; // Fix Bug #2: dedicated brand filter for brand rankings
  bucket: string;
  type: string;
  price: string;
  officialOnly: boolean;
  favModelsOnly: boolean;
  sort: 'default' | 'count' | 'price-asc' | 'price-desc' | 'cc-asc' | 'cc-desc' | 'kw-desc' | 'pw-desc' | 'name';
  view: 'brands' | 'models';
  specFlags: SpecQuickFilter[];
}

export interface VisitorStats {
  pv: number;
  uv24: number;
  uv_all: number;
}
