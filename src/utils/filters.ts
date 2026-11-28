import type { Brand, CompareRef, DashboardData, FilterState, MotoModel, SpecQuickFilter, SpecsData } from '../types/moto';
import { matchesSpecFlags, specOf } from './specs';

export const CATS = ['国产自主', '合资及台系', '进口大贸'] as const;

export const CAT_COLOR: Record<string, string> = {
  国产自主: 'var(--dom)',
  合资及台系: 'var(--jv)',
  进口大贸: 'var(--imp)',
};

export const BUCKETS = ['250-399cc', '400-699cc', '700-999cc', '1000cc以上', '未标注'] as const;

export const BUCKET_COLOR = [
  'var(--pc-ff4a1f)',
  'var(--pc-ffb224)',
  'var(--pc-2fd6a3)',
  'var(--pc-4d9fff)',
  'var(--pc-b78cff)',
];

export const TYPE_COLOR: Record<string, string> = {
  巡航: 'var(--pc-ff4a1f)',
  街车: 'var(--pc-4d9fff)',
  拉力ADV: 'var(--pc-2fd6a3)',
  仿赛: 'var(--pc-ff5c5c)',
  踏板: 'var(--pc-ffb224)',
  复古: 'var(--pc-b78cff)',
  旅行: 'var(--pc-59c2e6)',
  越野: 'var(--pc-8bd450)',
  边三轮: 'var(--pc-f2789f)',
  倒三轮: 'var(--pc-c9a26b)',
  其他: 'var(--pc-9aa5b5)',
};

export interface PriceRange {
  k: string;
  label: string;
  lo?: number;
  hi?: number;
}

export const PRICE_RANGES: PriceRange[] = [
  { k: 'lt1', label: '1 万元以下', lo: 0, hi: 10000 },
  { k: '1-2', label: '1–2 万元', lo: 10000, hi: 20000 },
  { k: '2-3', label: '2–3 万元', lo: 20000, hi: 30000 },
  { k: '3-5', label: '3–5 万元', lo: 30000, hi: 50000 },
  { k: 'gte5', label: '5 万元以上', lo: 50000, hi: Infinity },
  { k: 'none', label: '价格未公布' },
];

export const RANGE_BY_KEY: Record<string, PriceRange> = Object.fromEntries(
  PRICE_RANGES.map((r) => [r.k, r]),
);

export const DEFAULT_FILTERS: FilterState = {
  q: '',
  cat: '全部',
  brandId: '',
  bucket: '',
  type: '',
  price: '',
  officialOnly: false,
  favModelsOnly: false,
  sort: 'default',
  view: 'brands',
  specFlags: [],
};

export interface ScenarioPreset {
  id: string;
  label: string;
  desc: string;
  patch: Partial<FilterState>;
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'beginner',
    label: '新手友好',
    desc: '250-399cc · 低座高 ≤780mm · 标配 TCS',
    patch: { ...DEFAULT_FILTERS, bucket: '250-399cc', specFlags: ['lowSeat', 'tcs'], sort: 'price-asc', view: 'models' },
  },
  {
    id: 'touring',
    label: '摩旅续航',
    desc: '大油箱 ≥18L · 定速巡航 · 按价格排序',
    patch: { ...DEFAULT_FILTERS, specFlags: ['bigTank', 'cruise'], sort: 'price-asc', view: 'models' },
  },
  {
    id: 'performance',
    label: '性能钢炮',
    desc: '按推重比（kW/100kg）从高到低排',
    patch: { ...DEFAULT_FILTERS, officialOnly: true, sort: 'pw-desc', view: 'models' },
  },
  {
    id: 'value-cc',
    label: '3万内大排量',
    desc: '2–3 万区间按排量从大到小',
    patch: { ...DEFAULT_FILTERS, price: '2-3', sort: 'cc-desc', view: 'models' },
  },
];

export function modelFavKey(brandId: string, modelName: string): string {
  return `${brandId}|${modelName}`;
}

