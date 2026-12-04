import { describe, expect, it } from 'vitest';
import type { Brand, SpecsData } from '../../types/moto';
import {
  buildCylinderSummaries,
  buildDriveSpotlights,
  calcRiderFit,
  classifySeatFit,
  computeRadarScores,
  estimateRangeKm,
  findPriceTwins,
  flattenOfficialModels,
  runSelectionWizard,
} from '../insights';

const BRANDS: Brand[] = [
  {
    id: 'cfmoto',
    name: '春风',
    nameEn: 'CFMOTO',
    company: '春风动力',
    category: '国产自主',
    subCategory: '国产头部',
    group: '国产头部',
    marketStatus: 'official',
    website: null,
    logo: { file: null, status: 'missing', source: null, note: null },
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
        source: 'https://example.com/1',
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
        source: 'https://example.com/2',
        bucket: '700-999cc',
        note: null,
      },
    ],
  },
  {
    id: 'qjmotor',
    name: '钱江',
    nameEn: 'QJMOTOR',
    company: '钱江摩托',
    category: '国产自主',
    subCategory: '国产头部',
    group: '国产头部',
    marketStatus: 'official',
    website: null,
    logo: { file: null, status: 'missing', source: null, note: null },
    logoDark: false,
    modelCount: 1,
    uncertain: [],
    sources: [],
    note: '',
    models: [
      {
        name: '赛421',
        cc: 421,
        type: '仿赛',
        price: '28999元',
        priceMin: 28999,
        priceMax: 28999,
        priceFrom: false,
        priceUnit: '元',
        source: 'https://example.com/3',
        bucket: '400-699cc',
        note: null,
      },
    ],
  },
];

const SPECS: SpecsData = {
  meta: { asOf: '2026-11-23', source: 'test', totalModels: 3 },
  models: {
    '春风|450SR': { kw: 37, nm: 39, weight: 168, seat: 795, tank: 14, cyl: '双缸', drive: '链条传动', tcs: '标配', qs: '无', cruise: '无' },
    '春风|800MT': { kw: 70, nm: 77, weight: 231, seat: 825, tank: 19, cyl: '双缸', drive: '链条传动', tcs: '标配', qs: '标配双向', cruise: '标配' },
    '钱江|赛421': { kw: 57, nm: 39, weight: 177, seat: 790, tank: 16, cyl: '四缸 直列', drive: '链条传动', tcs: '标配', qs: '标配', cruise: '无' },
  },
};

describe('insights engine', () => {
  it('calculates rider fit seat height thresholds', () => {
    const fit = calcRiderFit(170, 'flat');
    expect(fit.inseamMm).toBe(765);
    expect(classifySeatFit(740, fit)).toBe('ideal');
    expect(classifySeatFit(820, fit)).toBe('tall');
  });

  it('finds same-price rivals and computes inline spec diffs', () => {
    const twins = findPriceTwins(BRANDS, SPECS, BRANDS[0], BRANDS[0].models[0], 3);
    expect(twins.length).toBe(1);
    expect(twins[0].item.model.name).toBe('赛421');
    expect(twins[0].kwDiff).toBe(20);
    expect(twins[0].extraFeatures).toContain('快排');
  });

  it('groups cylinders and full-tech models', () => {
    const all = flattenOfficialModels(BRANDS, SPECS);
    const cyls = buildCylinderSummaries(all);
    const fourCyl = cyls.find((c) => c.label === '四缸');
    expect(fourCyl?.count).toBe(1);
    expect(fourCyl?.cheapest?.model.name).toBe('赛421');

    const { fullTech } = buildDriveSpotlights(all);
    expect(fullTech.length).toBe(1);
    expect(fullTech[0].model.name).toBe('800MT');
  });

  it('runs 4-step wizard, estimates range, and computes 6-axis radar scores', () => {
    const wiz = runSelectionWizard(BRANDS, SPECS, {
      budget: '2-3',
      heightCm: 175,
      usage: 'sport',
      mustHave: 'tcs',
    });
    expect(wiz.trace.length).toBe(4);
    expect(wiz.recommendations.length).toBe(2);

    const rg = estimateRangeKm(16, 421);
    expect(rg).not.toBeNull();
    expect(rg!.maxKm).toBeGreaterThan(rg!.minKm);

    const scores = computeRadarScores([
      { model: BRANDS[0].models[0], spec: SPECS.models['春风|450SR'] },
      { model: BRANDS[1].models[0], spec: SPECS.models['钱江|赛421'] },
    ]);
    expect(scores[0].length).toBe(6);
    expect(scores[1][0]).toBe(100);
  });
});
