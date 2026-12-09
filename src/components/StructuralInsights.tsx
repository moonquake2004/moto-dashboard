import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { Brand, DashboardData, FilterState, MotoModel, SpecsData } from '../types/moto';
import { CAT_COLOR, PRICE_RANGES, RANGE_BY_KEY, TYPE_COLOR, inPrice } from '../utils/filters';
import { powerToWeight, specOf } from '../utils/specs';
import { SpotlightCard } from './SpotlightCard';

interface Props {
  data: DashboardData;
  specs: SpecsData | null;
  onApplyFilter: (patch: Partial<FilterState>, msg: string) => void;
  onOpenBrand: (brandId: string) => void;
  onOpenModel: (brandId: string, modelIndex: number) => void;
}

type PivotMode = 'type-price' | 'type-bucket' | 'price-bucket';
type DimKey = 'type' | 'price' | 'bucket';
type ModelScatterMetric = 'kw' | 'pw';

export function StructuralInsights({ data, specs, onApplyFilter, onOpenBrand, onOpenModel }: Props) {
  const [pivotMode, setPivotMode] = useState<PivotMode>('type-price');
  const [hoverBrandId, setHoverBrandId] = useState<string | null>(null);
  const [scatterMetric, setScatterMetric] = useState<ModelScatterMetric>('kw');
  const [scatterTypeFilter, setScatterTypeFilter] = useState<string>('');
  const [hoverModelKey, setHoverModelKey] = useState<string | null>(null);

  const officialBrands = useMemo(
    () => data.brands.filter((b) => b.marketStatus !== 'parallel'),
    [data.brands],
  );

  const typesOrder = useMemo(
    () =>
      Object.keys(data.stats.byType).sort(
        (a, b) => (data.stats.byType[b] || 0) - (data.stats.byType[a] || 0),
      ),
    [data.stats.byType],
  );

  const bucketOrder = useMemo(
    () =>
      Object.keys(data.stats.byBucket).sort((a, b) =>
        a.localeCompare(b, 'en', { numeric: true }),
      ),
    [data.stats.byBucket],
  );

  const priceBands = useMemo(() => PRICE_RANGES.filter((r) => r.k !== 'none'), []);

  const rankOf = (pred: (m: MotoModel) => boolean, topN: number) => {
    const out: { id: string; name: string; n: number }[] = [];
    for (const b of officialBrands) {
      const c = b.models.filter(pred).length;
      if (c > 0) out.push({ id: b.id, name: b.name, n: c });
    }
    out.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'zh'));
    return out.slice(0, topN);
  };

  // Pivot computation
  const pivot = useMemo(() => {
    const priceKeyOf = (m: MotoModel) => {
      for (const r of PRICE_RANGES) if (inPrice(m, r)) return r.k;
      return 'none';
    };
    const dims: Record<
      DimKey,
      {
        label: string;
        values: string[];
        get: (m: MotoModel) => string;
        desc: (v: string) => string;
      }
    > = {
      type: { label: '类别', values: typesOrder, get: (m) => m.type, desc: (v) => v },
      price: {
        label: '价格档',
        values: PRICE_RANGES.map((r) => r.k),
        get: priceKeyOf,
        desc: (v) => RANGE_BY_KEY[v]?.label || v,
      },
      bucket: { label: '排量段', values: bucketOrder, get: (m) => m.bucket, desc: (v) => v },
    };

    const pairs: Record<PivotMode, [DimKey, DimKey]> = {
      'type-price': ['type', 'price'],
      'type-bucket': ['type', 'bucket'],
      'price-bucket': ['price', 'bucket'],
    };
    const [rk, ck] = pairs[pivotMode];
    const R = dims[rk];
    const C = dims[ck];
    const matrix: Record<string, Record<string, number>> = {};
    const rowSum: Record<string, number> = {};
    const colSum: Record<string, number> = {};
    let maxC = 1;

    R.values.forEach((rv) => {
      matrix[rv] = {};
      rowSum[rv] = 0;
    });
    C.values.forEach((cv) => {
      colSum[cv] = 0;
    });

    for (const b of officialBrands) {
      for (const m of b.models) {
        const rv = R.get(m);
        const cv = C.get(m);
        if (!matrix[rv] || colSum[cv] === undefined) continue;
        matrix[rv][cv] = (matrix[rv][cv] || 0) + 1;
        rowSum[rv]++;
        colSum[cv]++;
        if (matrix[rv][cv] > maxC) maxC = matrix[rv][cv];
      }
    }

    const grand = Object.values(rowSum).reduce((a, b) => a + b, 0);
    return { rk, ck, R, C, matrix, rowSum, colSum, maxC, grand };
  }, [pivotMode, officialBrands, typesOrder, bucketOrder]);

  // Fix Bug #3: Cleanly set target dimension and reset orthogonal dimension, always setting officialOnly=true
  const applyPivotCell = (rv: string | null, cv: string | null) => {
    const patch: Partial<FilterState> = {
      type: '',
      price: '',
      bucket: '',
      brandId: '',
      officialOnly: true,
      view: 'models',
    };
    if (rv) {
      if (pivot.rk === 'type') patch.type = rv;
      if (pivot.rk === 'price') patch.price = rv;
      if (pivot.rk === 'bucket') patch.bucket = rv;
    }
    if (cv) {
      if (pivot.ck === 'type') patch.type = cv;
      if (pivot.ck === 'price') patch.price = cv;
      if (pivot.ck === 'bucket') patch.bucket = cv;
    }
    const label =
      rv && cv
        ? `${pivot.R.desc(rv)} · ${pivot.C.desc(cv)}`
        : rv
          ? `${pivot.R.desc(rv)}（全部${pivot.C.label}）`
          : cv
            ? `${pivot.C.desc(cv)}（全部${pivot.R.label}）`
            : '全部官方在售车型';
    onApplyFilter(patch, `已按「${label}」筛选`);
  };

  // Scatter plot points
  const scatter = useMemo(() => {
    const pts: { b: Brand; lp: number; hp: number; cc: number; ccLo: number; n: number }[] = [];
    for (const b of officialBrands) {
      const ps = b.models.map((m) => m.priceMin).filter((x): x is number => x != null);
      const ccs = b.models.map((m) => m.cc).filter((x): x is number => x != null);
      if (!ps.length || !ccs.length) continue;
      pts.push({
        b,
        lp: Math.min(...ps) / 10000,
        hp: Math.max(...ps) / 10000,
        cc: Math.max(...ccs),
        ccLo: Math.min(...ccs),
        n: b.models.length,
      });
    }
    return pts;
  }, [officialBrands]);

  const W = 780;
  const H = 370;
  const padL = 48;
  const padR = 18;
  const padT = 16;
  const padB = 38;
  const iw = W - padL - padR;
  const ih = H - padT - padB;
  const XMIN = 0.6;
  const XMAX = 20;
  const YMIN = 250;
  const YMAX = 2600;
  const X = (v: number) => padL + (Math.log(Math.max(v, XMIN) / XMIN) / Math.log(XMAX / XMIN)) * iw;
  const Y = (v: number) => padT + ih - (Math.log(Math.max(v, YMIN) / YMIN) / Math.log(YMAX / YMIN)) * ih;

  const hoveredPoint = hoverBrandId ? scatter.find((p) => p.b.id === hoverBrandId) : null;

  // Model-level Price × Power / Power-to-Weight scatter points
  const modelScatter = useMemo(() => {
    const pts: {
      key: string;
      b: Brand;
      m: MotoModel;
      mi: number;
      priceWan: number;
      kw: number;
      pw: number | null;
    }[] = [];
    for (const b of officialBrands) {
      b.models.forEach((m, mi) => {
        if (m.priceMin == null) return;
        if (scatterTypeFilter && m.type !== scatterTypeFilter) return;
        const s = specOf(specs, b.name, m.name);
        if (!s || typeof s.kw !== 'number' || s.kw <= 0) return;
        const pw = powerToWeight(s);
        if (scatterMetric === 'pw' && pw == null) return;
        pts.push({
          key: `${b.id}:${mi}`,
          b,
          m,
          mi,
          priceWan: m.priceMin / 10000,
          kw: s.kw,
          pw,
        });
      });
    }
    return pts;
  }, [officialBrands, specs, scatterMetric, scatterTypeFilter]);

  const mXMin = 0.8;
  const mXMax = 45;
  const mYMin = scatterMetric === 'kw' ? 10 : 8;
  const mYMax = scatterMetric === 'kw' ? 170 : 85;
  const MX = (v: number) => padL + (Math.log(Math.max(v, mXMin) / mXMin) / Math.log(mXMax / mXMin)) * iw;
  const MY = (v: number) => padT + ih - (Math.log(Math.max(v, mYMin) / mYMin) / Math.log(mYMax / mYMin)) * ih;
  const hoveredModelPt = hoverModelKey ? modelScatter.find((p) => p.key === hoverModelKey) : null;

  return (
    <section className="sec" id="rank">
      <div className="wrap">
        <div className="sec-head">
          <h2>结构洞察 · 品牌榜与交叉透视</h2>
          <div className="desc">
            按 <b className="num">{data.stats.modelCount}</b> 款官方在售聚合 · 点击榜上品牌精准筛「该品牌 + 该维度」
          </div>
        </div>

        {/* Fix Bug #2: Clicking a brand pill filters by BOTH brandId AND type/price! */}
        <div className="rk-grid">
          <SpotlightCard tilt className="panel rk-card">
            <h3>各车身类别 · 型号数 TOP3 品牌</h3>
            <div className="cs">点击具体品牌 → 精准筛出该品牌在此类别的车型</div>
            <div style={{ marginTop: 10 }}>
              {typesOrder.map((t) => {
                const tops = rankOf((m) => m.type === t, 3);
                return (
                  <div key={t} className="rk-row">
                    <div className="rk-key">{t}</div>
                    <div className="rk-list">
                      {tops.map((x, idx) => (
                        <motion.button
                          key={x.id}
                          type="button"
                          whileHover={{ y: -2, scale: 1.04 }}
                          whileTap={{ scale: 0.96 }}
                          className={`rk p${idx + 1}`}
                          onClick={() =>
                            onApplyFilter(
                              { brandId: x.id, type: t, price: '', bucket: '', officialOnly: true, view: 'models' },
                              `已筛出「${x.name} · ${t}」（${x.n} 款）`,
                            )
                          }
                        >
                          <span className="no">{idx + 1}</span>
                          <span>{x.name}</span>
                          <span className="cnt num">{x.n}</span>
                        </motion.button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </SpotlightCard>

          <SpotlightCard tilt className="panel rk-card">
            <h3>各价格带 · 型号数 TOP5 品牌</h3>
            <div className="cs">点击具体品牌 → 精准筛出该品牌在此价格带的车型</div>
            <div style={{ marginTop: 10 }}>
              {priceBands.map((r) => {
                const tops = rankOf((m) => inPrice(m, r), 5);
                return (
                  <div key={r.k} className="rk-row">
                    <div className="rk-key">{r.label}</div>
                    <div className="rk-list">
                      {tops.map((x, idx) => (
                        <motion.button
                          key={x.id}
                          type="button"
                          whileHover={{ y: -2, scale: 1.04 }}
                          whileTap={{ scale: 0.96 }}
                          className={`rk p${idx + 1}`}
                          onClick={() =>
                            onApplyFilter(
                              { brandId: x.id, price: r.k, type: '', bucket: '', officialOnly: true, view: 'models' },
                              `已筛出「${x.name} · ${r.label}」（${x.n} 款）`,
                            )
                          }
                        >
                          <span className="no">{idx + 1}</span>
                          <span>{x.name}</span>
                          <span className="cnt num">{x.n}</span>
                        </motion.button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </SpotlightCard>
        </div>

        {/* Pivot Matrix */}
        <SpotlightCard className="panel rk-card" style={{ marginTop: 14 }}>
          <h3>交叉透视矩阵</h3>
          <div className="cs">点格子按组合筛选；点行/列合计自动清空另一维度，避免旧筛选残留</div>
          <div className="chips-row" role="tablist">
            {(
              [
                ['type-price', '类别 × 价格档'],
                ['type-bucket', '类别 × 排量段'],
                ['price-bucket', '价格档 × 排量段'],
              ] as [PivotMode, string][]
            ).map(([k, label]) => {
              const active = pivotMode === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`chip-tab studio-tab-btn ${active ? 'on' : ''}`}
                  onClick={() => setPivotMode(k)}
                >
                  {active && (
                    <motion.span
                      layoutId="pivot-tab-pill"
                      className="studio-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  {label}
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={pivotMode}
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className="mx-wrap"
            >
            <table className="mx">
              <thead>
                <tr>
                  <th className="rowh">
                    {pivot.R.label}＼{pivot.C.label}
                  </th>
                  {pivot.C.values.map((cv) => (
                    <th key={cv}>{pivot.C.desc(cv)}</th>
                  ))}
                  <th>合计</th>
                </tr>
              </thead>
              <tbody>
                {pivot.R.values.map((rv) => (
                  <tr key={rv}>
                    <th className="rowh">{pivot.R.desc(rv)}</th>
                    {pivot.C.values.map((cv) => {
                      const c = pivot.matrix[rv][cv] || 0;
                      if (!c) return <td key={cv} className="z">·</td>;
                      const alpha = (0.1 + 0.36 * (c / pivot.maxC)).toFixed(2);
                      return (
                        <td
                          key={cv}
                          className="num"
                          style={{ background: `rgba(255,74,31,${alpha})` }}
                          onClick={() => applyPivotCell(rv, cv)}
                        >
                          {c}
                        </td>
                      );
                    })}
                    <th className="rt num" onClick={() => applyPivotCell(rv, null)}>
                      {pivot.rowSum[rv]}
                    </th>
                  </tr>
                ))}
                <tr>
                  <th className="rowh" style={{ color: 'var(--accent)' }}>合计</th>
                  {pivot.C.values.map((cv) => (
                    <td key={cv} className="tot num" onClick={() => applyPivotCell(null, cv)}>
                      {pivot.colSum[cv] || '·'}
                    </td>
                  ))}
                  <th className="tot num" onClick={() => applyPivotCell(null, null)}>
                    {pivot.grand}
                  </th>
                </tr>
              </tbody>
            </table>
            </motion.div>
          </AnimatePresence>
        </SpotlightCard>

        {/* Theme-aware Brand Positioning Scatter Plot */}
        <SpotlightCard className="panel rk-card border-beam" style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div>
              <h3>品牌定位图 · 起售价 × 最大排量</h3>
              <div className="cs">双对数坐标 · 气泡大小 = 在售型号数 · 点击气泡打开品牌详情</div>
            </div>
            <div className="legend-row" style={{ marginTop: 0 }}>
              <span><i style={{ background: 'var(--dom)', borderRadius: '50%' }} />国产自主</span>
              <span><i style={{ background: 'var(--jv)', borderRadius: '50%' }} />合资及台系</span>
              <span><i style={{ background: 'var(--imp)', borderRadius: '50%' }} />进口大贸</span>
            </div>
          </div>

          <div style={{ minHeight: 22, fontSize: 12, color: 'var(--muted)', margin: '8px 0 4px' }}>
            {hoveredPoint ? (
              <>
                <b style={{ color: 'var(--ink)' }}>{hoveredPoint.b.name}</b>（{hoveredPoint.b.subCategory || hoveredPoint.b.category}）·{' '}
                <b>{hoveredPoint.n}</b> 款在售 · 起售价 {hoveredPoint.lp.toFixed(2)}–{hoveredPoint.hp.toFixed(2)} 万 · 排量 {hoveredPoint.ccLo}–{hoveredPoint.cc}cc
              </>
            ) : (
              <span style={{ color: 'var(--faint)' }}>悬停气泡查看品牌区间，点击打开品牌详情抽屉</span>
            )}
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="svg-chart"
            role="img"
            aria-label="品牌价格与排量定位图"
            onMouseLeave={() => setHoverBrandId(null)}
          >
            {[1, 2, 3, 5, 10, 20].map((t) => (
              <g key={`x-${t}`}>
                <line x1={X(t)} x2={X(t)} y1={padT} y2={padT + ih} stroke="var(--line2)" strokeDasharray="3 4" opacity={0.5} />
                <text x={X(t)} y={H - 18} textAnchor="middle" fill="var(--faint)" fontSize={10}>
                  {t} 万
                </text>
              </g>
            ))}
            {[250, 500, 1000, 2000].map((t) => (
              <g key={`y-${t}`}>
                <line x1={padL} x2={W - padR} y1={Y(t)} y2={Y(t)} stroke="var(--line2)" strokeDasharray="3 4" opacity={0.5} />
                <text x={padL - 8} y={Y(t) + 3} textAnchor="end" fill="var(--faint)" fontSize={10}>
                  {t}
                </text>
              </g>
            ))}

            {scatter.map((p, idx) => {
              const r = 4 + Math.sqrt(p.n) * 2.5;
              const cx = X(p.lp);
              const cy = Y(p.cc);
              const c = CAT_COLOR[p.b.category] || 'var(--muted)';
              const active = hoverBrandId === p.b.id;
              return (
                <g
                  key={p.b.id}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoverBrandId(p.b.id)}
                  onClick={() => onOpenBrand(p.b.id)}
                >
                  {active && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r + 7}
                      fill="none"
                      stroke={c}
                      strokeWidth={1.6}
                      opacity={0.55}
                    />
                  )}
                  <motion.circle
                    cx={cx}
                    cy={cy}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.35, delay: idx * 0.012 }}
                    r={active ? r + 2.5 : r}
                    fill={c}
                    fillOpacity={active ? 0.96 : 0.76}
                    stroke={active ? 'var(--ink)' : c}
                    strokeWidth={active ? 2 : 1.3}
                  />
                  {p.n >= 12 && (
                    <text
                      x={cx + r + 4}
                      y={cy + 3}
                      fontSize={9.5}
                      fontWeight={700}
                      fill="var(--ink)"
                      stroke="var(--halo)"
                      strokeWidth={3}
                      paintOrder="stroke"
                      style={{ pointerEvents: 'none' }}
                    >
                      {p.b.name}
                    </text>
                  )}
                </g>
              );
            })}

            <line x1={padL} x2={W - padR} y1={padT + ih} y2={padT + ih} stroke="var(--faint)" />
            <line x1={padL} x2={padL} y1={padT} y2={padT + ih} stroke="var(--faint)" />
          </svg>
        </SpotlightCard>

        {/* New: Model-level Price × Power / Power-to-Weight Scatter Plot */}
        <SpotlightCard className="panel rk-card border-beam" style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div>
              <h3>车型性价比图 · 起售价 × {scatterMetric === 'kw' ? '最大功率 (kW)' : '推重比 (kW/100kg)'}</h3>
              <div className="cs">越靠左上角代表「越便宜且动力越猛」· 共 {modelScatter.length} 款可定位车型 · 点击圆点直达技术参数</div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className={`chip-tab ${scatterMetric === 'kw' ? 'on' : ''}`}
                onClick={() => setScatterMetric('kw')}
              >
                最大功率 kW
              </button>
              <button
                type="button"
                className={`chip-tab ${scatterMetric === 'pw' ? 'on' : ''}`}
                onClick={() => setScatterMetric('pw')}
              >
                推重比 kW/100kg
              </button>
              <select
                value={scatterTypeFilter}
                onChange={(e) => setScatterTypeFilter(e.target.value)}
                aria-label="按车身类别过滤散点图"
                style={{ height: 32, borderRadius: 8, border: '1px solid var(--line)', background: 'var(--surface2)', color: 'var(--ink)', padding: '0 8px', fontSize: 12 }}
              >
                <option value="">全部类别</option>
                {typesOrder.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ minHeight: 22, fontSize: 12, color: 'var(--muted)', margin: '8px 0 4px' }}>
            {hoveredModelPt ? (
              <>
                <b style={{ color: 'var(--ink)' }}>
                  {hoveredModelPt.b.name} {hoveredModelPt.m.name}
                </b>
                （{hoveredModelPt.m.type} · {hoveredModelPt.m.cc || '—'}cc）· 起售价{' '}
                <b>{hoveredModelPt.priceWan.toFixed(2)} 万</b> · 功率 <b>{hoveredModelPt.kw} kW</b>
                {hoveredModelPt.pw != null ? ` · 推重比 ${hoveredModelPt.pw} kW/100kg` : ''}
              </>
            ) : (
              <span style={{ color: 'var(--faint)' }}>悬停圆点查看车型动力与价格，点击打开完整参数表</span>
            )}
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="svg-chart"
            role="img"
            aria-label="车型起售价与功率散点图"
            onMouseLeave={() => setHoverModelKey(null)}
          >
            {[1, 2, 3, 5, 10, 20, 40].map((t) => (
              <g key={`mx-${t}`}>
                <line x1={MX(t)} x2={MX(t)} y1={padT} y2={padT + ih} stroke="var(--line2)" strokeDasharray="3 4" opacity={0.5} />
                <text x={MX(t)} y={H - 18} textAnchor="middle" fill="var(--faint)" fontSize={10}>
                  {t} 万
                </text>
              </g>
            ))}
            {(scatterMetric === 'kw' ? [15, 30, 50, 80, 120, 160] : [10, 20, 30, 45, 65, 80]).map((t) => (
              <g key={`my-${t}`}>
                <line x1={padL} x2={W - padR} y1={MY(t)} y2={MY(t)} stroke="var(--line2)" strokeDasharray="3 4" opacity={0.5} />
                <text x={padL - 8} y={MY(t) + 3} textAnchor="end" fill="var(--faint)" fontSize={10}>
                  {t}
                </text>
              </g>
            ))}

            {modelScatter.map((p) => {
              const yVal = scatterMetric === 'kw' ? p.kw : p.pw ?? mYMin;
              const cx = MX(p.priceWan);
              const cy = MY(yVal);
              const active = hoverModelKey === p.key;
              const color = TYPE_COLOR[p.m.type] || 'var(--accent)';
              return (
                <circle
                  key={p.key}
                  cx={cx}
                  cy={cy}
                  r={active ? 6.5 : 3.8}
                  fill={color}
                  fillOpacity={active ? 1 : 0.72}
                  stroke={active ? 'var(--ink)' : 'none'}
                  strokeWidth={active ? 1.8 : 0}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoverModelKey(p.key)}
                  onClick={() => onOpenModel(p.b.id, p.mi)}
                />
              );
            })}

            <line x1={padL} x2={W - padR} y1={padT + ih} y2={padT + ih} stroke="var(--faint)" />
            <line x1={padL} x2={padL} y1={padT} y2={padT + ih} stroke="var(--faint)" />
          </svg>
        </SpotlightCard>
      </div>
    </section>
  );
}
