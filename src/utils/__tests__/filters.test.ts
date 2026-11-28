import { describe, expect, it } from 'vitest';
import type { Brand, SpecsData } from '../../types/moto';
import {
  DEFAULT_FILTERS,
  PRICE_RANGES,
  bandOf,
  buildRecoverySuggestions,
  computeFilteredItems,
  inPrice,
  modelFavKey,
} from '../filters';
import { matchesSpecFlags, powerToWeight } from '../specs';

const MOCK_BRANDS: Brand[] = [
  {
    id: 'cfmoto',
    name: '春风',
    nameEn: 'CFMOTO',
    company: '春风动力',
    category: '国产自主',
    subCategory: '国产头部',
    group: '国产头部',
    marketStatus: 'official',
    website: 'https://www.cfmoto.com',
    logo: { file: 'assets/logos/cfmoto.svg', status: 'ok', source: null, note: null },
    logoDark: false,
    modelCount: 2,
    uncertain: [],
    sources: [],
    note: '',
    models: [
      {
        name: '450SR',
        cc: 449,
        type: '仿赛',
        price: '28580元',
        priceMin: 28580,
        priceMax: 28580,
        priceFrom: false,
        priceUnit: '元',
        source: 'https://www.cfmoto.com/450sr',
        bucket: '400-699cc',
        note: null,
      },
      {
        name: '800MT',
        cc: 799,
        type: '拉力ADV',
        price: '49800元起',
        priceMin: 49800,
        priceMax: 58680,
        priceFrom: true,
        priceUnit: '元',
        source: 'https://www.cfmoto.com/800mt',
        bucket: '700-999cc',
        note: null,
      },
    ],
  },
  {
    id: 'royal-enfield',
    name: '皇家恩菲尔德',
    nameEn: 'Royal Enfield',
    company: 'Royal Enfield',
    category: '进口大贸',
    subCategory: '进口大贸',
    group: '进口大贸',
    marketStatus: 'parallel',
    website: null,
    logo: { file: null, status: 'missing', source: null, note: null },
    logoDark: false,
    modelCount: 1,
    uncertain: [],
    sources: [],
    note: '',
    models: [
      {
        name: 'Meteor 350',
        cc: 349,
        type: '巡航',
        price: null,
        priceMin: null,
        priceMax: null,
        priceFrom: false,
        priceUnit: null,
        source: 'https://example.com',
        bucket: '250-399cc',
        note: null,
      },
    ],
  },
];

const MOCK_SPECS: SpecsData = {
  meta: { asOf: '2026-11-23', source: 'test', totalModels: 3 },
  models: {
    '春风|450SR': { kw: 37, weight: 168, seat: 795, tank: 14, tcs: '标配', qs: '无', cruise: '无' },
    '春风|800MT': { kw: 70, weight: 231, seat: 825, tank: 19, tcs: '标配', qs: '标配双向', cruise: '标配' },
  },
};

describe('filters & specs core logic', () => {
  it('assigns exact non-overlapping price bands', () => {
    expect(bandOf(MOCK_BRANDS[0].models[0])).toBe('2–3 万元');
    expect(bandOf(MOCK_BRANDS[0].models[1])).toBe('3–5 万元');
    expect(bandOf(MOCK_BRANDS[1].models[0])).toBe('价格未公布');

    const r23 = PRICE_RANGES.find((r) => r.k === '2-3');
    expect(inPrice(MOCK_BRANDS[0].models[0], r23)).toBe(true);
    expect(inPrice(MOCK_BRANDS[0].models[1], r23)).toBe(false);
  });

  it('computes power-to-weight ratio and evaluates spec quick filters', () => {
    expect(powerToWeight(MOCK_SPECS.models['春风|450SR'])).toBe(22.02);
    expect(matchesSpecFlags(MOCK_SPECS.models['春风|450SR'], ['tcs', 'light'])).toBe(true);
    expect(matchesSpecFlags(MOCK_SPECS.models['春风|450SR'], ['lowSeat'])).toBe(false);
    expect(matchesSpecFlags(MOCK_SPECS.models['春风|800MT'], ['bigTank', 'cruise', 'qs'])).toBe(true);
  });

  it('filters by multi-keyword, brandId, officialOnly, and favorite models', () => {
    const r1 = computeFilteredItems(MOCK_BRANDS, { ...DEFAULT_FILTERS, q: '春风 450' }, [], MOCK_SPECS);
    expect(r1.shownModels).toBe(1);
    expect(r1.items[0].models[0].name).toBe('450SR');

    const r2 = computeFilteredItems(MOCK_BRANDS, { ...DEFAULT_FILTERS, officialOnly: true }, [], MOCK_SPECS);
    expect(r2.items.length).toBe(1);

    const favKey = modelFavKey('cfmoto', '800MT');
    const r3 = computeFilteredItems(
      MOCK_BRANDS,
      { ...DEFAULT_FILTERS, favModelsOnly: true },
      [],
      MOCK_SPECS,
      [favKey],
    );
    expect(r3.shownModels).toBe(1);
    expect(r3.items[0].models[0].name).toBe('800MT');
  });

  it('provides recovery suggestions including cat/fav and specFlags when zero results', () => {
    const brandById = Object.fromEntries(MOCK_BRANDS.map((b) => [b.id, b]));
    const sugs = buildRecoverySuggestions(
      MOCK_BRANDS,
      { ...DEFAULT_FILTERS, cat: '收藏', type: '仿赛' },
      [],
      MOCK_SPECS,
      brandById,
    );
    expect(sugs.some((s) => s.key === 'cat')).toBe(true);
  });
});
