import type { Brand, ModelSpec, MotoModel, SpecsData } from '../types/moto';
import { powerToWeight, specOf } from './specs';

export interface IndexedModel {
  brand: Brand;
  model: MotoModel;
  modelIndex: number;
  spec: ModelSpec | null;
}

export function flattenOfficialModels(brands: Brand[], specs: SpecsData | null): IndexedModel[] {
  const out: IndexedModel[] = [];
  for (const b of brands) {
    if (b.marketStatus === 'parallel') continue;
    b.models.forEach((m, idx) => {
      out.push({
        brand: b,
        model: m,
        modelIndex: idx,
        spec: specOf(specs, b.name, m.name),
      });
    });
  }
  return out;
}

export function parseNum(val: unknown): number | null {
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (!val) return null;
  const m = String(val).match(/\d+(?:\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

export function hasSpecFeature(val: unknown): boolean {
  if (!val) return false;
  const s = String(val).trim();
  return Boolean(s && s !== '无' && s !== '—' && s !== '-' && !s.startsWith('未'));
}

// 1. Rider Fit & Seat Height Calculator
export type FootingPref = 'flat' | 'tiptoe';

export interface RiderFitRange {
  inseamMm: number;
  idealMaxSeatMm: number;
  comfortableMaxSeatMm: number;
}

export function calcRiderFit(heightCm: number, footing: FootingPref): RiderFitRange {
  const clamped = Math.max(150, Math.min(205, heightCm));
  // Standard ergonomic inseam estimate ~45% of height
  const inseamMm = Math.round(clamped * 10 * 0.45);
  const idealMaxSeatMm = footing === 'flat' ? inseamMm - 15 : inseamMm + 25;
  const comfortableMaxSeatMm = footing === 'flat' ? inseamMm + 10 : inseamMm + 50;
  return { inseamMm, idealMaxSeatMm, comfortableMaxSeatMm };
}

export function classifySeatFit(
  seatMm: number | null,
  fit: RiderFitRange,
): 'ideal' | 'ok' | 'tall' | 'unknown' {
  if (seatMm == null) return 'unknown';
  if (seatMm <= fit.idealMaxSeatMm) return 'ideal';
  if (seatMm <= fit.comfortableMaxSeatMm) return 'ok';
  return 'tall';
}

// 2. Price-Twin & Spec-Diff Finder
export interface PriceTwinResult {
  item: IndexedModel;
  priceDiff: number; // twin - target (negative means cheaper)
  kwDiff: number | null;
  weightDiff: number | null;
  ccDiff: number | null;
  extraFeatures: string[];
  sameType: boolean;
}

export function findPriceTwins(
  brands: Brand[],
  specs: SpecsData | null,
  targetBrand: Brand,
  targetModel: MotoModel,
  limit = 5,
): PriceTwinResult[] {
  const targetPrice = targetModel.priceMin;
  const targetSpec = specOf(specs, targetBrand.name, targetModel.name);
  const targetKw = typeof targetSpec?.kw === 'number' ? targetSpec.kw : null;
  const targetWeight = typeof targetSpec?.weight === 'number' ? targetSpec.weight : null;
  const all = flattenOfficialModels(brands, specs);

  const candidates: PriceTwinResult[] = [];
  for (const item of all) {
    if (item.brand.id === targetBrand.id && item.model.name === targetModel.name) continue;
    if (targetPrice != null) {
      if (item.model.priceMin == null) continue;
      const ratio = Math.abs(item.model.priceMin - targetPrice) / targetPrice;
      if (ratio > 0.18) continue;
    } else if (targetModel.cc != null) {
      if (item.model.cc == null || Math.abs(item.model.cc - targetModel.cc) / targetModel.cc > 0.15) {
        continue;
      }
    } else {
      continue;
    }

    const s = item.spec;
    const kwDiff =
      typeof s?.kw === 'number' && targetKw != null ? Number((s.kw - targetKw).toFixed(1)) : null;
    const weightDiff =
      typeof s?.weight === 'number' && targetWeight != null
        ? Number((s.weight - targetWeight).toFixed(1))
        : null;
    const ccDiff =
      item.model.cc != null && targetModel.cc != null ? item.model.cc - targetModel.cc : null;

    const extraFeatures: string[] = [];
    const checks: [string, string][] = [
      ['tcs', 'TCS'],
      ['qs', '快排'],
      ['cruise', '定速巡航'],
      ['tpms', '胎压监测'],
      ['keyless', '无钥匙'],
    ];
    for (const [k, label] of checks) {
      if (hasSpecFeature(s?.[k]) && !hasSpecFeature(targetSpec?.[k])) {
        extraFeatures.push(label);
      }
    }

    candidates.push({
      item,
      priceDiff: (item.model.priceMin ?? 0) - (targetPrice ?? 0),
      kwDiff,
      weightDiff,
      ccDiff,
      extraFeatures,
      sameType: item.model.type === targetModel.type,
    });
  }

  candidates.sort((a, b) => {
    if (a.sameType !== b.sameType) return a.sameType ? -1 : 1;
    return Math.abs(a.priceDiff) - Math.abs(b.priceDiff);
  });

  return candidates.slice(0, limit);
}

// 3. Mechanical & Hardware Spotlights
export function classifyCylinder(cylRaw: unknown): string {
  const s = String(cylRaw || '');
  if (!s) return '未标注';
  if (/六缸|6缸|水平对置六|八缸|8缸/.test(s)) return '六缸及以上';
  if (/四缸|4缸|V4|直列四/.test(s)) return '四缸';
  if (/三缸|3缸/.test(s)) return '三缸';
  if (/双缸|2缸|V2|V型双|水平对置双|并列双/.test(s)) return '双缸';
  if (/单缸|1缸/.test(s)) return '单缸';
  return '其他';
}

export interface HardwareGroupSummary {
  label: string;
  count: number;
  cheapest: IndexedModel | null;
  topModels: IndexedModel[];
}

export function buildCylinderSummaries(all: IndexedModel[]): HardwareGroupSummary[] {
  const order = ['单缸', '双缸', '三缸', '四缸', '六缸及以上'];
  const buckets = new Map<string, IndexedModel[]>();
  for (const k of order) buckets.set(k, []);
  for (const it of all) {
    const k = classifyCylinder(it.spec?.cyl);
    if (buckets.has(k)) buckets.get(k)!.push(it);
  }
  return order.map((label) => {
    const list = buckets.get(label) || [];
    const priced = list
      .filter((x) => x.model.priceMin != null)
      .sort((a, b) => (a.model.priceMin ?? Infinity) - (b.model.priceMin ?? Infinity));
    return {
      label,
      count: list.length,
      cheapest: priced[0] ?? null,
      topModels: priced.slice(0, 6),
    };
  });
}

export function buildDriveSpotlights(all: IndexedModel[]): {
  belt: IndexedModel[];
  shaft: IndexedModel[];
  fullTech: IndexedModel[];
} {
  const belt = all
    .filter((x) => /皮带/.test(String(x.spec?.drive || '')))
    .sort((a, b) => (a.model.priceMin ?? Infinity) - (b.model.priceMin ?? Infinity));
  const shaft = all
    .filter((x) => /轴/.test(String(x.spec?.drive || '')))
    .sort((a, b) => (a.model.priceMin ?? Infinity) - (b.model.priceMin ?? Infinity));
  const fullTech = all
    .filter(
      (x) =>
        hasSpecFeature(x.spec?.tcs) &&
        hasSpecFeature(x.spec?.qs) &&
        hasSpecFeature(x.spec?.cruise),
    )
    .sort((a, b) => (a.model.priceMin ?? Infinity) - (b.model.priceMin ?? Infinity));
  return { belt, shaft, fullTech };
}

// 4. Deterministic Step-by-Step Selection Wizard
export interface WizardAnswers {
  budget: 'any' | 'lt2' | '2-3' | '3-5' | 'gte5';
  heightCm: number;
  usage: 'any' | 'commute' | 'sport' | 'touring' | 'cruiser';
  mustHave: 'none' | 'tcs' | 'cruise' | 'qs' | 'lowWeight';
}

export interface WizardTraceStep {
  title: string;
  detail: string;
  remaining: number;
}

export interface WizardRecommendation {
  item: IndexedModel;
  reasons: string[];
  score: number;
}

export function runSelectionWizard(
  brands: Brand[],
  specs: SpecsData | null,
  answers: WizardAnswers,
): { trace: WizardTraceStep[]; recommendations: WizardRecommendation[] } {
  const all = flattenOfficialModels(brands, specs);
  const trace: WizardTraceStep[] = [];

  // Step 1: Budget
  let pool = all;
  if (answers.budget !== 'any') {
    pool = pool.filter((x) => {
      const p = x.model.priceMin;
      if (p == null) return false;
      if (answers.budget === 'lt2') return p < 20000;
      if (answers.budget === '2-3') return p >= 20000 && p < 30000;
      if (answers.budget === '3-5') return p >= 30000 && p < 50000;
      return p >= 50000;
    });
  }
  trace.push({
    title: '步骤 1 · 预算区间过滤',
    detail:
      answers.budget === 'any'
        ? '不限预算，保留全库官方在售车型'
        : `按目标预算筛选（${{ lt2: '2万以内', '2-3': '2–3万', '3-5': '3–5万', gte5: '5万以上' }[answers.budget]}）`,
    remaining: pool.length,
  });

  // Step 2: Seat height fit
  const fit = calcRiderFit(answers.heightCm, 'tiptoe');
  const seatFiltered = pool.filter((x) => {
    const seat = parseNum(x.spec?.seat);
    return seat == null || seat <= fit.comfortableMaxSeatMm;
  });
  if (seatFiltered.length > 0) pool = seatFiltered;
  trace.push({
    title: '步骤 2 · 身高与座高适配',
    detail: `身高 ${answers.heightCm}cm，优先座高 ≤ ${fit.comfortableMaxSeatMm}mm 车型`,
    remaining: pool.length,
  });

  // Step 3: Usage / riding style
  const usageMap: Record<WizardAnswers['usage'], string[]> = {
    any: [],
    commute: ['踏板', '街车', '复古'],
    sport: ['仿赛', '街车'],
    touring: ['拉力ADV', '旅行'],
    cruiser: ['巡航', '复古'],
  };
  if (answers.usage !== 'any') {
    const types = usageMap[answers.usage];
    const next = pool.filter((x) => types.includes(x.model.type));
    if (next.length > 0) pool = next;
  }
  trace.push({
    title: '步骤 3 · 骑行场景匹配',
    detail:
      answers.usage === 'any'
        ? '全车型类别参与评分'
        : `聚焦 ${usageMap[answers.usage].join(' / ')} 车型`,
    remaining: pool.length,
  });

  // Step 4: Must-have tech / weight
  if (answers.mustHave !== 'none') {
    const next = pool.filter((x) => {
      if (answers.mustHave === 'tcs') return hasSpecFeature(x.spec?.tcs);
      if (answers.mustHave === 'cruise') return hasSpecFeature(x.spec?.cruise);
      if (answers.mustHave === 'qs') return hasSpecFeature(x.spec?.qs);
      const w = parseNum(x.spec?.weight);
      return w != null && w <= 185;
    });
    if (next.length > 0) pool = next;
  }
  trace.push({
    title: '步骤 4 · 必选配置与综合打分',
    detail:
      answers.mustHave === 'none'
        ? '综合动力推重比、电控完整度与价格竞争力排序'
        : `优先满足「${{ tcs: '标配 TCS', cruise: '定速巡航', qs: '快速换挡', lowWeight: '轻量化 ≤185kg' }[answers.mustHave]}」`,
    remaining: pool.length,
  });

  // Rank candidates
  const scored: WizardRecommendation[] = pool.map((item) => {
    const s = item.spec;
    const pw = powerToWeight(s) ?? 0;
    const seat = parseNum(s?.seat);
    const tank = parseNum(s?.tank);
    const weight = parseNum(s?.weight);
    let score = pw * 2.2;
    const reasons: string[] = [];

    if (seat != null && seat <= fit.idealMaxSeatMm) {
      score += 12;
      reasons.push(`座高 ${seat}mm 轻松着地`);
    }
    if (hasSpecFeature(s?.tcs)) {
      score += 8;
      reasons.push('带 TCS 牵引力控制');
    }
    if (hasSpecFeature(s?.qs)) {
      score += 7;
      reasons.push('支持快速换挡');
    }
    if (hasSpecFeature(s?.cruise)) {
      score += 7;
      reasons.push('配备定速巡航');
    }
    if (answers.usage === 'touring' && tank != null && tank >= 17) {
      score += 12;
      reasons.push(`${tank}L 大油箱续航强`);
    }
    if (weight != null && weight <= 185) {
      score += 6;
      reasons.push(`整备仅 ${weight}kg 好操控`);
    }
    if (pw >= 22) {
      reasons.push(`推重比 ${pw} kW/100kg`);
    }
    if (reasons.length === 0 && item.model.cc) {
      reasons.push(`${item.model.cc}cc ${item.model.type}`);
    }

    return { item, reasons: reasons.slice(0, 3), score };
  });

  scored.sort((a, b) => b.score - a.score);
  return { trace, recommendations: scored.slice(0, 3) };
}

// 5. Touring Range Estimator & Hexagonal Radar Scores
export function estimateRangeKm(
  tankL: number | null | undefined,
  cc: number | null | undefined,
): { minKm: number; maxKm: number } | null {
  if (!tankL || tankL <= 0 || !cc || cc <= 0) return null;
  // Typical L/100km range by displacement class
  let lowL100 = 3.2;
  let highL100 = 4.0;
  if (cc >= 1000) {
    lowL100 = 5.4;
    highL100 = 6.8;
  } else if (cc >= 700) {
    lowL100 = 4.5;
    highL100 = 5.6;
  } else if (cc >= 400) {
    lowL100 = 3.8;
    highL100 = 4.8;
  }
  return {
    minKm: Math.round((tankL / highL100) * 100),
    maxKm: Math.round((tankL / lowL100) * 100),
  };
}

export interface RadarAxis {
  key: string;
  label: string;
}

export const RADAR_AXES: RadarAxis[] = [
  { key: 'kw', label: '最大功率' },
  { key: 'nm', label: '最大扭矩' },
  { key: 'pw', label: '推重比' },
  { key: 'light', label: '轻量化' },
  { key: 'tank', label: '油箱续航' },
  { key: 'price', label: '价格友好' },
];

export function computeRadarScores(
  items: { model: MotoModel; spec: ModelSpec | null }[],
): number[][] {
  const raw = items.map((x) => {
    const kw = typeof x.spec?.kw === 'number' ? x.spec.kw : null;
    const nm = typeof x.spec?.nm === 'number' ? x.spec.nm : null;
    const pw = powerToWeight(x.spec);
    const weight = typeof x.spec?.weight === 'number' ? x.spec.weight : null;
    const tank = typeof x.spec?.tank === 'number' ? x.spec.tank : null;
    const price = x.model.priceMin;
    return { kw, nm, pw, weight, tank, price };
  });

  const maxOf = (vals: (number | null)[], fallback: number) => {
    const nums = vals.filter((v): v is number => v != null && v > 0);
    return nums.length ? Math.max(...nums) : fallback;
  };
  const minOf = (vals: (number | null)[], fallback: number) => {
    const nums = vals.filter((v): v is number => v != null && v > 0);
    return nums.length ? Math.min(...nums) : fallback;
  };

  const maxKw = maxOf(raw.map((r) => r.kw), 1);
  const maxNm = maxOf(raw.map((r) => r.nm), 1);
  const maxPw = maxOf(raw.map((r) => r.pw), 1);
  const minW = minOf(raw.map((r) => r.weight), 150);
  const maxTank = maxOf(raw.map((r) => r.tank), 1);
  const minPrice = minOf(raw.map((r) => r.price), 10000);

  return raw.map((r) => [
    r.kw != null ? Math.round((r.kw / maxKw) * 100) : 20,
    r.nm != null ? Math.round((r.nm / maxNm) * 100) : 20,
    r.pw != null ? Math.round((r.pw / maxPw) * 100) : 20,
    r.weight != null ? Math.min(100, Math.round((minW / r.weight) * 100)) : 20,
    r.tank != null ? Math.round((r.tank / maxTank) * 100) : 20,
    r.price != null ? Math.min(100, Math.round((minPrice / r.price) * 100)) : 20,
  ]);
}