export function inPrice(m: MotoModel, r: PriceRange | undefined): boolean {
  if (!r) return true;
  if (r.k === 'none') return !m.price;
  if (!m.price || m.priceMin == null) return false;
  if (r.hi === Infinity) return m.priceMin >= (r.lo ?? 0);
  return m.priceMin >= (r.lo ?? 0) && m.priceMin < (r.hi ?? Infinity);
}

export function bandOf(m: MotoModel): string {
  if (m.priceMin == null) return '价格未公布';
  for (const r of PRICE_RANGES) {
    if (r.k === 'none') continue;
    if (inPrice(m, r)) return r.label;
  }
  return '价格未公布';
}

export function fmtWan(yuan: number): string {
  return `${(yuan / 10000).toFixed(2)} 万`;
}

export function tokenize(q: string): string[] {
  return q.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

export function matchBrand(b: Brand, token: string): boolean {
  return [b.name, b.nameEn, b.company, b.group, b.subCategory || '']
    .join(' ')
    .toLowerCase()
    .includes(token);
}

export function matchModel(m: MotoModel, token: string): boolean {
  return `${m.name} ${m.type || ''} ${m.note || ''}`.toLowerCase().includes(token);
}

export function cmpNullLast(x: number | null | undefined, y: number | null | undefined, dir: 1 | -1): number {
  if (x == null && y == null) return 0;
  if (x == null) return 1;
  if (y == null) return -1;
  return dir * (x - y);
}

export interface FilteredBrandItem {
  b: Brand;
  models: MotoModel[];
}

export function computeFilteredItems(
  brands: Brand[],
  filters: FilterState,
  favs: string[],
  specs: SpecsData | null,
  favModels: string[] = [],
): { toks: string[]; items: FilteredBrandItem[]; shownModels: number } {
  const toks = tokenize(filters.q);
  const hasModelFilter =
    Boolean(filters.bucket) ||
    Boolean(filters.type) ||
    Boolean(filters.price) ||
    filters.favModelsOnly ||
    filters.specFlags.length > 0;

  const items: FilteredBrandItem[] = [];
  for (const b of brands) {
    if (filters.officialOnly && b.marketStatus === 'parallel') continue;
    if (filters.brandId && b.id !== filters.brandId) continue;
    if (filters.cat === '收藏') {
      if (!favs.includes(b.id)) continue;
    } else if (filters.cat !== '全部' && b.category !== filters.cat) {
      continue;
    }

    const rest = toks.filter((t) => !matchBrand(b, t));
    const models = b.models.filter((m) => {
      if (filters.favModelsOnly && !favModels.includes(modelFavKey(b.id, m.name))) return false;
      if (filters.bucket && m.bucket !== filters.bucket) return false;
      if (filters.type && m.type !== filters.type) return false;
      if (filters.price && !inPrice(m, RANGE_BY_KEY[filters.price])) return false;
      if (filters.specFlags.length > 0 && !matchesSpecFlags(specOf(specs, b.name, m.name), filters.specFlags)) {
        return false;
      }
      for (const t of rest) {
        if (!matchModel(m, t)) return false;
      }
      return true;
    });

    if (rest.length > 0 && models.length === 0) continue;
    if (rest.length === 0 && hasModelFilter && models.length === 0) continue;
    items.push({ b, models });
  }

  return {
    toks,
    items,
    shownModels: items.reduce((acc, x) => acc + x.models.length, 0),
  };
}

export interface RecoverySuggestion {
  key: string;
  label: string;
  patch: Partial<FilterState>;
  brands: number;
  models: number;
}

/** Fix Bug #6: include cat, brandId, and specFlags in zero-result recovery suggestions */
export function buildRecoverySuggestions(
  brands: Brand[],
  filters: FilterState,
  favs: string[],
  specs: SpecsData | null,
  brandById: Record<string, Brand>,
  favModels: string[] = [],
): RecoverySuggestion[] {
  const candidates: { key: string; label: string; patch: Partial<FilterState> }[] = [];
  if (filters.q.trim()) candidates.push({ key: 'q', label: `清空搜索「${filters.q.trim()}」`, patch: { q: '' } });
  if (filters.favModelsOnly) {
    candidates.push({ key: 'favModelsOnly', label: '退出「♥ 收藏车型」查看全部车型', patch: { favModelsOnly: false } });
  }
  if (filters.brandId) {
    const bn = brandById[filters.brandId]?.name || filters.brandId;
    candidates.push({ key: 'brandId', label: `取消限定品牌「${bn}」`, patch: { brandId: '' } });
  }
  if (filters.cat !== '全部') {
    candidates.push({
      key: 'cat',
      label: filters.cat === '收藏' ? '退出「★ 收藏」查看全部品牌' : `去掉圈层「${filters.cat}」`,
      patch: { cat: '全部' },
    });
  }
  if (filters.price) {
    candidates.push({
      key: 'price',
      label: `去掉价格档「${RANGE_BY_KEY[filters.price]?.label || filters.price}」`,
      patch: { price: '' },
    });
  }
  if (filters.type) candidates.push({ key: 'type', label: `去掉类别「${filters.type}」`, patch: { type: '' } });
  if (filters.bucket) candidates.push({ key: 'bucket', label: `去掉排量段「${filters.bucket}」`, patch: { bucket: '' } });
  if (filters.specFlags.length) {
    candidates.push({ key: 'specFlags', label: '清空电控/座高/重量/油箱筛选', patch: { specFlags: [] } });
  }
  if (filters.officialOnly) {
    candidates.push({ key: 'officialOnly', label: '包含平行进口车型', patch: { officialOnly: false } });
  }

  const out: RecoverySuggestion[] = [];
  for (const c of candidates) {
    const next = { ...filters, ...c.patch };
    const r = computeFilteredItems(brands, next, favs, specs, favModels);
    if (r.items.length > 0 && r.shownModels > 0) {
      out.push({ ...c, brands: r.items.length, models: r.shownModels });
    }
  }
  return out;
}

export function exportFilteredCsv(
  items: FilteredBrandItem[],
  filters: FilterState,
  specs: SpecsData | null,
): number {
  const rows: (string | number)[][] = [
    ['品牌', '英文名', '型号', '排量(cc)', '排量段', '车身类别', '指导价', '起售价(元)', '价格档', '最大功率(kW)', '最大扭矩(N·m)', '整备质量(kg)', '座高(mm)', '渠道', '核实来源'],
  ];
  let count = 0;
  for (const x of items) {
    const b = x.b;
    for (const m of x.models) {
      const s = specOf(specs, b.name, m.name);
      rows.push([
        b.name,
        b.nameEn || '',
        m.name,
        m.cc ?? '',
        m.bucket || '',
        m.type || '',
        m.price || '',
        m.priceMin ?? '',
        bandOf(m),
        s?.kw ?? '',
        s?.nm ?? '',
        s?.weight ?? '',
        s?.seat ?? '',
        b.marketStatus === 'parallel' ? '平行进口' : '官方渠道',
        m.source || '',
      ]);
      count++;
    }
  }
  const q = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = '\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n');
  const parts: string[] = [];
  if (filters.cat !== '全部') parts.push(filters.cat);
  if (filters.type) parts.push(filters.type);
  if (filters.price) parts.push(RANGE_BY_KEY[filters.price]?.label || filters.price);
  if (filters.bucket) parts.push(filters.bucket);
  if (filters.q.trim()) parts.push(`搜${filters.q.trim()}`);
  const filename = `moto-250cc-${parts.length ? parts.join('-') : '全部'}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 600);
  return count;
}

export function parseInitialUrlState(
  data: DashboardData,
): { filters: FilterState; cmp: CompareRef[]; drawerBrandId: string | null; modelRef: CompareRef | null } {
  const filters: FilterState = { ...DEFAULT_FILTERS, specFlags: [] };
  const cmp: CompareRef[] = [];
  let drawerBrandId: string | null = null;
  let modelRef: CompareRef | null = null;
  try {
    // Support clean /brand/:id SEO route
    const brandPathMatch = window.location.pathname.match(/\/brand\/([a-z0-9-]+)\/?$/i);
    if (brandPathMatch && data.brands.some((b) => b.id === brandPathMatch[1])) {
      drawerBrandId = brandPathMatch[1];
    }
    const sp = new URLSearchParams(window.location.search);
    const q = sp.get('q');
    if (q) filters.q = q.slice(0, 60);
    const cat = sp.get('cat');
    if (cat && ['全部', '收藏', '国产自主', '合资及台系', '进口大贸'].includes(cat)) filters.cat = cat;
    const brandId = sp.get('brand');
    if (brandId && data.brands.some((b) => b.id === brandId)) filters.brandId = brandId;
    const drawer = sp.get('drawer');
    if (drawer && data.brands.some((b) => b.id === drawer)) drawerBrandId = drawer;
    const modelParam = sp.get('model');
    if (modelParam) {
      const [bid, idxStr] = modelParam.split(':');
      const idx = Number(idxStr);
      const brand = data.brands.find((x) => x.id === bid);
      if (brand && Number.isInteger(idx) && idx >= 0 && idx < brand.models.length) {
        modelRef = { brandId: bid, modelIndex: idx };
      }
    }
    const t = sp.get('type');
    if (t && Object.prototype.hasOwnProperty.call(data.stats.byType, t)) filters.type = t;
    const b = sp.get('bucket');
    if (b && Object.prototype.hasOwnProperty.call(data.stats.byBucket, b)) filters.bucket = b;
    const pr = sp.get('price');
    if (pr && RANGE_BY_KEY[pr]) filters.price = pr;
    const sort = sp.get('sort') as FilterState['sort'] | null;
    if (sort && ['default', 'count', 'price-asc', 'price-desc', 'cc-asc', 'cc-desc', 'kw-desc', 'pw-desc', 'name'].includes(sort)) {
      filters.sort = sort;
    }
    if (sp.get('view') === 'models') filters.view = 'models';
    if (sp.get('official') === '1') filters.officialOnly = true;
    if (sp.get('favm') === '1') filters.favModelsOnly = true;
    const sf = sp.get('spec');
    if (sf) {
      const valid: SpecQuickFilter[] = ['abs', 'tcs', 'qs', 'cruise', 'lowSeat', 'light', 'bigTank'];
      filters.specFlags = sf.split(',').filter((x): x is SpecQuickFilter => valid.includes(x as SpecQuickFilter));
    }
    const cmpParam = sp.get('cmp');
    if (cmpParam) {
      for (const pair of cmpParam.split(',').slice(0, 4)) {
        const [bid, idxStr] = pair.split(':');
        const idx = Number(idxStr);
        const brand = data.brands.find((x) => x.id === bid);
        if (brand && Number.isInteger(idx) && idx >= 0 && idx < brand.models.length) {
          cmp.push({ brandId: bid, modelIndex: idx });
        }
      }
    }
  } catch {
    // Ignore malformed query string
  }
  return { filters, cmp, drawerBrandId, modelRef };
}

export function syncUrlState(
  filters: FilterState,
  cmp: CompareRef[],
  drawerBrandId: string | null = null,
  modelRef: CompareRef | null = null,
): void {
  try {
    const sp = new URLSearchParams();
    if (filters.q) sp.set('q', filters.q);
    if (filters.cat !== '全部') sp.set('cat', filters.cat);
    if (filters.brandId) sp.set('brand', filters.brandId);
    if (filters.bucket) sp.set('bucket', filters.bucket);
    if (filters.type) sp.set('type', filters.type);
    if (filters.price) sp.set('price', filters.price);
    if (filters.sort !== 'default') sp.set('sort', filters.sort);
    if (filters.view !== 'brands') sp.set('view', 'models');
    if (filters.officialOnly) sp.set('official', '1');
    if (filters.favModelsOnly) sp.set('favm', '1');
    if (filters.specFlags.length) sp.set('spec', filters.specFlags.join(','));
    if (cmp.length) sp.set('cmp', cmp.map((c) => `${c.brandId}:${c.modelIndex}`).join(','));
    if (drawerBrandId) sp.set('drawer', drawerBrandId);
    if (modelRef) sp.set('model', `${modelRef.brandId}:${modelRef.modelIndex}`);
    const qs = sp.toString();
    const next = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState(null, '', next);
    }
  } catch {
    // Ignore
  }
}
