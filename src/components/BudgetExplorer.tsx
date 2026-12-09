import { Flame, Gauge, Swords, Trophy } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { Brand, CompareRef, DashboardData, MotoModel, SpecsData } from '../types/moto';
import { TYPE_COLOR } from '../utils/filters';
import { specOf } from '../utils/specs';
import { AnimatedNumber } from './AnimatedNumber';
import { LiquidGlassCard } from './LiquidGlassCard';

interface BudgetExplorerProps {
  data: DashboardData;
  specs: SpecsData | null;
  cmp: CompareRef[];
  onToggleCmp: (brandId: string, modelIndex: number) => void;
  onAddBatchCmp: (refs: CompareRef[]) => void;
  onOpenModel: (brandId: string, modelIndex: number) => void;
}

const PRESETS = [
  { lo: 0, hi: 1, label: '1 万以下' },
  { lo: 1, hi: 2, label: '1–2 万' },
  { lo: 2, hi: 3, label: '2–3 万' },
  { lo: 3, hi: 5, label: '3–5 万' },
  { lo: 5, hi: 8, label: '5–8 万' },
  { lo: 8, hi: 0, label: '8 万以上' },
];

function BudgetRadialGauge({ ratio, label }: { ratio: number; label: string }) {
  const size = 64;
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = size / 2;
  const clamped = Math.max(0.06, Math.min(1, ratio));

  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={c} cy={c} r={r} fill="none" stroke="var(--line2)" strokeWidth={stroke} opacity={0.4} />
        <motion.circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          transform={`rotate(-90 ${c} ${c})`}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: clamped }}
          transition={{ type: 'spring', stiffness: 180, damping: 24 }}
        />
      </svg>
      <span
        className="num"
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 11,
          fontWeight: 850,
          color: 'var(--ink)',
        }}
      >
        {label}
      </span>
    </div>
  );
}

