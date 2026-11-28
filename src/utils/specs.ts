import type { ModelSpec, SpecQuickFilter, SpecsData } from '../types/moto';

export interface SpecRowDef {
  k: string;
  l: string;
  u?: string;
  best?: 'max' | 'min';
  sub?: string;
  subPre?: string;
  digits?: number;
  calc?: (s: ModelSpec) => number | null;
}

export interface SpecGroupDef {
  g: string;
  rows: SpecRowDef[];
}

export const SPEC_GROUPS: SpecGroupDef[] = [
  {
    g: '动力 / 传动',
    rows: [
      { k: 'kw', l: '最大功率', u: 'kW', best: 'max', sub: 'kwRpm', subPre: '@' },
      { k: 'nm', l: '最大扭矩', u: 'N·m', best: 'max', sub: 'nmRpm', subPre: '@' },
      {
        k: 'pw',
        l: '推重比',
        u: 'kW/100kg',
        best: 'max',
        digits: 2,
        calc: (s) => (s.kw && s.weight ? (s.kw / s.weight) * 100 : null),
      },
      { k: 'cyl', l: '气缸结构' },
      { k: 'cmp', l: '压缩比' },
      { k: 'cool', l: '冷却方式' },
      { k: 'gear', l: '变速器' },
      { k: 'clutch', l: '离合器' },
      { k: 'drive', l: '传动方式' },
    ],
  },
  {
    g: '尺寸 / 重量',
    rows: [
      { k: 'lwh', l: '长×宽×高', u: 'mm' },
      { k: 'seat', l: '座高', u: 'mm', best: 'min' },
      { k: 'wb', l: '轴距', u: 'mm' },
      { k: 'tank', l: '油箱容量', u: 'L', best: 'max' },
      { k: 'weight', l: '整备质量', u: 'kg', best: 'min' },
      { k: 'clearance', l: '最小离地间隙', u: 'mm' },
      { k: 'frame', l: '车架' },
    ],
  },
  {
    g: '底盘 / 制动',
    rows: [
      { k: 'suspF', l: '前悬挂' },
      { k: 'suspR', l: '后悬挂' },
      { k: 'brkF', l: '前制动' },
      { k: 'brkR', l: '后制动' },
      { k: 'tireF', l: '前轮胎' },
      { k: 'tireR', l: '后轮胎' },
    ],
  },
  {
    g: '电控 / 配置',
    rows: [
      { k: 'abs', l: 'ABS' },
      { k: 'tcs', l: '牵引力控制' },
      { k: 'qs', l: '快速换挡' },
      { k: 'cruise', l: '定速巡航' },
      { k: 'tpms', l: '胎压监测' },
      { k: 'keyless', l: '无钥匙启动' },
      { k: 'dash', l: '仪表' },
    ],
  },
];

export const SPEC_QUICK_FILTERS: { key: SpecQuickFilter; label: string; tip: string }[] = [
  { key: 'tcs', label: '标配 TCS', tip: '配备牵引力控制系统' },
  { key: 'qs', label: '快速换挡', tip: '标配或支持双向/升挡快排' },
  { key: 'cruise', label: '定速巡航', tip: '标配定速巡航' },
  { key: 'lowSeat', label: '低座高 ≤780mm', tip: '座高不超过 780mm，新手/小个子友好' },
  { key: 'light', label: '轻量化 ≤185kg', tip: '整备质量不超过 185kg' },
  { key: 'bigTank', label: '大油箱 ≥18L', tip: '油箱容量不少于 18L，适合摩旅续航' },
];

export function powerToWeight(s: ModelSpec | null): number | null {
  if (!s || typeof s.kw !== 'number' || typeof s.weight !== 'number' || s.weight <= 0) return null;
  return Number(((s.kw / s.weight) * 100).toFixed(2));
}

export function specOf(specs: SpecsData | null, brandName: string, modelName: string): ModelSpec | null {
  if (!specs?.models) return null;
  return specs.models[`${brandName}|${modelName}`] ?? null;
}

export function specVal(s: ModelSpec | null, row: SpecRowDef): string | number | null {
  if (!s) return null;
  if (row.calc) {
    const v = row.calc(s);
    return v == null || Number.isNaN(v) ? null : v;
  }
  const v = s[row.k];
  if (v === undefined || v === null || v === '—' || v === '-' || v === '') return null;
  if (typeof v === 'number' || typeof v === 'string') return v;
  return String(v);
}

function hasFeature(val: unknown): boolean {
  if (!val) return false;
  const str = String(val).trim();
  if (!str || str === '无' || str === '—' || str === '-' || str.startsWith('未')) return false;
  return true;
}

function parseFirstNum(val: unknown): number | null {
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (!val) return null;
  const m = String(val).match(/\d+(?:\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

export function matchesSpecFlags(spec: ModelSpec | null, flags: SpecQuickFilter[]): boolean {
  if (!flags.length) return true;
  if (!spec) return false;
  for (const flag of flags) {
    if (flag === 'abs' && !hasFeature(spec.abs)) return false;
    if (flag === 'tcs' && !hasFeature(spec.tcs)) return false;
    if (flag === 'qs' && !hasFeature(spec.qs)) return false;
    if (flag === 'cruise' && !hasFeature(spec.cruise)) return false;
    if (flag === 'lowSeat') {
      const seat = parseFirstNum(spec.seat);
      if (seat == null || seat > 780) return false;
    }
    if (flag === 'light') {
      const weight = parseFirstNum(spec.weight);
      if (weight == null || weight > 185) return false;
    }
    if (flag === 'bigTank') {
      const tank = parseFirstNum(spec.tank);
      if (tank == null || tank < 18) return false;
    }
  }
  return true;
}