export function BudgetExplorer({
  data,
  specs,
  cmp,
  onToggleCmp,
  onAddBatchCmp,
  onOpenModel,
}: BudgetExplorerProps) {
  const [minWan, setMinWan] = useState('2');
  const [maxWan, setMaxWan] = useState('3');
  const [typeFilter, setTypeFilter] = useState('');
  const [expanded, setExpanded] = useState(false);

  const result = useMemo(() => {
    let lo = parseFloat(minWan);
    if (Number.isNaN(lo) || lo < 0) lo = 0;
    let hi = parseFloat(maxWan);
    if (Number.isNaN(hi) || hi <= 0) hi = 0;
    if (hi && hi < lo) [lo, hi] = [hi, lo];

    const items: { b: Brand; m: MotoModel; mi: number; pm: number; kw: number | null }[] = [];
    for (const b of data.brands) {
      b.models.forEach((m, i) => {
        if (m.priceMin == null) return;
        const pm = m.priceMin / 10000;
        if (pm < lo) return;
        if (hi && pm > hi) return;
        const sp = specOf(specs, b.name, m.name);
        items.push({ b, m, mi: i, pm, kw: typeof sp?.kw === 'number' ? sp.kw : null });
      });
    }
    items.sort((a, b) => (b.m.cc || 0) - (a.m.cc || 0) || a.pm - b.pm);
    return { lo, hi, items };
  }, [data.brands, specs, minWan, maxWan]);

  const typeCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const x of result.items) {
      map[x.m.type] = (map[x.m.type] || 0) + 1;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [result.items]);

  const filteredItems = useMemo(
    () => (typeFilter ? result.items.filter((x) => x.m.type === typeFilter) : result.items),
    [result.items, typeFilter],
  );

  const cmpHas = (bid: string, mi: number) =>
    cmp.some((c) => c.brandId === bid && c.modelIndex === mi);

  const rangeTxt = `${result.hi ? `${result.lo}–${result.hi}` : `≥${result.lo}`} 万元`;
  const limit = expanded ? filteredItems.length : Math.min(20, filteredItems.length);
  const shown = filteredItems.slice(0, limit);

  const ccItems = filteredItems.filter((x) => x.m.cc != null && x.m.cc > 0);
  const avgCc = ccItems.length
    ? Math.round(ccItems.reduce((a, x) => a + (x.m.cc || 0), 0) / ccItems.length)
    : 0;
  const maxCcInSlice = Math.max(...shown.map((x) => x.m.cc || 0), 1);
  const maxKwInSlice = Math.max(...shown.map((x) => x.kw || 0), 1);
  const king = filteredItems[0] || null;

  return (
    <section className="sec" id="budget">
      <div className="wrap">
        <div className="sec-head">
          <h2>预算横评</h2>
          <div className="desc">输入预算区间，按排量从大到小列出全部在售车型，与全局对比栏实时联动</div>
        </div>

        {/* 3-Card Telemetry Command Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: 14,
            marginBottom: 14,
          }}
        >
          <LiquidGlassCard tilt className="panel studio-surface-warm" specularColor="rgba(255, 74, 31, 0.16)">
            <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Flame size={14} style={{ color: 'var(--accent)' }} /> {rangeTxt} 可选池
                </span>
                <span className="dm-pill good">{typeFilter || '全类别'}</span>
              </div>
              <div className="num" style={{ fontSize: 36, fontWeight: 900, lineHeight: 1.05, color: 'var(--ink)' }}>
                <AnimatedNumber value={filteredItems.length} />
                <span style={{ fontSize: 13, color: 'var(--muted)', marginLeft: 6, fontWeight: 700 }}>款在售</span>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                style={{ height: 34, padding: '0 14px', fontSize: 12.5, alignSelf: 'flex-start' }}
                disabled={filteredItems.length === 0}
                onClick={() =>
                  onAddBatchCmp(
                    filteredItems.slice(0, 3).map((x) => ({ brandId: x.b.id, modelIndex: x.mi })),
                  )
                }
              >
                <Swords size={14} /> 一键对比前 3 款
              </button>
            </div>
          </LiquidGlassCard>

          <LiquidGlassCard tilt delay={0.04} className="panel" specularColor="rgba(77, 159, 255, 0.15)">
            <div style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '100%', gap: 14 }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Gauge size={14} style={{ color: 'var(--blue)' }} /> 区间平均排量
                </div>
                <div className="num" style={{ fontSize: 32, fontWeight: 900, lineHeight: 1.1, marginTop: 8, color: 'var(--ink)' }}>
                  <AnimatedNumber value={avgCc} />
                  <span style={{ fontSize: 13, color: 'var(--muted)', marginLeft: 5, fontWeight: 700 }}>cc</span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--faint)', marginTop: 6 }}>
                  最高 {king?.m.cc || 0} cc · 有效排量均值
                </div>
              </div>
              <BudgetRadialGauge ratio={avgCc / 1000} label={`${Math.round((avgCc / 1000) * 100)}%`} />
            </div>
          </LiquidGlassCard>

          <LiquidGlassCard tilt delay={0.08} className="panel tactile-paper-ticket" specularColor="rgba(255, 178, 36, 0.16)">
            <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11.5, fontWeight: 850, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Trophy size={13} /> 预算内排量王牌
                </span>
                {king && <span className="tag">{king.m.type}</span>}
              </div>
              {king ? (
                <>
                  <button
                    type="button"
                    className="t-name-btn"
                    style={{ fontSize: 16, fontWeight: 850, textAlign: 'left', padding: 0 }}
                    onClick={() => onOpenModel(king.b.id, king.mi)}
                  >
                    {king.b.name} {king.m.name}
                  </button>
                  <div className="tactile-paper-ticket-divider" />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 12.5 }}>
                    <span className="num" style={{ fontWeight: 800, color: 'var(--ink)' }}>
                      {king.m.cc || '—'} cc {king.kw ? `· ${king.kw} kW` : ''}
                    </span>
                    <span className="num" style={{ fontWeight: 850, color: 'var(--accent)' }}>
                      {king.pm.toFixed(2)} 万
                    </span>
                  </div>
                </>
              ) : (
                <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>当前区间暂无车型</div>
              )}
            </div>
          </LiquidGlassCard>
        </div>

        <LiquidGlassCard className="panel bd-panel aviation-grid" specularColor="rgba(255, 74, 31, 0.11)">
          <div className="bd-controls">
            <div className="bd-input">
              <label htmlFor="bdMin">预算下限（万元）</label>
              <input
                id="bdMin"
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={minWan}
                onChange={(e) => {
                  setMinWan(e.target.value);
                  setTypeFilter('');
                }}
              />
            </div>
            <div className="bd-input">
              <label htmlFor="bdMax">预算上限（0=不限）</label>
              <input
                id="bdMax"
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={maxWan}
                onChange={(e) => {
                  setMaxWan(e.target.value);
                  setTypeFilter('');
                }}
              />
            </div>
            <div className="chips-row">
              {PRESETS.map((p) => {
                const on = Number(minWan) === p.lo && Number(maxWan) === p.hi;
                return (
                  <button
                    key={p.label}
                    type="button"
                    className={`chip-tab ${on ? 'on' : ''}`}
                    style={{ position: 'relative', zIndex: 1 }}
                    onClick={() => {
                      setMinWan(String(p.lo));
                      setMaxWan(String(p.hi));
                      setTypeFilter('');
                      setExpanded(false);
                    }}
                  >
                    {on && (
                      <motion.span
                        layoutId="budget-preset-pill"
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: 'inherit',
                          background: 'var(--accent)',
                          zIndex: -1,
                        }}
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      />
                    )}
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {typeCounts.length > 1 && (
            <div className="chips-row" style={{ marginTop: 10 }}>
              <span className="ch-lbl">车型细分</span>
              <button
                type="button"
                className={`chip-tab ${typeFilter === '' ? 'on' : ''}`}
                style={{ position: 'relative', zIndex: 1 }}
                onClick={() => setTypeFilter('')}
              >
                {typeFilter === '' && (
                  <motion.span
                    layoutId="budget-type-pill"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 'inherit',
                      background: 'var(--accent)',
                      zIndex: -1,
                    }}
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                全部 <span className="cnt num">{result.items.length}</span>
              </button>
              {typeCounts.map(([t, cnt]) => {
                const active = typeFilter === t;
                return (
                  <button
                    key={t}
                    type="button"
                    className={`chip-tab ${active ? 'on' : ''}`}
                    style={{ position: 'relative', zIndex: 1 }}
                    onClick={() => setTypeFilter(active ? '' : t)}
                  >
                    {active && (
                      <motion.span
                        layoutId="budget-type-pill"
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: 'inherit',
                          background: 'var(--accent)',
                          zIndex: -1,
                        }}
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      />
                    )}
                    {t} <span className="cnt num">{cnt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {shown.length > 0 && (
            <div className="bd-table" style={{ marginTop: 12 }}>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>品牌 · 型号</th>
                    <th style={{ minWidth: 145 }}>排量对比</th>
                    <th style={{ minWidth: 120 }}>功率</th>
                    <th>类别</th>
                    <th>指导价</th>
                    <th>对比</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((x, idx) => {
                    const inCmp = cmpHas(x.b.id, x.mi);
                    const ccPct = x.m.cc ? Math.max(8, (x.m.cc / maxCcInSlice) * 100) : 0;
                    const kwPct = x.kw ? Math.max(8, (x.kw / maxKwInSlice) * 100) : 0;
                    return (
                      <tr key={`${x.b.id}-${x.mi}`} className={idx === 0 ? 'best' : ''}>
                        <td className="num">{idx + 1}</td>
                        <td>
                          {x.b.marketStatus === 'parallel' && <span className="tag" style={{ marginRight: 6 }}>平行进口</span>}
                          <button
                            type="button"
                            className="t-name-btn"
                            onClick={() => onOpenModel(x.b.id, x.mi)}
                          >
                            {x.b.name} {x.m.name}
                          </button>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="num" style={{ fontWeight: 750, minWidth: 56 }}>
                              {x.m.cc ? `${x.m.cc} cc` : '—'}
                            </span>
                            {ccPct > 0 && (
                              <span className="bar-track" style={{ flex: 1, height: 6 }}>
                                <motion.span
                                  className="bar-fill"
                                  style={{
                                    width: `${ccPct}%`,
                                    backgroundColor: idx === 0 ? 'var(--accent)' : 'var(--blue)',
                                    display: 'block',
                                    height: '100%',
                                    borderRadius: 99,
                                    transformOrigin: 'left center',
                                  }}
                                  initial={{ scaleX: 0 }}
                                  animate={{ scaleX: 1 }}
                                  transition={{ type: 'spring', stiffness: 260, damping: 28, delay: idx * 0.015 }}
                                />
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="num" style={{ color: 'var(--muted)', minWidth: 48 }}>
                              {x.kw ? `${x.kw} kW` : '—'}
                            </span>
                            {kwPct > 0 && (
                              <span className="bar-track" style={{ flex: 1, height: 5 }}>
                                <motion.span
                                  className="bar-fill"
                                  style={{
                                    width: `${kwPct}%`,
                                    backgroundColor: 'var(--mint)',
                                    display: 'block',
                                    height: '100%',
                                    borderRadius: 99,
                                    transformOrigin: 'left center',
                                  }}
                                  initial={{ scaleX: 0 }}
                                  animate={{ scaleX: 1 }}
                                  transition={{ type: 'spring', stiffness: 260, damping: 28, delay: idx * 0.015 }}
                                />
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="tag" style={{ color: TYPE_COLOR[x.m.type] || 'var(--ink)' }}>
                            {x.m.type}
                          </span>
                        </td>
                        <td className="t-price num">{x.m.price || '—'}</td>
                        <td>
                          <button
                            type="button"
                            className={`mini-btn ${inCmp ? 'on' : ''}`}
                            onClick={() => onToggleCmp(x.b.id, x.mi)}
                          >
                            <AnimatePresence mode="popLayout" initial={false}>
                              <motion.span
                                key={inCmp ? 'on' : 'off'}
                                initial={{ opacity: 0, filter: 'blur(2px)', scale: 0.92 }}
                                animate={{ opacity: 1, filter: 'blur(0px)', scale: 1 }}
                                exit={{ opacity: 0, filter: 'blur(2px)', scale: 0.92 }}
                                transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                                style={{ display: 'inline-block' }}
                              >
                                {inCmp ? '✓ 已加入' : '+ 对比'}
                              </motion.span>
                            </AnimatePresence>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {filteredItems.length > 20 && (
            <div style={{ textAlign: 'center', marginTop: 12 }}>
              <button
                type="button"
                className="mini-btn"
                onClick={() => setExpanded((v) => !v)}
              >
                {expanded ? '收起列表' : `展开剩余 ${filteredItems.length - limit} 款`}
              </button>
            </div>
          )}
        </LiquidGlassCard>
      </div>
    </section>
  );
}
